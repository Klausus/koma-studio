// Estado del editor: el documento (manifiesto) que se edita con sus traducciones, la página actual,
// la capa (viñetas o textos), la herramienta y la selección, y el historial para deshacer y rehacer.
// Cada cambio guarda cómo estaba la página antes (viñetas, regiones de texto y lo que dicen en cada
// traducción), así deshacer es inmediato y vuelve a la página donde se hizo.
import { convertShape, insertOnEdge, longestEdge, removeVertex, translate, center, contains, area, bbox, type ShapeType } from './geometry.ts';
import { canonicalLang, orderPanels, type ContentsEntry, type DetectedBubble, type InputFile, type PackEntry, type Manifest, type Page, type Panel, type RecutPlan, type Shape, type TextRegion, type TranslationFile, type TranslationRef } from 'koma-js';

export type Tool = 'select' | 'rect' | 'ellipse' | 'polygon';
export type Layer = 'panels' | 'texts';

/** Lo que dicen las regiones de una página en cada traducción: id de traducción → id de región → texto. */
type PageTexts = Record<string, Record<string, string>>;
interface PageState { panels?: Panel[]; texts?: TextRegion[]; tr: PageTexts }
/** Estado de todo el documento que no es de una página: la lista de traducciones y sus ficheros. */
interface GlobalState { refs?: TranslationRef[]; files: Record<string, TranslationFile>; metadata?: Manifest['metadata']; contents?: Manifest['contents'] }
/** Todo lo que cambia al volver a cortar la tira: las páginas, el índice y las imágenes. */
interface StructureState { pages: Page[]; contents?: Manifest['contents']; extensions?: string[]; files: InputFile[]; depthKeys: Record<string, string> }
interface Step {
  changes: { page: number; before: PageState; after: PageState }[];
  global?: { before: GlobalState; after: GlobalState };
  structure?: { before: StructureState; after: StructureState };
  label: string;
  /** Pasos seguidos con la misma clave (escribir en un mismo texto) se juntan en uno. */
  merge?: string;
  at: number;
}

const clone = <T>(v: T): T => structuredClone($state.snapshot(v)) as T;

/** Con qué viñetas y textos se calculó un mapa de profundidad: si cambian, el mapa está desactualizado. */
const shapesKey = (pg: Page) => JSON.stringify($state.snapshot([(pg.panels ?? []).map((p) => p.shape), (pg.texts ?? []).map((t) => t.shape)]));
/** Huella corta (FNV-1a) para el nombre del mapa: cambia si cambia el contenido. */
function hash8(b: Uint8Array): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
const KIND_LABEL: Record<string, string> = { speech: 'bocadillo', thought: 'pensamiento', shout: 'grito', whisper: 'susurro', caption: 'cartela', narration: 'narración', sfx: 'onomatopeya', sign: 'cartel', other: 'texto' };

/**
 * El documento tal como lo edita el editor: el manifiesto y un fichero por traducción. Si el asistente
 * cambió el idioma de una traducción, su fichero lo sigue (S9); la traducción de la imagen sin fichero
 * no apunta a ninguno.
 */
export function loadDocument(manifest: Manifest, extra: { name: string; data: unknown }[]): { doc: Manifest; files: Record<string, TranslationFile> } {
  const doc = structuredClone(manifest);
  const byName = new Map(extra.map((e) => [e.name, e.data as TranslationFile]));
  const files: Record<string, TranslationFile> = {};
  for (const ref of doc.translations ?? []) {
    const f = ref.href ? byName.get(ref.href) : undefined;
    if (!f) { if (ref.href && ref.lettering === 'image') delete ref.href; continue; }
    files[ref.id] = { ...structuredClone(f), id: ref.id, lang: ref.lang, texts: { ...(f.texts ?? {}) } };
  }
  return { doc, files };
}

/** Lo que se guardaría: manifiesto y ficheros de traducción, con sus nombres dentro del CBZ. */
export function extrasOf(doc: Manifest, files: Record<string, TranslationFile>): { name: string; data: TranslationFile }[] {
  return (doc.translations ?? []).filter((r) => r.href && files[r.id]).map((r) => ({ name: r.href!, data: files[r.id] }));
}

/** Huella estable (claves ordenadas) para saber si hay cambios sin guardar. */
export function fingerprint(doc: Manifest, extras: { name: string; data: unknown }[]): string {
  const sort = (v: unknown): unknown => Array.isArray(v) ? v.map(sort)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort((v as Record<string, unknown>)[k])])) : v;
  return JSON.stringify(sort({ doc, extras: [...extras].sort((a, b) => a.name.localeCompare(b.name)) }));
}

export class EditorState {
  doc = $state() as Manifest;
  /** Ficheros de traducción por id de traducción. */
  files = $state<Record<string, TranslationFile>>({});
  current = $state(0);
  tool = $state<Tool>('select');
  #layer = $state<Layer>('panels');
  get layer() { return this.#layer; }
  set layer(l: Layer) { if (l !== this.#layer) { this.#layer = l; this.selected = undefined; } }
  /** Traducción en la que se escribe. */
  active = $state<string>();
  /** Pintar en el lienzo la traducción activa (vista previa del rotulado). */
  preview = $state(false);
  /** Sube con cada cambio confirmado (y al deshacer o rehacer): para validar y hacer la copia local. */
  version = $state(0);
  #selected = $state<string>();
  /** Elemento seleccionado de la capa actual; al cambiarlo se olvida el vértice elegido. */
  get selected() { return this.#selected; }
  set selected(id: string | undefined) { if (id !== this.#selected) { this.#selected = id; this.vertex = undefined; } }
  /** Vértice elegido del polígono seleccionado (para quitarlo con Supr o el botón). */
  vertex = $state<number>();
  /** Aviso breve con opción de deshacer. */
  toast = $state<{ text: string; undo?: boolean }>();
  /** Región recién dibujada: la lista pone el cursor en su texto. */
  focusText = $state<string>();
  /** Textos leídos por el OCR con poca seguridad: se marcan para revisarlos (no se guarda). */
  review = $state<Record<string, boolean>>({});
  /**
   * Recursos de `koma.pack` (spec §2.5): los mapas de profundidad y lo que trajera de otras
   * extensiones. Es el mismo objeto que el del cómic abierto, para que sobreviva al volver al asistente.
   */
  readonly pack: Record<string, Uint8Array>;
  /** Sube al cambiar un mapa de profundidad (para repintar y para la copia local). */
  depthTick = $state(0);
  /** Ver el mapa de profundidad sobre la página. */
  showDepth = $state(false);
  /** Viñetas y textos con que se calculó cada mapa, por id de página. */
  private depthKeys: Record<string, string> = {};
  /**
   * Los ficheros del cómic (el mismo array que el del cómic abierto): las imágenes de las páginas y lo
   * demás. Cambia al volver a cortar la tira.
   */
  readonly comicFiles: InputFile[];
  /** Sube cuando cambian las páginas en sí (volver a cortar la tira): imágenes nuevas. */
  structureTick = $state(0);
  private undoStack: Step[] = $state([]);
  private redoStack: Step[] = $state([]);
  private pending?: { label: string; before: Map<number, PageState>; global?: GlobalState; merge?: string };

  constructor(manifest: Manifest, extra: { name: string; data: unknown }[] = [], pack: Record<string, Uint8Array> = {}, comicFiles: InputFile[] = []) {
    const { doc, files } = loadDocument(manifest, extra);
    this.doc = doc;
    this.files = files;
    this.pack = pack;
    this.comicFiles = comicFiles;
    // Los mapas que ya traía el cómic se dan por buenos con las viñetas que tiene.
    for (const pg of this.doc.pages) {
      if (pg.depth && !pack[pg.depth]) delete pg.depth;
      if (pg.depth) this.depthKeys[pg.id] = shapesKey(pg);
    }
    this.syncDepthExtension();
    const refs = this.doc.translations ?? [];
    this.active = (refs.find((t) => t.lettering === 'text') ?? refs[0])?.id;
  }

  get page() { return this.doc.pages[this.current]; }
  get panels(): Panel[] { return this.page?.panels ?? []; }
  get texts(): TextRegion[] { return this.page?.texts ?? []; }
  /** Elementos de la capa actual. */
  get items(): (Panel | TextRegion)[] { return this.layer === 'panels' ? this.panels : this.texts; }
  get selectedItem() { return this.items.find((p) => p.id === this.selected); }
  get rtl() { return this.doc.metadata?.readingDirection === 'rtl'; }
  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
  get refs(): TranslationRef[] { return this.doc.translations ?? []; }
  get activeRef() { return this.refs.find((t) => t.id === this.active); }
  /** Lo que se guarda junto a koma.json: un fichero por traducción que lo tenga. */
  extras(): { name: string; data: TranslationFile }[] {
    return clone(extrasOf(this.doc, this.files));
  }

  // --- Profundidad (extensión depth, spec §10.1) ---------------------------------------------------
  // Los mapas no entran en el historial (son resultados de un cálculo, y pesan): deshacer un cambio de
  // viñetas no los toca, pero el mapa queda marcado como desactualizado.

  /** PNG del mapa de profundidad de una página. */
  depthOf(i = this.current): Uint8Array | undefined {
    void this.depthTick;
    const path = this.doc.pages[i]?.depth;
    return path ? this.pack[path] : undefined;
  }
  /** Si la página tiene mapa y si sigue valiendo para sus viñetas y textos actuales. */
  depthState(i = this.current): 'none' | 'ok' | 'stale' {
    void this.depthTick;
    const pg = this.doc.pages[i];
    if (!pg?.depth) return 'none';
    return this.depthKeys[pg.id] === shapesKey(pg) ? 'ok' : 'stale';
  }
  /** Páginas con mapa. */
  get depthCount() { void this.depthTick; return this.doc.pages.filter((p) => p.depth).length; }
  setDepth(i: number, png: Uint8Array, key = shapesKey(this.doc.pages[i])) {
    const pg = this.doc.pages[i];
    const safe = pg.id.replace(/[^\p{L}\p{N}._-]+/gu, '-');
    const name = `depth/${safe}-${hash8(png)}.png`;
    this.forget(pg.depth, pg);
    this.pack[name] = png;
    pg.depth = name;
    this.depthKeys[pg.id] = key;
    this.syncDepthExtension();
    this.depthTick++;
    this.version++;
  }
  clearDepth(i: number) {
    const pg = this.doc.pages[i];
    if (!pg?.depth) return;
    this.forget(pg.depth, pg);
    delete pg.depth;
    delete this.depthKeys[pg.id];
    this.syncDepthExtension();
    this.depthTick++;
    this.version++;
  }
  /** Viñetas y textos actuales de una página (para calcular su mapa y saber luego si sigue al día). */
  depthKey(i: number) { return shapesKey(this.doc.pages[i]); }
  /** Lo que va en `koma.pack` al guardar: los mapas en uso y los recursos de otras extensiones. */
  packEntries(): PackEntry[] {
    const used = new Set(this.doc.pages.map((p) => p.depth).filter(Boolean));
    return Object.entries(this.pack).filter(([name]) => used.has(name) || !name.startsWith('depth/')).map(([name, data]) => ({ name, data }));
  }
  private forget(path: string | undefined, owner: Page) {
    if (path?.startsWith('depth/') && !this.doc.pages.some((p) => p !== owner && p.depth === path)) delete this.pack[path];
  }
  /** `extensions` declara depth solo si alguna página tiene mapa (S25). */
  private syncDepthExtension() {
    const has = this.doc.pages.some((p) => p.depth);
    const list = this.doc.extensions ?? [];
    if (has === list.includes('depth')) return;
    const next = has ? [...list, 'depth'] : list.filter((e) => e !== 'depth');
    if (next.length) this.doc.extensions = next; else delete this.doc.extensions;
  }

  goTo(i: number) {
    const n = Math.max(0, Math.min(this.doc.pages.length - 1, i));
    if (n !== this.current) { this.current = n; this.selected = undefined; }
  }

  // --- Historial ---------------------------------------------------------------------------

  /**
   * Empieza un cambio (p. ej. al pulsar para arrastrar) y anota cómo estaba la página. Varias
   * llamadas antes de commit() juntan varias páginas en un solo paso (detectar en todas).
   */
  begin(label: string, page = this.current, merge?: string) {
    this.pending ??= { label, before: new Map(), merge };
    if (!this.pending.before.has(page)) this.pending.before.set(page, this.snap(page));
  }
  /** Igual, para cambios de la lista de traducciones. */
  beginGlobal(label: string, merge?: string) {
    this.pending ??= { label, before: new Map(), merge };
    this.pending.global ??= this.snapGlobal();
  }
  commit() {
    const p = this.pending;
    this.pending = undefined;
    if (!p) return;
    const changes = [...p.before].map(([page, before]) => ({ page, before, after: this.snap(page) }))
      .filter((c) => JSON.stringify(c.before) !== JSON.stringify(c.after));
    const after = p.global ? this.snapGlobal() : undefined;
    const global = p.global && JSON.stringify(p.global) !== JSON.stringify(after) ? { before: p.global, after: after! } : undefined;
    if (!changes.length && !global) return;
    const top = this.undoStack.at(-1);
    const now = Date.now();
    if (p.merge && top?.merge === p.merge && !global && !top.global && now - top.at < 4000 && !this.redoStack.length
      && top.changes.length === 1 && changes.length === 1 && top.changes[0].page === changes[0].page) {
      top.changes[0].after = changes[0].after;
      top.at = now;
    } else if (p.merge && top?.merge === p.merge && global && top.global && !changes.length && !top.changes.length && now - top.at < 4000 && !this.redoStack.length) {
      // Escribir en un mismo campo de la ficha o del índice: un solo paso.
      top.global.after = global.after;
      top.at = now;
    } else {
      this.undoStack.push({ changes, global, label: p.label, merge: p.merge, at: now });
      if (this.undoStack.length > 300) this.undoStack.shift();
    }
    this.version++;
    this.redoStack = [];
  }
  /** Cambio de una sola vez. */
  change(label: string, fn: () => void, page = this.current, merge?: string) {
    this.begin(label, page, merge);
    fn();
    this.commit();
  }
  changeGlobal(label: string, fn: () => void, merge?: string) {
    this.beginGlobal(label, merge);
    fn();
    this.commit();
  }
  private snap(page: number): PageState {
    const pg = this.doc.pages[page];
    const ids = (pg.texts ?? []).map((t) => t.id);
    const tr: PageTexts = {};
    for (const [tid, f] of Object.entries(this.files)) {
      const sub: Record<string, string> = {};
      for (const id of ids) if (f.texts[id] !== undefined) sub[id] = f.texts[id];
      if (Object.keys(sub).length) tr[tid] = sub;
    }
    return clone({ panels: pg.panels, texts: pg.texts, tr });
  }
  private restore(page: number, st: PageState) {
    const pg = this.doc.pages[page];
    const ids = new Set([...(pg.texts ?? []).map((t) => t.id), ...Object.values(st.tr).flatMap((m) => Object.keys(m)), ...(st.texts ?? []).map((t) => t.id)]);
    for (const k of ['panels', 'texts'] as const) {
      const v = st[k];
      if (v?.length) (pg as Pick<Page, "panels" | "texts">)[k] = clone(v) as never; else delete pg[k];
    }
    for (const [tid, f] of Object.entries(this.files)) {
      for (const id of ids) delete f.texts[id];
      Object.assign(f.texts, st.tr[tid] ?? {});
    }
  }
  private snapGlobal(): GlobalState { return clone({ refs: this.doc.translations, files: this.files, metadata: this.doc.metadata, contents: this.doc.contents }); }
  private restoreGlobal(g: GlobalState) {
    if (g.refs?.length) this.doc.translations = clone(g.refs); else delete this.doc.translations;
    this.files = clone(g.files);
    if (g.metadata) this.doc.metadata = clone(g.metadata); else delete this.doc.metadata;
    if (g.contents) this.doc.contents = clone(g.contents); else delete this.doc.contents;
    if (!this.refs.some((r) => r.id === this.active)) this.active = this.refs[0]?.id;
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
    if (s.structure) this.restoreStructure(s.structure.before);
    if (s.global) this.restoreGlobal(s.global.before);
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
    if (s.structure) this.restoreStructure(s.structure.after);
    if (s.global) this.restoreGlobal(s.global.after);
    for (const c of s.changes) this.restore(c.page, c.after);
    this.version++;
    this.undoStack.push(s);
    if (s.changes.length === 1) this.current = s.changes[0].page;
    this.keepSelection();
    this.toast = { text: `Rehecho: ${s.label}` };
  }

  /** Tras deshacer o rehacer, la selección sigue si el elemento sigue en la página. */
  private keepSelection() {
    if (!this.items.some((v) => v.id === this.selected)) this.selected = undefined;
    this.vertex = undefined;
  }

  // --- Elementos de la capa actual (viñetas o regiones de texto) ------------------------------

  /** Id libre para un elemento nuevo de la página: `<página>-v<n>` o `<página>-t<n>`. */
  newId(layer = this.layer, page = this.page) {
    const used = new Set([...this.doc.pages.flatMap((p) => [p.id, ...(p.panels ?? []).map((v) => v.id), ...(p.texts ?? []).map((t) => t.id)]), ...(this.doc.contents ?? []).map((c) => c.id)]);
    const [list, tag] = layer === 'panels' ? [page.panels, 'v'] : [page.texts, 't'];
    let n = (list?.length ?? 0) + 1;
    while (used.has(`${page.id}-${tag}${n}`)) n++;
    return `${page.id}-${tag}${n}`;
  }

  /** Viñeta de la página que contiene un punto (la más pequeña, si hay varias). */
  panelAt(p: [number, number], page = this.current) {
    return [...(this.doc.pages[page].panels ?? [])].filter((v) => contains(v.shape, p)).sort((a, b) => area(a.shape) - area(b.shape))[0];
  }

  /** Dibuja un elemento nuevo en la capa actual. */
  addItem(shape: Shape) {
    const id = this.newId();
    if (this.layer === 'panels') {
      this.change('dibujar viñeta', () => {
        const pg = this.page;
        // Sin `??=`: devolvería el array sin envolver y el push no se vería.
        if (!pg.panels) pg.panels = [];
        pg.panels.push({ id, shape });
      });
    } else {
      const panel = this.panelAt(center(shape))?.id;
      this.change('dibujar texto', () => {
        const pg = this.page;
        if (!pg.texts) pg.texts = [];
        const region: TextRegion = { id, kind: 'speech', shape, ...(panel ? { panel } : {}) };
        pg.texts.splice(this.readingSlot(region), 0, region);
      });
      this.focusText = id;
    }
    this.selected = id;
  }

  /** Dónde va una región nueva en el orden de lectura: tras los textos de su viñeta y de las anteriores. */
  private readingSlot(region: TextRegion): number {
    const texts = this.texts;
    const order = new Map(this.panels.map((v, i) => [v.id, i]));
    const rank = (t: TextRegion) => (t.panel !== undefined && order.has(t.panel) ? order.get(t.panel)! : Infinity);
    const mine = rank(region);
    let slot = texts.length;
    for (let i = texts.length - 1; i >= 0; i--) { if (rank(texts[i]) <= mine) { slot = i + 1; break; } slot = i; }
    return Number.isFinite(mine) ? slot : texts.length;
  }

  /** Cambia la forma de un elemento en vivo (dentro de un begin/commit). */
  setShape(id: string, shape: Shape) {
    const p = this.items.find((v) => v.id === id);
    if (p) p.shape = shape;
  }

  remove(id = this.selected) {
    if (!id) return;
    if (this.layer === 'panels') {
      this.change('borrar viñeta', () => {
        const pg = this.page;
        pg.panels = (pg.panels ?? []).filter((v) => v.id !== id);
        if (!pg.panels.length) delete pg.panels;
        // Los textos que apuntaban a esa viñeta dejan de hacerlo.
        for (const t of pg.texts ?? []) if (t.panel === id) delete t.panel;
      });
    } else {
      this.change('borrar texto', () => {
        const pg = this.page;
        pg.texts = (pg.texts ?? []).filter((t) => t.id !== id);
        if (!pg.texts.length) delete pg.texts;
        // Y lo que decía en cada traducción (si no, serían claves sin región: S3).
        for (const f of Object.values(this.files)) delete f.texts[id];
      });
    }
    this.selected = undefined;
  }

  /** Mueve un elemento a otra posición del orden de lectura. */
  move(id: string, to: number) {
    const list = this.items;
    const from = list.findIndex((v) => v.id === id);
    if (from < 0 || to < 0 || to >= list.length || to === from) return;
    this.change('cambiar el orden', () => {
      const arr = this.layer === 'panels' ? this.page.panels! : this.page.texts!;
      const [p] = arr.splice(from, 1);
      arr.splice(to, 0, p as never);
    });
  }

  /**
   * Ordena según el sentido de lectura. Las viñetas, por cortes X-Y. Los textos, por la viñeta a la
   * que pertenecen y, dentro de cada una, igual que las viñetas.
   */
  autoOrder() {
    const dir = this.rtl ? 'rtl' : 'ltr';
    if (this.items.length < 2) return;
    if (this.layer === 'panels') {
      this.change('ordenar automáticamente', () => {
        const panels = clone(this.page.panels!);
        const shapes = panels.map((p) => p.shape);
        this.page.panels = orderPanels(shapes, dir).map((sh) => panels[shapes.indexOf(sh)]);
      });
      this.toast = { text: `Viñetas ordenadas ${this.rtl ? 'de derecha a izquierda' : 'de izquierda a derecha'}`, undo: true };
      return;
    }
    this.change('ordenar textos', () => this.orderTexts(this.current));
    this.toast = { text: 'Textos ordenados por viñeta y sentido de lectura', undo: true };
  }

  /** Desplaza el elemento seleccionado (flechas del teclado), en píxeles de la imagen. */
  nudge(dx: number, dy: number) {
    const v = this.selectedItem, pg = this.page;
    if (!v || !pg) return;
    this.change('mover', () => this.setShape(v.id, translate(v.shape, dx / pg.width, dy / pg.height)), this.current, `nudge:${v.id}`);
  }

  /** Cambia el tipo de forma del elemento seleccionado conservando lo que ocupa. */
  setType(type: ShapeType) {
    const v = this.selectedItem;
    if (!v || v.shape.type === type) return;
    const names = { rect: 'rectángulo', ellipse: 'elipse', polygon: 'polígono' };
    this.change(`convertir en ${names[type]}`, () => this.setShape(v.id, convertShape($state.snapshot(v.shape) as Shape, type)));
    this.vertex = undefined;
  }

  /** Añade un vértice al polígono seleccionado: en el lado `edge` o, si no se dice, en el más largo. */
  addVertex(edge?: number, at?: [number, number]) {
    const v = this.selectedItem, pg = this.page;
    if (!v || v.shape.type !== 'polygon' || !pg) return;
    const s = $state.snapshot(v.shape) as Extract<Shape, { type: 'polygon' }>;
    const e = edge ?? longestEdge(s, pg.width / pg.height);
    this.change('añadir vértice', () => this.setShape(v.id, insertOnEdge(s, e, at)));
    this.vertex = e + 1;
  }

  /** Quita un vértice del polígono seleccionado (el elegido, si no se dice cuál). */
  removeVertex(i = this.vertex) {
    const v = this.selectedItem;
    if (!v || v.shape.type !== 'polygon' || i === undefined || v.shape.points.length <= 3) return false;
    const s = $state.snapshot(v.shape) as Extract<Shape, { type: 'polygon' }>;
    this.change('quitar vértice', () => this.setShape(v.id, removeVertex(s, i)));
    this.vertex = undefined;
    return true;
  }

  /** Selecciona el elemento siguiente o anterior en el orden de lectura (Tab). */
  cycle(step: 1 | -1) {
    const list = this.items;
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
    if (results.has(this.current) && this.layer === 'panels') this.selected = undefined;
  }

  // --- Tira vertical: volver a cortar los tramos ---------------------------------------------------

  /**
   * Pasa a los tramos del plan (koma-js planRecut) con sus imágenes: las de los tramos que se
   * conservan, con su nombre nuevo, y las compuestas para los demás. Un solo paso del historial.
   * Los mapas de profundidad de los tramos que cambian se quitan (habría que calcularlos de nuevo).
   */
  applyRecut(plan: RecutPlan, images: InputFile[], label = 'volver a cortar la tira') {
    const before = this.snapStructure();
    const oldNames = new Set(this.doc.pages.map((p) => p.image));
    const keys: Record<string, string> = {};
    plan.tramos.forEach((t, j) => {
      const old = t.keep !== undefined ? this.doc.pages[t.keep].id : undefined;
      if (old && this.depthKeys[old]) keys[plan.pages[j].id] = this.depthKeys[old];
    });
    this.comicFiles.splice(0, this.comicFiles.length, ...this.comicFiles.filter((f) => !oldNames.has(f.name)), ...images);
    this.doc.pages = clone(plan.pages);
    if (plan.contents) this.doc.contents = clone(plan.contents);
    this.depthKeys = keys;
    this.syncDepthExtension();
    const after = this.snapStructure();
    this.undoStack.push({ changes: [], structure: { before, after }, label, at: Date.now() });
    this.redoStack = [];
    this.structureChanged();
  }
  private snapStructure(): StructureState {
    return { pages: clone(this.doc.pages), contents: clone(this.doc.contents), extensions: clone(this.doc.extensions), files: [...this.comicFiles], depthKeys: { ...this.depthKeys } };
  }
  private restoreStructure(st: StructureState) {
    this.doc.pages = clone(st.pages);
    if (st.contents) this.doc.contents = clone(st.contents); else delete this.doc.contents;
    if (st.extensions) this.doc.extensions = clone(st.extensions); else delete this.doc.extensions;
    this.comicFiles.splice(0, this.comicFiles.length, ...st.files);
    this.depthKeys = { ...st.depthKeys };
    this.structureChanged();
  }
  private structureChanged() {
    this.current = Math.min(this.current, this.doc.pages.length - 1);
    this.selected = undefined;
    this.structureTick++;
    this.depthTick++;
    this.version++;
  }

  // --- Regiones de texto ----------------------------------------------------------------------

  /** Ordena los textos de una página: por la viñeta a la que pertenecen y, dentro, por cortes X-Y. */
  private orderTexts(page: number) {
    const pg = this.doc.pages[page];
    if (!pg.texts?.length) return;
    const dir = this.rtl ? 'rtl' : 'ltr';
    const panels = pg.panels ?? [];
    const texts = clone(pg.texts);
    const groups = new Map<string, TextRegion[]>();
    for (const t of texts) {
      const key = t.panel && panels.some((v) => v.id === t.panel) ? t.panel : '';
      groups.set(key, [...(groups.get(key) ?? []), t]);
    }
    pg.texts = [...panels.map((v) => v.id), ''].flatMap((k) => {
      const g = groups.get(k) ?? [];
      const shapes = g.map((t) => t.shape);
      return orderPanels(shapes, dir, 0.01).map((sh) => g[shapes.indexOf(sh)]);
    });
  }

  /**
   * Añade los bocadillos detectados en varias páginas (un solo paso del historial). No toca lo que
   * ya hay: se saltan los que se solapan con una región existente. Devuelve cuántos se añadieron.
   */
  addDetectedTexts(results: Map<number, DetectedBubble[]>, label = 'detectar bocadillos'): number {
    let added = 0;
    for (const [page, found] of results) {
      const pg = this.doc.pages[page];
      const existing = (pg.texts ?? []).map((t) => bbox(t.shape));
      const fresh = found.filter((b) => {
        const nb = bbox(b.shape);
        return !existing.some((e) => {
          const ix = Math.max(0, Math.min(e.x1, nb.x1) - Math.max(e.x0, nb.x0)), iy = Math.max(0, Math.min(e.y1, nb.y1) - Math.max(e.y0, nb.y0));
          const inter = ix * iy, small = Math.min((e.x1 - e.x0) * (e.y1 - e.y0), (nb.x1 - nb.x0) * (nb.y1 - nb.y0));
          return small > 0 && inter / small > 0.3;
        });
      });
      if (!fresh.length) continue;
      this.begin(label, page);
      if (!pg.texts) pg.texts = [];
      for (const b of fresh) {
        const id = this.newId('texts', pg);
        const panel = this.panelAt(center(b.shape), page)?.id;
        pg.texts.push({ id, kind: b.kind, shape: b.shape, ...(panel ? { panel } : {}) });
        added++;
      }
      this.orderTexts(page);
    }
    this.commit();
    if (results.has(this.current) && this.layer === 'texts') this.selected = undefined;
    return added;
  }

  private region(id: string) { return this.texts.find((t) => t.id === id); }

  /** Cambia algo de una región (tipo, viñeta, estilo, giro). */
  editRegion(id: string, label: string, fn: (t: TextRegion) => void) {
    const t = this.region(id);
    if (t) this.change(label, () => fn(this.region(id)!));
  }
  kindLabel = (kind: string) => KIND_LABEL[kind] ?? 'texto';

  /** Lo que dice una región en una traducción. */
  textOf(id: string, tr = this.active) { return tr ? this.files[tr]?.texts[id] ?? '' : ''; }

  /**
   * Textos que vienen de una sugerencia automática y aún no se han tocado («traducción:región» →
   * motor): se marcan para revisarlos. No se guarda en el cómic.
   */
  machine = $state<Record<string, string>>({});
  machineOf(id: string, tr = this.active) { return tr ? this.machine[`${tr}:${id}`] : undefined; }

  /**
   * Escribe el texto de una región en la traducción activa (se junta en un paso mientras se escribe).
   * `machine`: el motor, si es una sugerencia automática aceptada tal cual.
   */
  setText(id: string, value: string, tr = this.active, machine?: string) {
    if (!tr) return;
    if (machine) this.machine[`${tr}:${id}`] = machine; else delete this.machine[`${tr}:${id}`];
    // «Revisar» es del OCR: se quita al corregir la transcripción, no al traducir.
    if (this.review[id] && this.refs.find((r) => r.id === tr)?.lettering === 'image') delete this.review[id];
    const f = this.ensureFile(tr);
    if (!f) return;
    const page = this.pageOfText(id);
    this.change('escribir texto', () => {
      const file = this.files[tr];
      if (value) file.texts[id] = value; else delete file.texts[id];
    }, page < 0 ? this.current : page, `text:${tr}:${id}`);
  }

  /** Escribe de una vez las traducciones de muchas regiones (sugerencias automáticas): un solo paso. */
  applyTranslations(texts: Record<string, string>, tr: string, machine: string, label = 'sugerir traducciones') {
    const entries = Object.entries(texts).filter(([, t]) => t);
    if (!entries.length || !this.ensureFile(tr)) return 0;
    const pages = new Set(entries.map(([id]) => this.pageOfText(id)).filter((p) => p >= 0));
    for (const p of pages) this.begin(label, p);
    const f = this.files[tr];
    for (const [id, t] of entries) { f.texts[id] = t; this.machine[`${tr}:${id}`] = machine; }
    this.commit();
    return entries.length;
  }

  /** Página en la que está una región de texto (-1 si no está). */
  pageOfText(id: string) { return this.doc.pages.findIndex((p) => p.texts?.some((t) => t.id === id)); }

  /**
   * Textos leídos por el OCR en la transcripción `tr`, de varias páginas: un solo paso del historial.
   * Anota la herramienta en `source.tool` si no había ninguna (spec §5: el OCR usado con `original`).
   */
  applyOcr(results: Map<number, Record<string, string>>, tr: string, tool: string, low: string[], label = 'leer el texto (OCR)') {
    if (!results.size) return 0;
    this.ensureFile(tr);
    this.beginGlobal(label);
    for (const page of results.keys()) this.begin(label, page);
    const f = this.files[tr];
    let n = 0;
    for (const texts of results.values()) for (const [id, text] of Object.entries(texts)) { if (text) { f.texts[id] = text; n++; } }
    if (n && !f.source?.tool) f.source = { ...(f.source ?? { type: 'original' }), tool };
    this.commit();
    for (const id of low) this.review[id] = true;
    return n;
  }

  // --- Índice (contents) -------------------------------------------------------------------------
  // Cada entrada va de su página de inicio a la de fin. Al añadir, mover o quitar una, la anterior
  // se ajusta si iba seguida (sin huecos); los huecos que hubiera se respetan.

  get contents(): ContentsEntry[] { return this.doc.contents ?? []; }
  private pageIdx(id: string) { return this.doc.pages.findIndex((p) => p.id === id); }
  /** Entradas ordenadas por su página de inicio, con sus índices de página. */
  get chapters() {
    return this.contents.map((c) => ({ c, start: this.pageIdx(c.start), end: this.pageIdx(c.end) })).sort((a, b) => a.start - b.start);
  }
  /** La entrada del índice que contiene la página. */
  chapterAt(i = this.current) { return this.chapters.findLast((x) => x.start <= i && x.end >= i)?.c; }
  /** Idioma de los títulos del índice: el de las imágenes. */
  private get titleLang() { return this.refs.find((r) => r.lettering === 'image')?.lang ?? 'und'; }

  /** Deja las entradas en orden, sin solaparse y dentro del cómic. */
  private fixContents(list: ContentsEntry[]) {
    const last = this.doc.pages.length - 1;
    const at = list.map((c) => ({ c, s: this.pageIdx(c.start), e: this.pageIdx(c.end) })).sort((a, b) => a.s - b.s);
    at.forEach((x, i) => {
      const next = at[i + 1];
      let e = x.e < x.s ? x.s : Math.min(x.e, last);
      if (next && e >= next.s) e = next.s - 1;
      x.c.end = this.doc.pages[e].id;
    });
    if (at.length) this.doc.contents = at.map((x) => x.c); else delete this.doc.contents;
  }

  /** Empieza una entrada nueva en la página (si no empieza ya otra ahí). Devuelve su id. */
  addChapter(page = this.current): string | undefined {
    const list = this.chapters;
    if (list.some((x) => x.start === page)) return undefined;
    const prev = list.findLast((x) => x.start < page), next = list.find((x) => x.start > page);
    const last = this.doc.pages.length - 1;
    const typed = list.filter((x) => x.start < page && (x.c.type === 'chapter' || x.c.type === 'episode')).at(-1)?.c;
    const type = typed?.type ?? (this.doc.metadata?.layout === 'scrolled' ? 'episode' : 'chapter');
    const n = Number(typed?.number);
    const number = typed ? (Number.isInteger(n) ? String(n + 1) : '') : '1';
    const used = new Set([...this.doc.pages.flatMap((p) => [p.id, ...(p.panels ?? []).map((v) => v.id), ...(p.texts ?? []).map((t) => t.id)]), ...this.contents.map((c) => c.id)]);
    const base = number ? `${type === 'episode' ? 'ep' : type === 'chapter' ? 'ch' : 's'}-${number}` : 's';
    let id = base, k = 2;
    while (used.has(id) || (id === 's' && base === 's')) id = `${base}-${k++}`;
    // Hasta donde llegaba la anterior, si iba seguida; si no, hasta la siguiente.
    const end = prev && prev.end >= page ? prev.end : next ? next.start - 1 : last;
    this.changeGlobal('añadir capítulo', () => {
      const entry: ContentsEntry = { id, type, ...(number ? { number } : {}), start: this.doc.pages[page].id, end: this.doc.pages[end].id };
      if (prev && prev.end >= page) this.doc.contents!.find((c) => c.id === prev.c.id)!.end = this.doc.pages[page - 1].id;
      this.fixContents([...this.contents, entry]);
    });
    return id;
  }

  /** Cambia la página donde empieza una entrada (entre la anterior y la siguiente). */
  setChapterStart(id: string, page: number): boolean {
    const list = this.chapters, k = list.findIndex((x) => x.c.id === id);
    if (k < 0) return false;
    const me = list[k], prev = list[k - 1], next = list[k + 1];
    if (page === me.start || (prev && page <= prev.start) || (next && page >= next.start) || page < 0 || page >= this.doc.pages.length) return false;
    this.changeGlobal('mover el inicio del capítulo', () => {
      const cs = this.doc.contents!;
      // La anterior, si iba seguida, sigue llegando justo hasta esta.
      if (prev && prev.end === me.start - 1) cs.find((c) => c.id === prev.c.id)!.end = this.doc.pages[page - 1].id;
      const c = cs.find((x) => x.id === id)!;
      c.start = this.doc.pages[page].id;
      if (me.end < page) c.end = this.doc.pages[next ? next.start - 1 : this.doc.pages.length - 1].id;
      this.fixContents(cs);
    });
    return true;
  }

  /** Cambia el tipo, el número o el título (en el idioma de las imágenes) de una entrada. */
  updateChapter(id: string, patch: { type?: string; number?: string; title?: string }) {
    const field = Object.keys(patch)[0] ?? '';
    this.changeGlobal('editar el índice', () => {
      const c = this.doc.contents?.find((x) => x.id === id);
      if (!c) return;
      if (patch.type !== undefined) c.type = patch.type;
      if (patch.number !== undefined) { if (patch.number.trim()) c.number = patch.number.trim(); else delete c.number; }
      if (patch.title !== undefined) {
        const t = { ...(c.title ?? {}) };
        const key = Object.keys(t).find((k) => k !== 'und') ?? this.titleLang;
        delete t.und;
        if (patch.title.trim()) t[key] = patch.title; else delete t[key];
        if (Object.keys(t).length) c.title = t; else delete c.title;
      }
    }, `contents:${id}:${field}`);
  }

  /** Título de una entrada en una traducción (fichero de traducción, `contents`). */
  chapterTitleIn(id: string, tr = this.active) { return tr ? this.files[tr]?.contents?.[id] ?? '' : ''; }
  setChapterTitleIn(id: string, value: string, tr = this.active) {
    if (!tr || !this.ensureFile(tr)) return;
    this.changeGlobal('traducir el índice', () => {
      const f = this.files[tr];
      const map = { ...(f.contents ?? {}) };
      if (value.trim()) map[id] = value; else delete map[id];
      if (Object.keys(map).length) f.contents = map; else delete f.contents;
    }, `contents:${tr}:${id}`);
  }

  /** Quita una entrada: la anterior, si iba seguida, se alarga hasta donde llegaba esta. */
  removeChapter(id: string) {
    const list = this.chapters, k = list.findIndex((x) => x.c.id === id);
    if (k < 0) return;
    const me = list[k], prev = list[k - 1];
    this.changeGlobal('quitar capítulo', () => {
      const cs = this.doc.contents!.filter((c) => c.id !== id);
      if (prev && prev.end === me.start - 1) cs.find((c) => c.id === prev.c.id)!.end = this.doc.pages[me.end].id;
      this.fixContents(cs);
      // Y su título y sinopsis en las traducciones (si no, serían claves sin entrada: S3).
      for (const f of Object.values(this.files)) {
        if (f.contents) { delete f.contents[id]; if (!Object.keys(f.contents).length) delete f.contents; }
        if (f.contentsSynopsis) { delete f.contentsSynopsis[id]; if (!Object.keys(f.contentsSynopsis).length) delete f.contentsSynopsis; }
      }
    });
  }

  /** Cambia la ficha (metadatos) de una vez. */
  setMetadata(md: Manifest['metadata']) {
    this.changeGlobal('editar la ficha', () => { if (md && Object.keys(md).length) this.doc.metadata = clone(md); else delete this.doc.metadata; });
  }

  // --- Traducciones ---------------------------------------------------------------------------

  /** Id libre para una traducción: el idioma, y si ya existe, con un número. */
  private trId(lang: string) {
    const used = new Set(this.refs.map((r) => r.id));
    let id = lang, n = 2;
    while (used.has(id)) id = `${lang}-${n++}`;
    return id;
  }
  private hrefFor(id: string) {
    const used = new Set(this.refs.map((r) => r.href).filter(Boolean));
    let href = `koma/${id}.json`, n = 2;
    while (used.has(href)) href = `koma/${id}-${n++}.json`;
    return href;
  }

  /** La traducción tiene fichero (la de la imagen puede no tenerlo hasta que se transcribe algo). */
  ensureFile(id: string): TranslationFile | undefined {
    if (this.files[id]) return this.files[id];
    const ref = this.refs.find((r) => r.id === id);
    if (!ref) return undefined;
    this.changeGlobal('crear la transcripción', () => {
      const r = this.doc.translations!.find((x) => x.id === id)!;
      r.href ??= this.hrefFor(id);
      this.files[id] = {
        koma: this.doc.koma ?? '0.1', id, lang: r.lang, ...(r.label ? { label: r.label } : {}),
        source: { type: r.lettering === 'image' ? 'original' : 'human' }, texts: {},
      };
    });
    return this.files[id];
  }

  /** Añade una traducción con fichero propio. */
  addTranslation(o: { lang: string; label?: string; lettering?: 'text' | 'image'; source?: TranslationFile['source']; writingMode?: TranslationFile['writingMode'] }) {
    const lang = canonicalLang(o.lang);
    const id = this.trId(lang);
    const lettering = o.lettering ?? 'text';
    this.changeGlobal('añadir idioma', () => {
      const href = this.hrefFor(id);
      if (!this.doc.translations) this.doc.translations = [];
      this.doc.translations.push({ id, lang, lettering, ...(o.label ? { label: o.label } : {}), href });
      this.files[id] = {
        koma: this.doc.koma ?? '0.1', id, lang, ...(o.label ? { label: o.label } : {}),
        ...(o.writingMode && o.writingMode !== 'horizontal-tb' ? { writingMode: o.writingMode } : {}),
        source: o.source ?? { type: lettering === 'image' ? 'original' : 'human' }, texts: {},
      };
      // Como en el asistente: los títulos y sinopsis sin idioma ("und") pasan a ser del de las imágenes.
      if (lettering === 'image') this.retagUnd(lang);
    });
    this.active = id;
    return id;
  }

  private retagUnd(lang: string) {
    const fix = (t?: Record<string, string>) => { if (t && 'und' in t && !(lang in t)) { t[lang] = t.und; delete t.und; } };
    const md = this.doc.metadata;
    if (md) { fix(md.title); fix(md.synopsis); fix(md.series?.title); fix(md.series?.synopsis); }
    for (const c of this.doc.contents ?? []) { fix(c.title); fix(c.synopsis); }
  }

  /** Cambia los datos de una traducción (nombre, idioma, procedencia, escritura). */
  updateTranslation(id: string, patch: { lang?: string; label?: string; source?: TranslationFile['source']; writingMode?: TranslationFile['writingMode'] }) {
    this.changeGlobal('cambiar el idioma', () => {
      const ref = this.doc.translations?.find((r) => r.id === id);
      if (!ref) return;
      const f = this.files[id];
      if (patch.lang !== undefined) { ref.lang = canonicalLang(patch.lang); if (f) f.lang = ref.lang; }
      if (patch.label !== undefined) {
        if (patch.label.trim()) { ref.label = patch.label.trim(); if (f) f.label = ref.label; }
        else { delete ref.label; if (f) delete f.label; }
      }
      if (f && patch.source !== undefined) {
        const s = Object.fromEntries(Object.entries(patch.source).filter(([, v]) => typeof v === 'string' && v.trim() !== '')) as TranslationFile['source'];
        f.source = s;
      }
      if (f && patch.writingMode !== undefined) { if (patch.writingMode === 'vertical-rl') f.writingMode = 'vertical-rl'; else delete f.writingMode; }
    });
  }

  removeTranslation(id: string) {
    this.changeGlobal('quitar idioma', () => {
      this.doc.translations = (this.doc.translations ?? []).filter((r) => r.id !== id);
      if (!this.doc.translations.length) delete this.doc.translations;
      delete this.files[id];
    });
    if (this.active === id) this.active = this.refs.find((t) => t.lettering === 'text')?.id ?? this.refs[0]?.id;
  }

  /** Cuántas regiones tienen texto en una traducción (para el progreso). */
  coverage(id: string) {
    const total = this.doc.pages.reduce((n, p) => n + (p.texts?.length ?? 0), 0);
    const f = this.files[id];
    const done = f ? Object.keys(f.texts).length : 0;
    return { done, total };
  }
}
