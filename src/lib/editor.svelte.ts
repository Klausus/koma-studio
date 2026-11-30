// Estado del editor: el documento (manifiesto) que se edita, la página actual, la herramienta y la
// selección, y el historial para deshacer y rehacer. Cada cambio guarda cómo estaban las viñetas de
// la página antes, así deshacer es inmediato y vuelve a la página donde se hizo.
import { convertShape, insertOnEdge, longestEdge, removeVertex, translate, type ShapeType } from './geometry.ts';
import { orderPanels, type Manifest, type Page, type Panel, type Shape } from 'koma-js';

export type Tool = 'select' | 'rect' | 'ellipse' | 'polygon';

/** Lo que el editor de viñetas puede cambiar de una página (los textos, por sus enlaces a viñetas). */
type PageState = Pick<Page, 'panels' | 'texts'>;
interface Step { changes: { page: number; before: PageState; after: PageState }[]; label: string }

const clone = <T>(v: T): T => structuredClone($state.snapshot(v)) as T;

export class EditorState {
  doc = $state() as Manifest;
  current = $state(0);
  tool = $state<Tool>('select');
  /** Sube con cada cambio confirmado (y al deshacer o rehacer): para validar y hacer la copia local. */
  version = $state(0);
  #selected = $state<string>();
  /** Viñeta seleccionada; al cambiarla se olvida el vértice elegido. */
  get selected() { return this.#selected; }
  set selected(id: string | undefined) { if (id !== this.#selected) { this.#selected = id; this.vertex = undefined; } }
  /** Vértice elegido del polígono seleccionado (para quitarlo con Supr o el botón). */
  vertex = $state<number>();
  /** Aviso breve con opción de deshacer. */
  toast = $state<{ text: string; undo?: boolean }>();
  private undoStack: Step[] = $state([]);
  private redoStack: Step[] = $state([]);
  private pending?: { label: string; before: Map<number, PageState> };

  constructor(manifest: Manifest) {
    this.doc = structuredClone(manifest);
  }

  get page() { return this.doc.pages[this.current]; }
  get panels(): Panel[] { return this.page?.panels ?? []; }
  get rtl() { return this.doc.metadata?.readingDirection === 'rtl'; }
  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
  get selectedPanel() { return this.panels.find((p) => p.id === this.selected); }

  goTo(i: number) {
    const n = Math.max(0, Math.min(this.doc.pages.length - 1, i));
    if (n !== this.current) { this.current = n; this.selected = undefined; }
  }

  // --- Historial ---------------------------------------------------------------------------

  /**
   * Empieza un cambio (p. ej. al pulsar para arrastrar) y anota cómo estaba la página. Varias
   * llamadas antes de commit() juntan varias páginas en un solo paso (detectar en todas).
   */
  begin(label: string, page = this.current) {
    this.pending ??= { label, before: new Map() };
    if (!this.pending.before.has(page)) this.pending.before.set(page, this.snap(page));
  }
  commit() {
    const p = this.pending;
    this.pending = undefined;
    if (!p) return;
    const changes = [...p.before].map(([page, before]) => ({ page, before, after: this.snap(page) }))
      .filter((c) => JSON.stringify(c.before) !== JSON.stringify(c.after));
    if (!changes.length) return;
    this.undoStack.push({ changes, label: p.label });
    this.version++;
    if (this.undoStack.length > 200) this.undoStack.shift();
    this.redoStack = [];
  }
  /** Cambio de una sola vez. */
  change(label: string, fn: () => void, page = this.current) {
    this.begin(label, page);
    fn();
    this.commit();
  }
  private snap(page: number): PageState {
    const pg = this.doc.pages[page];
    return clone({ panels: pg.panels, texts: pg.texts });
  }
  private restore(page: number, st: PageState) {
    const pg = this.doc.pages[page];
    for (const k of ['panels', 'texts'] as const) {
      const v = st[k];
      if (v?.length) (pg as PageState)[k] = clone(v) as never; else delete pg[k];
    }
  }
  private setPanels(page: number, panels: Panel[]) {
    const pg = this.doc.pages[page];
    if (panels.length) pg.panels = clone(panels); else delete pg.panels;
    // Los textos que apuntaban a viñetas que ya no existen dejan de hacerlo.
    const ids = new Set(panels.map((v) => v.id));
    for (const t of pg.texts ?? []) if (t.panel && !ids.has(t.panel)) delete t.panel;
  }
  undo() {
    const s = this.undoStack.pop();
    if (!s) return;
    for (const c of s.changes) this.restore(c.page, c.before);
    this.version++;
    this.redoStack.push(s);
    if (s.changes.length === 1) this.current = s.changes[0].page;
    this.keepSelection();
    this.toast = { text: `Deshecho: ${s.label}` };
  }
  redo() {
    const s = this.redoStack.pop();
    if (!s) return;
    for (const c of s.changes) this.restore(c.page, c.after);
    this.version++;
    this.undoStack.push(s);
    if (s.changes.length === 1) this.current = s.changes[0].page;
    this.keepSelection();
    this.toast = { text: `Rehecho: ${s.label}` };
  }

  /** Tras deshacer o rehacer, la selección sigue si la viñeta sigue en la página. */
  private keepSelection() {
    if (!this.panels.some((v) => v.id === this.selected)) this.selected = undefined;
    this.vertex = undefined;
  }

  // --- Viñetas -----------------------------------------------------------------------------

  /** Id libre para una viñeta nueva de la página. */
  newId(page = this.page) {
    const used = new Set([...this.doc.pages.flatMap((p) => [p.id, ...(p.panels ?? []).map((v) => v.id), ...(p.texts ?? []).map((t) => t.id)]), ...(this.doc.contents ?? []).map((c) => c.id)]);
    let n = (page.panels?.length ?? 0) + 1;
    while (used.has(`${page.id}-v${n}`)) n++;
    return `${page.id}-v${n}`;
  }

  addPanel(shape: Shape) {
    const id = this.newId();
    this.change('dibujar viñeta', () => {
      const pg = this.page;
      // Sin `??=`: devolvería el array sin envolver y el push no se vería.
      if (!pg.panels) pg.panels = [];
      pg.panels.push({ id, shape });
    });
    this.selected = id;
  }

  /** Cambia la forma de una viñeta en vivo (dentro de un begin/commit). */
  setShape(id: string, shape: Shape) {
    const p = this.panels.find((v) => v.id === id);
    if (p) p.shape = shape;
  }

  remove(id = this.selected) {
    if (!id) return;
    this.change('borrar viñeta', () => {
      const pg = this.page;
      pg.panels = (pg.panels ?? []).filter((v) => v.id !== id);
      if (!pg.panels.length) delete pg.panels;
      // Los textos que apuntaban a esa viñeta dejan de hacerlo.
      for (const t of pg.texts ?? []) if (t.panel === id) delete t.panel;
    });
    this.selected = undefined;
  }

  /** Mueve una viñeta a otra posición del orden de lectura. */
  move(id: string, to: number) {
    const list = this.panels;
    const from = list.findIndex((v) => v.id === id);
    if (from < 0 || to < 0 || to >= list.length || to === from) return;
    this.change('cambiar el orden', () => {
      const arr = this.page.panels!;
      const [p] = arr.splice(from, 1);
      arr.splice(to, 0, p);
    });
  }

  /** Ordena las viñetas de la página según el sentido de lectura. */
  autoOrder() {
    if (this.panels.length < 2) return;
    this.change('ordenar automáticamente', () => {
      const panels = clone(this.page.panels!);
      const shapes = panels.map((p) => p.shape);
      this.page.panels = orderPanels(shapes, this.rtl ? 'rtl' : 'ltr').map((sh) => panels[shapes.indexOf(sh)]);
    });
    this.toast = { text: `Viñetas ordenadas ${this.rtl ? 'de derecha a izquierda' : 'de izquierda a derecha'}`, undo: true };
  }

  /** Desplaza la viñeta seleccionada (flechas del teclado), en píxeles de la imagen. */
  nudge(dx: number, dy: number) {
    const v = this.selectedPanel, pg = this.page;
    if (!v || !pg) return;
    this.change('mover viñeta', () => this.setShape(v.id, translate(v.shape, dx / pg.width, dy / pg.height)));
  }

  /** Cambia el tipo de forma de la viñeta seleccionada conservando lo que ocupa. */
  setType(type: ShapeType) {
    const v = this.selectedPanel;
    if (!v || v.shape.type === type) return;
    const names = { rect: 'rectángulo', ellipse: 'elipse', polygon: 'polígono' };
    this.change(`convertir en ${names[type]}`, () => this.setShape(v.id, convertShape($state.snapshot(v.shape) as Shape, type)));
    this.vertex = undefined;
  }

  /** Añade un vértice al polígono seleccionado: en el lado `edge` o, si no se dice, en el más largo. */
  addVertex(edge?: number, at?: [number, number]) {
    const v = this.selectedPanel, pg = this.page;
    if (!v || v.shape.type !== 'polygon' || !pg) return;
    const s = $state.snapshot(v.shape) as Extract<Shape, { type: 'polygon' }>;
    const e = edge ?? longestEdge(s, pg.width / pg.height);
    this.change('añadir vértice', () => this.setShape(v.id, insertOnEdge(s, e, at)));
    this.vertex = e + 1;
  }

  /** Quita un vértice del polígono seleccionado (el elegido, si no se dice cuál). */
  removeVertex(i = this.vertex) {
    const v = this.selectedPanel;
    if (!v || v.shape.type !== 'polygon' || i === undefined || v.shape.points.length <= 3) return false;
    const s = $state.snapshot(v.shape) as Extract<Shape, { type: 'polygon' }>;
    this.change('quitar vértice', () => this.setShape(v.id, removeVertex(s, i)));
    this.vertex = undefined;
    return true;
  }

  /** Selecciona la viñeta siguiente o anterior en el orden de lectura (Tab). */
  cycle(step: 1 | -1) {
    const list = this.panels;
    if (!list.length) return;
    const i = list.findIndex((v) => v.id === this.selected);
    this.selected = list[i < 0 ? (step > 0 ? 0 : list.length - 1) : (i + step + list.length) % list.length].id;
  }

  /** Sustituye las viñetas de varias páginas de una vez (detección automática): un solo paso del historial. */
  replacePanels(results: Map<number, Panel[]>, label = 'detectar viñetas') {
    if (!results.size) return;
    for (const page of results.keys()) this.begin(label, page);
    for (const [page, panels] of results) this.setPanels(page, panels);
    this.commit();
    if (results.has(this.current)) this.selected = undefined;
  }
}
