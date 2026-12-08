<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { planRecut, type DetectedBubble, type Manifest, type Panel, type RecutPlan, type StripCut, type TextRegion } from 'koma-js';
  import type { Opened } from '../lib/open.ts';
  import { EditorState, fingerprint } from '../lib/editor.svelte.ts';
  import { detectPage, detectStrip, detectTexts } from '../lib/detect.ts';
  import { categoryLabel, contentTypeLabel, genreLabel, langName } from '../lib/labels.ts';
  import PageImage from './ui/PageImage.svelte';
  import Canvas from './editor/Canvas.svelte';
  import Toolbar from './editor/Toolbar.svelte';
  import PanelList from './editor/PanelList.svelte';
  import TextList from './editor/TextList.svelte';
  import LangsDialog from './editor/LangsDialog.svelte';
  import OcrInstallDialog from './editor/OcrInstallDialog.svelte';
  import { installPacks, missing, missingFor, ocr, refreshOcr } from '../lib/ocr/install.svelte.ts';
  import { dictPacksFor, loadLexicon } from '../lib/ocr/lexicon.svelte.ts';
  import { combineTextDetections, groupTextLines, reviewTexts, wordsOf } from 'koma-js';
  import { chosenDet, detectLines, detInstalled, detPacks, detSettings, stopDet } from '../lib/textdet/engine.svelte.ts';
  import PrepareScreen from './editor/PrepareScreen.svelte';
  import { estimate, record, type PrepareTask, type StepState, type TaskInfo } from '../lib/prepare.svelte.ts';
  import { estimatePages, stop as stopDepth } from '../lib/depth/engine.ts';
  import { BACKEND_LABEL, chosen, depthSettings, detect, markGpuBad, packsFor, workersFor } from '../lib/depth/device.svelte.ts';
  import DepthPanel from './editor/DepthPanel.svelte';
  import { modelFor, type OcrPack } from '../lib/ocr/packs.ts';
  import { readPages, stop as stopOcr, toolName } from '../lib/ocr/engine.ts';
  import Problems from './editor/Problems.svelte';
  import SaveDialog from './editor/SaveDialog.svelte';
  import Reader from './reader/Reader.svelte';
  import StripView from './editor/StripView.svelte';
  import RecutDialog from './editor/RecutDialog.svelte';
  import ContentsList from './editor/ContentsList.svelte';
  import FichaDialog from './editor/FichaDialog.svelte';
  import TranslateView from './editor/TranslateView.svelte';
  import { madeFile, madeImages, nameTramos, outputType, renamedFile, renderTramos, type RecutFormat } from '../lib/recut.ts';
  import type { Session } from '../lib/session.svelte.ts';
  import { ValidationContext, type Issue } from '../lib/validate.ts';
  import { canPickFolder, hasFile, pickFolder, pickTarget, saveCbz, saveSidecarSet, sidecarSet, suggestedName, type SaveKind, type Target } from '../lib/save.ts';
  import { dropRecovery, saveImagesRecovery, saveRecovery, savePackRecovery } from '../lib/recovery.ts';

  let { opened, manifest, extra, session, onclose, onsettings, prepare = false, onprepared }: {
    opened: Opened; manifest: Manifest; extra: { name: string; data: unknown }[]; session: Session;
    onclose: () => void; onsettings: (section?: string) => void;
    /** Al llegar del asistente: ofrecer preparar las páginas automáticamente. */
    prepare?: boolean; onprepared?: () => void;
  } = $props();

  // El editor trabaja sobre su propia copia.
  // svelte-ignore state_referenced_locally
  const ed = new EditorState(manifest, extra, opened.pack, opened.files);
  const pages = $derived(ed.doc.pages);
  const md = $derived(ed.doc.metadata ?? {});
  const scrolled = $derived(md.layout === 'scrolled');
  const fileOf = (i: number) => opened.files.find((f) => f.name === pages[i]?.image);
  const first = (t?: Record<string, string>) => (t ? Object.values(t)[0] : undefined);
  const chapterAt = (i: number) => ed.doc.contents?.find((c) => c.start === pages[i]?.id);
  const snapshot = () => $state.snapshot(ed.doc) as Manifest;

  let canvas = $state<Canvas>();
  let help = $state(false);
  type Tab = 'panels' | 'texts' | 'contents' | 'problems';
  let tab = $state<Tab>('panels');
  let langsOpen = $state(false);
  let fichaOpen = $state(false);
  /** Las pestañas de viñetas y textos son también la capa que se edita en la página. */
  function showTab(t: Tab) {
    tab = t;
    if (t === 'panels' || t === 'texts') { ed.layer = t; if (ed.tool !== 'select' && t === 'texts') ed.tool = 'select'; }
  }
  /** Vista de lectura abierta, desde dónde. */
  let reading = $state<{ page: number; panel?: string }>();
  const read = () => { reading = { page: ed.current, panel: ed.selected }; };

  // --- Validación en vivo ----------------------------------------------------------------------
  // svelte-ignore state_referenced_locally
  const vctx = new ValidationContext(opened);
  let issues = $state.raw<Issue[]>([]);
  let headsTick = $state(0);
  const nErrors = $derived(issues.filter((i) => i.level === 'error').length);
  // Una sola vez: las cabeceras de las imágenes no cambian al editar.
  $effect(() => {
    const ctrl = new AbortController();
    untrack(() => vctx.load(snapshot(), () => setTimeout(() => headsTick++), ctrl.signal)).catch(() => {});
    return () => ctrl.abort();
  });
  // Tira cortada de nuevo: otras imágenes (sus medidas, y las que ya no están en el CBZ).
  $effect(() => {
    if (!ed.structureTick) return;
    const ctrl = new AbortController();
    untrack(() => vctx.refresh(snapshot(), ctrl.signal)).then(() => headsTick++, () => {});
    return () => ctrl.abort();
  });
  $effect(() => {
    void ed.version; void headsTick;
    const t = setTimeout(() => { issues = vctx.check(snapshot(), ed.extras(), ed.packEntries()); }, 250);
    return () => clearTimeout(t);
  });

  // --- Cambios sin guardar y copia local ---------------------------------------------------------
  let dirty = $state(false);
  $effect(() => {
    void ed.version; void session.saved;
    const t = setTimeout(async () => {
      const doc = snapshot();
      const extras = ed.extras();
      dirty = fingerprint(doc, extras) !== session.saved;
      if (!dirty) { session.backupAt = undefined; await dropRecovery(session.key); return; }
      if (await saveRecovery({ key: session.key, name: opened.name, savedAt: Date.now(), manifest: doc, extra: extras })) session.backupAt = Date.now();
    }, 600);
    return () => clearTimeout(t);
  });
  // Los mapas de profundidad van aparte en la copia local, y solo cuando cambian (pesan más).
  let packSaved = 0;
  $effect(() => {
    const tick = ed.depthTick;
    if (tick === packSaved) return;
    const t = setTimeout(async () => { if (await savePackRecovery(session.key, opened.pack)) packSaved = tick; }, 1500);
    return () => clearTimeout(t);
  });
  // Y las imágenes de los tramos nuevos, si se volvió a cortar la tira.
  $effect(() => {
    if (!ed.structureTick) return;
    const t = setTimeout(() => { saveImagesRecovery(session.key, madeImages(opened.files)); }, 1500);
    return () => clearTimeout(t);
  });
  $effect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  });
  const time = (t?: number) => (t ? new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }) : '');

  // --- Guardar -----------------------------------------------------------------------------------
  let saveOpen = $state(false);
  let saving = $state<{ done: number; total: number }>();
  let saveError = $state<string>();

  /** Ctrl+S: si ya se guardó en un fichero y no hay errores, vuelve a guardar ahí sin preguntar. */
  function quickSave() {
    if (saving) return;
    const issuesNow = vctx.check(snapshot(), ed.extras(), ed.packEntries());
    issues = issuesNow;
    const known = session.target?.kind === 'file' || session.target?.kind === 'dir';
    if (known && !issuesNow.some((i) => i.level === 'error')) save(session.kind, true);
    else { saveError = undefined; saveOpen = true; }
  }

  async function save(kind: SaveKind, again = false) {
    saveError = undefined;
    const doc = snapshot();
    const extras = ed.extras();
    try {
      let target: Target | undefined;
      if (kind === 'cbz') {
        target = again && session.target?.kind === 'file' ? session.target : await pickTarget(suggestedName(opened, 'cbz'), 'cbz');
        if (!target) return;
        saving = { done: 0, total: opened.files.length };
        await saveCbz(doc, extras, opened, target, (done, total) => { saving = { done, total }; }, ed.packEntries());
      } else {
        // Los datos van junto al CBZ: se elige su carpeta y se comprueba que el CBZ está ahí.
        const set = sidecarSet(doc, extras, opened, ed.packEntries());
        if (again && session.target?.kind === 'dir') target = session.target;
        else if (canPickFolder()) {
          const dir = await pickFolder();
          if (!dir) return;
          if (!(await hasFile(dir, opened.fileName))
            && !confirm(`En la carpeta «${dir.name}» no está «${opened.fileName}». Los lectores solo encuentran los datos junto a su CBZ. ¿Guardar ahí de todos modos?`)) return;
          target = { kind: 'dir', handle: dir, name: dir.name };
        } else target = { kind: 'download', name: set.files[0].name };
        saving = { done: 0, total: set.files.length };
        await saveSidecarSet(set, target);
        saving = { done: set.files.length, total: set.files.length };
      }
      session.saved = fingerprint(doc, extras);
      session.savedAt = Date.now();
      session.kind = kind;
      session.target = target.kind === 'download' ? undefined : target;
      dirty = false;
      saveOpen = false;
      ed.toast = { text: target.kind === 'file' ? `Guardado en «${target.name}»`
        : target.kind === 'dir' ? `Guardado junto a «${opened.fileName}»${target.name ? `, en la carpeta «${target.name}»` : ''}`
        : kind === 'cbz' ? `Descargado «${target.name}»` : 'Descargados los datos: ponlos junto al CBZ sin cambiarles el nombre' };
    } catch (e) {
      saveError = `No se ha podido guardar: ${(e as Error).message}`;
      saveOpen = true;
    } finally {
      saving = undefined;
    }
  }

  /** Ir a lo que señala un problema: la página y, si lo hay, la viñeta o el texto (en su capa). */
  function goTo(page?: number, panel?: string, text?: string) {
    if (page === undefined) return;
    ed.goTo(page);
    if (text) { ed.layer = 'texts'; ed.selected = text; }
    else if (panel) { ed.layer = 'panels'; ed.selected = panel; }
  }

  // --- Detección automática --------------------------------------------------------------------
  let job = $state<{ label: string; done: number; total: number; ctrl: AbortController; title?: string }>();

  async function run(label: string, indexes: number[], work: (signal: AbortSignal, found: Map<number, Panel[]>) => Promise<void>) {
    if (job || !indexes.length) return;
    const ctrl = new AbortController();
    job = { label, done: 0, total: indexes.length, ctrl };
    const found = new Map<number, Panel[]>();
    try {
      await work(ctrl.signal, found);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') ed.toast = { text: `No se ha podido detectar: ${(e as Error).message}` };
    }
    const cancelled = ctrl.signal.aborted;
    job = undefined;
    // Lo detectado se aplica de una vez: un solo «deshacer» lo quita todo.
    ed.replacePanels(found, label);
    const n = [...found.values()].reduce((a, v) => a + v.length, 0);
    if (found.size) ed.toast = { text: `${cancelled ? 'Detección parada. ' : ''}${n} viñeta${n === 1 ? '' : 's'} en ${found.size} página${found.size === 1 ? '' : 's'}`, undo: true };
    else if (cancelled) ed.toast = { text: 'Detección cancelada' };
    else if (!ed.toast) ed.toast = { text: 'No se han encontrado viñetas: dibújalas con R, E o P' };
  }

  const dir = (): 'rtl' | 'ltr' => (ed.rtl ? 'rtl' : 'ltr');

  // --- Detección de bocadillos -----------------------------------------------------------------
  /** Altura de letra del rotulado medida en páginas anteriores: ayuda en las que tienen poco texto. */
  let letterHeight: number | undefined;

  /** Ya se ofreció instalar la detección de texto con el modelo (para no insistir en cada detección). */
  const DET_OFFERED = 'koma.textdet.offered';
  const detOffered = () => { try { return !!localStorage.getItem(DET_OFFERED); } catch { return true; } };

  async function runTexts(label: string, indexes: number[], classic = false) {
    if (job || !indexes.length) return;
    if (!ocr.checked) await refreshOcr();
    // Con el modelo de detección de texto si está instalado; si no, la primera vez se ofrece (y con
    // «Ahora no» se detecta como siempre, solo los bocadillos claros).
    if (!classic && !detInstalled() && !detOffered()) {
      try { localStorage.setItem(DET_OFFERED, '1'); } catch { /* sin almacenamiento */ }
      ocrInstall = { packs: missing(detPacks()), det: true, then: () => runTexts(label, indexes), later: () => runTexts(label, indexes, true) };
      return;
    }
    const model = !classic && detInstalled();
    const det = model ? await chosenDet() : undefined;
    const ctrl = new AbortController();
    job = { label, title: model ? `Detectando el texto (${det!.backend === 'gpu' ? 'GPU' : 'CPU'})…` : undefined, done: 0, total: indexes.length, ctrl };
    const found = new Map<number, DetectedBubble[]>();
    // Regiones nuevas dudosas del modelo, para comprobarlas con el OCR (si está instalado su idioma).
    const doubtful = new Map<number, { id: string; shape: TextRegion['shape'] }[]>();
    let used = det?.backend;
    try {
      for (const i of indexes) {
        if (ctrl.signal.aborted) break;
        const f = fileOf(i);
        if (f) {
          const r = await detectTexts(f, letterHeight);
          if (r.letterHeight) letterHeight = r.letterHeight;
          if (det) {
            const d = await detectLines(f, det.backend);
            used = d.backend;
            // Con los píxeles: dos bocadillos pegados (o separados por un trazo) no se juntan.
            const regions = groupTextLines(d.lines, d.width, d.height, r.px);
            const all = combineTextDetections(r.bubbles, d.lines, regions, { width: d.width, height: d.height, px: r.px });
            const sure: DetectedBubble[] = [], check: { id: string; shape: TextRegion['shape'] }[] = [];
            all.forEach(({ score, ...b }, k) => {
              const narrow = b.shape.type === 'rect' && b.shape.w * d.width < 60;
              if (score !== undefined && (score < 0.95 || narrow)) check.push({ id: `d${k}`, shape: b.shape }); else sure.push(b);
            });
            if (sure.length || check.length) found.set(i, sure);
            if (check.length) doubtful.set(i, check);
          } else if (r.bubbles.length) found.set(i, r.bubbles);
        }
        if (job) job.done++;
      }
      // Lo dudoso: se queda si el OCR lee algo (con el idioma de la transcripción, si está instalado).
      const img = ed.refs.find((x) => x.lettering === 'image');
      const pack = img ? modelFor(img.lang) : undefined;
      if (doubtful.size && pack && !missingFor(img!.lang).length && !ctrl.signal.aborted) {
        if (job) job.title = 'Comprobando lo dudoso…';
        const tasks = [...doubtful].flatMap(([i, regions]) => { const f = fileOf(i); return f ? [{ index: i, file: f, regions }] : []; });
        const read = new Set<string>();
        await readPages(tasks, pack, workersFor(await detect()), img!.lang, { signal: ctrl.signal, onRegion: (i, id, res) => { if (res.text) read.add(`${i}:${id}`); } });
        for (const [i, regions] of doubtful) for (const r of regions) if (read.has(`${i}:${r.id}`)) found.get(i)?.push({ kind: 'caption', shape: r.shape });
      } else for (const [i, regions] of doubtful) for (const r of regions) found.get(i)?.push({ kind: 'caption', shape: r.shape });
    } catch (e) {
      ed.toast = { text: `No se han podido detectar: ${(e as Error).message}` };
    }
    const cancelled = ctrl.signal.aborted;
    job = undefined;
    for (const [i, b] of found) if (!b.length) found.delete(i);
    // De una vez: un solo «deshacer» lo quita todo. Lo que ya estaba dibujado no se toca.
    const n = ed.addDetectedTexts(found, label);
    const how = used ? ` · ${used === 'gpu' ? 'GPU' : 'CPU'}` : '';
    if (n) ed.toast = { text: `${cancelled ? 'Detección parada. ' : ''}${n} ${n === 1 ? 'región' : 'regiones'} de texto en ${found.size} página${found.size === 1 ? '' : 's'}${how}. Revisa y escribe lo que dicen.`, undo: true };
    else if (cancelled) ed.toast = { text: 'Detección cancelada' };
    else ed.toast = { text: found.size ? 'Ya estaban todos: no hay textos nuevos' : 'No se ha encontrado texto: dibuja las regiones con R, E o P' };
  }
  // --- OCR: leer el texto de las regiones ---------------------------------------------------------
  let langsPreset = $state<'image'>();
  function openLangs(preset?: 'image') { langsPreset = preset; langsOpen = true; }
  let ocrInstall = $state<{ packs: OcrPack[]; lang?: string; then: () => void; later?: () => void; depth?: boolean; det?: boolean }>();

  // --- Profundidad (extensión depth, spec §10.1) ------------------------------------------------------
  /**
   * Calcula el mapa de profundidad de esta página o de todas las que no lo tienen o lo tienen
   * desactualizado. Si falta el motor o el modelo, se ofrece instalarlo y se sigue.
   */
  async function computeDepth(scope: 'page' | 'all') {
    if (job) return;
    if (!ocr.checked) await refreshOcr();
    // Vía de este equipo (D31): la elegida en Ajustes o la mejor que admite.
    const info = await detect();
    let backend = chosen(info);
    const need = missing(packsFor(backend));
    if (need.length) { ocrInstall = { packs: need, depth: true, then: () => computeDepth(scope) }; return; }
    const list = scope === 'page' ? [ed.current] : pages.map((_, i) => i).filter((i) => ed.depthState(i) !== 'ok');
    if (!list.length) { ed.toast = { text: 'Todas las páginas tienen el mapa al día' }; return; }
    const ctrl = new AbortController();
    job = { label: 'calcular la profundidad', title: `Calculando la profundidad (${backend === 'cpu' ? 'CPU' : 'GPU'})…`, done: 0, total: list.length, ctrl };
    let done = 0;
    const start = performance.now();
    const keys = new Map(list.map((i) => [i, ed.depthKey(i)]));
    const tasks = (idx: number[]) => idx.flatMap((i) => {
      const f = fileOf(i);
      const pg = $state.snapshot(pages[i]);
      return f ? [{ index: i, file: f, panels: (pg.panels ?? []).map((v) => v.shape), texts: (pg.texts ?? []).map((t) => t.shape) }] : [];
    });
    const onPage = (i: number, png: Uint8Array, _ms: number, perInference: number) => {
      ed.setDepth(i, png, keys.get(i));
      done++;
      if (job) job.done = done;
      // En automático, una GPU que va más lenta que la CPU no compensa: se recuerda y se sigue en la CPU.
      if (backend !== 'cpu' && depthSettings.mode === 'auto' && perInference > 1200) throw new GpuSlow();
    };
    let note = '';
    try {
      try {
        await estimatePages(tasks(list), backend, workersFor(info), scrolled, { signal: ctrl.signal, onPage });
      } catch (e) {
        // La GPU falla o va lenta: en automático se pasa a la CPU con lo que falte.
        if (backend === 'cpu' || ctrl.signal.aborted || depthSettings.mode !== 'auto') throw e;
        markGpuBad(info, e instanceof GpuSlow ? 'va más lenta que la CPU' : (e as Error).message);
        backend = chosen(info);
        note = e instanceof GpuSlow ? ' · la GPU iba lenta: se sigue en la CPU' : ' · la GPU ha fallado: se sigue en la CPU';
        const rest = list.filter((i) => ed.depthState(i) !== 'ok');
        const need2 = missing(packsFor(backend));
        if (need2.length) { job = undefined; ocrInstall = { packs: need2, depth: true, then: () => computeDepth(scope) }; return; }
        if (job) job.title = 'Calculando la profundidad (CPU)…';
        await estimatePages(tasks(rest), backend, workersFor(info), scrolled, { signal: ctrl.signal, onPage });
      }
    } catch (e) {
      if (!ctrl.signal.aborted) ed.toast = { text: `No se ha podido calcular la profundidad: ${(e as Error).message}` };
    }
    job = undefined;
    const wall = (performance.now() - start) / 1000;
    if (done && !ed.toast) ed.toast = { text: `${ctrl.signal.aborted ? 'Parado. ' : ''}Profundidad de ${done} página${done === 1 ? '' : 's'} en ${wall.toFixed(1)} s (${BACKEND_LABEL[backend]})${note}` };
    if (scope === 'page' && done) ed.showDepth = true;
  }
  class GpuSlow extends Error { constructor() { super('la GPU va más lenta que la CPU'); } }
  onDestroy(() => { stopDepth(); stopOcr(); stopDet(); });

  /**
   * Lee el texto de las imágenes y lo escribe en la transcripción (la traducción rotulada en la
   * imagen): de una región, de las regiones sin texto de la página o de todo el cómic. Si falta el
   * motor o el idioma, se ofrece instalarlo y se sigue.
   */
  async function readTexts(scope: 'region' | 'page' | 'all', id?: string) {
    if (job) return;
    const img = ed.refs.find((r) => r.lettering === 'image');
    if (!img) {
      ed.toast = { text: 'Indica antes en qué idioma está el texto de las imágenes' };
      openLangs('image');
      return;
    }
    const pack = modelFor(img.lang);
    if (!pack) { ed.toast = { text: `Aún no hay OCR para ${langName(img.lang).toLowerCase()}` }; return; }
    if (!ocr.checked) await refreshOcr();
    // El motor, el idioma y, si la revisión con diccionario está activada, los diccionarios.
    const toInstall = [...missingFor(img.lang), ...missing(dictPacksFor(img.lang))];
    if (toInstall.length) { ocrInstall = { packs: toInstall, lang: img.lang, then: () => readTexts(scope, id) }; return; }

    // Qué leer: la región pedida (aunque ya tenga texto) o las que no tienen transcripción.
    const has = (tid: string) => !!ed.files[img.id]?.texts[tid];
    const targets = new Map<number, { id: string; shape: TextRegion['shape'] }[]>();
    if (scope === 'region' && id) {
      const t = ed.texts.find((x) => x.id === id);
      if (t) targets.set(ed.current, [t]);
    } else {
      const list = scope === 'page' ? [ed.current] : pages.map((_, i) => i);
      for (const i of list) {
        const ts = (pages[i].texts ?? []).filter((t) => !has(t.id));
        if (ts.length) targets.set(i, ts);
      }
    }
    const total = [...targets.values()].reduce((n, v) => n + v.length, 0);
    if (!total) {
      ed.toast = { text: ed.texts.length || scope === 'all' ? 'Todas las regiones ya tienen texto' : 'Esta página no tiene regiones de texto: detecta o dibuja los bocadillos' };
      return;
    }
    const ctrl = new AbortController();
    job = { label: 'leer el texto (OCR)', title: 'Leyendo el texto…', done: 0, total, ctrl };
    const results = new Map<number, Record<string, string>>();
    const low: string[] = [];
    // En workers, varias páginas a la vez (D32); las formas van como copia simple, sin el estado reactivo.
    const tasks = [...targets].flatMap(([i, ts]) => {
      const f = fileOf(i);
      return f ? [{ index: i, file: f, regions: ts.map((t) => ({ id: t.id, shape: $state.snapshot(t.shape) as TextRegion['shape'] })) }] : [];
    });
    try {
      await readPages(tasks, pack, workersFor(await detect()), img.lang, {
        signal: ctrl.signal,
        onRegion: (i, id, r) => {
          if (r.text) {
            const out = results.get(i) ?? {};
            out[id] = r.text;
            results.set(i, out);
            if (r.confidence < 0.8) low.push(id);
          }
          if (job) job.done++;
        },
      });
    } catch (e) {
      ed.toast = { text: `No se ha podido leer el texto: ${(e as Error).message}` };
    }
    const cancelled = ctrl.signal.aborted;
    // Revisión con diccionario (opcional, español): corrige lo claro y marca para revisar el resto.
    let corrected = 0;
    if (dictPacksFor(img.lang).length && results.size) {
      try {
        if (job) job.title = 'Revisando las palabras…';
        const lex = await loadLexicon(img.lang);
        // La revisión de koma-js: valen las palabras repetidas en lo leído (nombres propios) y las de
        // la transcripción ya hecha.
        const read = Object.assign({}, ...results.values()) as Record<string, string>;
        const review = reviewTexts(read, lex, wordsOf(Object.values(ed.files[img.id]?.texts ?? {})));
        for (const out of results.values()) for (const rid of Object.keys(out)) {
          const r = review[rid];
          if (r.fixes.length) { out[rid] = r.text; corrected++; }
          if ((r.fixes.length || r.unknown.length) && !low.includes(rid)) low.push(rid);
        }
      } catch (e) {
        ed.toast = { text: `No se ha podido usar el diccionario: ${(e as Error).message}` };
      }
    }
    job = undefined;
    const n = ed.applyOcr(results, img.id, toolName(pack), low);
    // Se ve lo leído: la transcripción pasa a ser la que se edita.
    if (n) ed.active = img.id;
    if (n) ed.toast = { text: `${cancelled ? 'Lectura parada. ' : ''}${n} texto${n === 1 ? '' : 's'} leído${n === 1 ? '' : 's'}${corrected ? ` · ${corrected} corregido${corrected === 1 ? '' : 's'} con el diccionario` : ''}${low.length ? ` · ${low.length} para revisar` : ''}`, undo: true };
    else if (!ed.toast) ed.toast = { text: cancelled ? 'Lectura cancelada' : 'No se ha podido leer texto en esas regiones' };
  }

  const detectTextsHere = () => runTexts('detectar bocadillos', [ed.current]);
  const detectTextsEmpty = () => runTexts('detectar bocadillos en todas las páginas', pages.map((p, i) => (p.texts?.length ? -1 : i)).filter((i) => i >= 0));

  async function detectHere() {
    if (scrolled) return detectWholeStrip();
    const i = ed.current, f = fileOf(i);
    if (!f) return;
    await run('detectar viñetas', [i], async (_s, found) => {
      found.set(i, await detectPage(pages[i], f, dir()));
      job!.done = 1;
    });
  }

  async function detectEmpty() {
    const todo = pages.map((p, i) => (p.panels?.length ? -1 : i)).filter((i) => i >= 0);
    await run('detectar en todas las páginas', todo, async (signal, found) => {
      for (const i of todo) {
        if (signal.aborted) break;
        const f = fileOf(i);
        if (f) {
          const panels = await detectPage(pages[i], f, dir());
          if (panels.length) found.set(i, panels);
        }
        if (job) job.done++;
      }
    });
  }

  async function detectWholeStrip() {
    const all = pages.map((_, i) => i);
    await run('detectar en la tira', all, async (signal, found) => {
      const res = await detectStrip(snapshot().pages, (p) => opened.files.find((f) => f.name === p.image), (d) => { if (job) job.done = d; }, signal);
      res.pages.forEach((p, i) => { if (p.panels?.length || pages[i].panels?.length) found.set(i, p.panels ?? []); });
    });
  }

  // --- Preparar las páginas automáticamente (al llegar del asistente) ---------------------------
  let prep = $state<{ tasks: TaskInfo[]; running: boolean; steps: StepState[]; installing: boolean; stop: boolean; keys: Record<string, { key: string; parallel: number }> }>();

  /** Qué se puede hacer en todo el cómic, en cuántas páginas y cuánto tardaría en este equipo. */
  async function buildPrepare() {
    if (!ocr.checked) await refreshOcr();
    const info = await detect();
    const workers = workersFor(info);
    const noPanels = scrolled ? pages : pages.filter((p) => !p.panels?.length);
    const noTexts = pages.filter((p) => !p.texts?.length);
    const img = ed.refs.find((r) => r.lettering === 'image');
    const ocrPack = img ? modelFor(img.lang) : undefined;
    const has = (tid: string) => !!(img && ed.files[img.id]?.texts[tid]);
    const ocrPages = img ? pages.filter((p) => !p.texts?.length || p.texts.some((t) => !has(t.id))) : [];
    const depthBackend = chosen(info);
    const depthPages = pages.filter((_, i) => ed.depthState(i) !== 'ok');
    // La detección de texto, en la GPU si se midió que gana o si hay WebGPU (aún sin medir).
    const m = detSettings.measured;
    const detGpu = m ? m.gpu !== undefined && (m.cpu === undefined || m.gpu < m.cpu) : !!(navigator as Navigator & { gpu?: unknown }).gpu;
    const keys = {
      panels: { key: 'panels', parallel: 1 },
      texts: { key: detGpu ? 'texts+model-gpu' : 'texts+model-cpu', parallel: 1 },
      ocr: { key: 'ocr', parallel: workers },
      depth: { key: depthBackend === 'cpu' ? 'depth-cpu' : 'depth-gpu', parallel: depthBackend === 'cpu' ? workers : 1 },
    };
    const tasks: TaskInfo[] = [
      { id: 'panels', label: 'Viñetas', hint: scrolled ? 'Busca las viñetas a lo largo de toda la tira.' : 'Busca las viñetas de cada página y su orden de lectura.', pages: noPanels.length, estimate: estimate(keys.panels.key, noPanels), needs: [], recommended: true },
      { id: 'texts', label: 'Bocadillos y textos', hint: 'Bocadillos, cartelas, texto suelto y onomatopeyas de cada página.', pages: noTexts.length, estimate: estimate(keys.texts.key, noTexts), needs: detPacks(), recommended: true },
      {
        id: 'ocr', label: 'Leer el texto (OCR)', hint: img ? `Transcribe lo que pone en cada bocadillo (${langName(img.lang).toLowerCase()}).` : '',
        pages: ocrPages.length, estimate: estimate(keys.ocr.key, ocrPages, workers), needs: img ? [...missingFor(img.lang), ...missing(dictPacksFor(img.lang))] : [],
        ...(!img ? { unavailable: 'Indica antes en qué idioma está el texto de las imágenes (paso «Idioma» del asistente o «Idiomas…» en el editor).' } : !ocrPack ? { unavailable: `Aún no hay OCR para ${langName(img.lang).toLowerCase()}.` } : {}),
        recommended: true,
      },
      { id: 'depth', label: 'Profundidad (paralaje)', hint: `El efecto de profundidad al leer, viñeta a viñeta, en ${depthBackend === 'cpu' ? 'la CPU' : 'la GPU'}. Va después de las viñetas y los textos.`, pages: depthPages.length, estimate: estimate(keys.depth.key, depthPages, keys.depth.parallel), needs: packsFor(depthBackend), recommended: false },
    ];
    prep = { tasks, running: false, steps: [], installing: false, stop: false, keys };
  }
  if (untrack(() => prepare)) buildPrepare().catch(() => onprepared?.());

  /** Hace las tareas elegidas, en orden, instalando antes lo que falte. */
  async function startPrepare(sel: PrepareTask[]) {
    const p = prep!;
    p.running = true;
    p.steps = sel.map((id) => ({ id, status: 'pending' }));
    for (const s of p.steps) {
      if (p.stop) { s.status = 'stopped'; continue; }
      s.status = 'running';
      const need = missing(p.tasks.find((t) => t.id === s.id)!.needs);
      if (need.length) {
        p.installing = true;
        try { await installPacks(need); } catch (e) { s.status = 'error'; s.note = `no se ha podido instalar: ${(e as Error).message}`; p.installing = false; continue; }
        p.installing = false;
      }
      // Las páginas en que se hace ahora (para medir el ritmo de este equipo).
      const img = ed.refs.find((r) => r.lettering === 'image');
      const on = s.id === 'panels' ? (scrolled ? pages : pages.filter((x) => !x.panels?.length))
        : s.id === 'texts' ? pages.filter((x) => !x.texts?.length)
        : s.id === 'ocr' ? pages.filter((x) => (x.texts ?? []).some((t) => !(img && ed.files[img.id]?.texts[t.id])))
        : pages.filter((_, i) => ed.depthState(i) !== 'ok');
      const measuredPages = $state.snapshot(on).map((x) => ({ width: x.width, height: x.height }));
      const t0 = performance.now();
      try {
        if (s.id === 'panels') await (scrolled ? detectWholeStrip() : detectEmpty());
        else if (s.id === 'texts') await runTexts('detectar bocadillos en todas las páginas', pages.map((x, i) => (x.texts?.length ? -1 : i)).filter((i) => i >= 0), !detInstalled());
        else if (s.id === 'ocr') await readTexts('all');
        else await computeDepth('all');
      } catch (e) { s.status = 'error'; s.note = (e as Error).message; continue; }
      if (p.stop) { s.status = 'stopped'; continue; }
      s.status = 'done';
      if (measuredPages.length) record(p.keys[s.id].key, performance.now() - t0, measuredPages, p.keys[s.id].parallel);
    }
    finishPrepare();
  }
  function stopPrepare() {
    if (!prep) return;
    prep.stop = true;
    job?.ctrl.abort();
    if (!prep.running) finishPrepare();
  }
  function finishPrepare() {
    const ran = prep?.running;
    prep = undefined;
    onprepared?.();
    if (!ran) return;
    const nPanels = pages.reduce((n, x) => n + (x.panels?.length ?? 0), 0), nTexts = pages.reduce((n, x) => n + (x.texts?.length ?? 0), 0);
    const img = ed.refs.find((r) => r.lettering === 'image');
    const read = img ? Object.values(ed.files[img.id]?.texts ?? {}).filter(Boolean).length : 0;
    const maps = pages.filter((_, i) => ed.depthState(i) === 'ok').length;
    ed.toast = { text: `Preparado: ${nPanels} viñetas, ${nTexts} textos${read ? `, ${read} leídos` : ''}${maps ? `, ${maps} mapas de profundidad` : ''}. Revísalo página a página.` };
  }

  // --- Tira vertical: ver la tira completa y volver a cortarla --------------------------------
  let view = $state<'page' | 'strip' | 'translate'>('page');
  $effect(() => { if (!scrolled && view === 'strip') view = 'page'; });
  let recut = $state.raw<RecutPlan>();

  function askRecut(cuts: StripCut[]) {
    const plan = planRecut(snapshot(), cuts);
    if (plan.unchanged) { ed.toast = { text: 'Los cortes son los de ahora: no hay nada que cambiar' }; return; }
    recut = plan;
  }

  /** Compone las imágenes de los tramos que cambian y pasa a los tramos nuevos (un solo «deshacer»). */
  async function applyRecut(format: RecutFormat) {
    const plan = recut!;
    recut = undefined;
    if (job) return;
    const doc = snapshot();
    const typeOf = await outputType(doc, plan, format);
    nameTramos(plan, typeOf);
    const total = plan.tramos.filter((t) => t.keep === undefined).length;
    const ctrl = new AbortController();
    job = { label: 'cortar la tira', title: 'Componiendo los tramos…', done: 0, total, ctrl };
    try {
      const made = await renderTramos(doc, plan, fileOf, typeOf, { signal: ctrl.signal, onProgress: (d) => { if (job) job.done = d; } });
      const images = plan.tramos.map((t, j) => (t.keep !== undefined ? renamedFile(fileOf(t.keep)!, plan.pages[j].image) : madeFile(plan.pages[j].image, made.get(j)!)));
      ed.applyRecut(plan, images);
      const notes = [plan.crossing ? `${plan.crossing} desborda${plan.crossing === 1 ? '' : 'n'}` : '', plan.unlinked.length ? `${plan.unlinked.length} texto${plan.unlinked.length === 1 ? '' : 's'} sin viñeta` : ''].filter(Boolean);
      ed.toast = { text: `Tira cortada de nuevo: ${plan.tramos.length} tramos, ${total} ${total === 1 ? 'imagen nueva' : 'imágenes nuevas'}${notes.length ? ` · ${notes.join(' · ')}` : ''}`, undo: true };
    } catch (e) {
      if (!ctrl.signal.aborted) ed.toast = { text: `No se ha podido cortar la tira: ${(e as Error).message}` };
      else ed.toast = { text: 'Corte cancelado: la tira se queda como estaba' };
    }
    job = undefined;
  }

  /** De la tira a editar una página (doble clic en una viñeta). */
  function openPage(page: number, panel?: string) {
    view = 'page';
    ed.goTo(page);
    showTab('panels');
    ed.tool = 'select';
    if (panel) ed.selected = panel;
  }

  // --- Avisos --------------------------------------------------------------------------------
  $effect(() => {
    if (!ed.toast) return;
    const t = ed.toast;
    const id = setTimeout(() => { if (ed.toast === t) ed.toast = undefined; }, t.undo ? 6000 : 3500);
    return () => clearTimeout(id);
  });

  // --- Teclado -------------------------------------------------------------------------------
  function onkeydown(e: KeyboardEvent) {
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, select, [contenteditable]')) return;
    if (saveOpen || reading || langsOpen || ocrInstall || recut || fichaOpen) return;
    if (help) { if (e.key === 'Escape' || e.key === '?') { help = false; e.preventDefault(); } return; }
    if (canvas?.isDrafting() && ['Escape', 'Enter', 'Backspace'].includes(e.key)) return;
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    let handled = true;

    if (mod && key === 's') { if (e.shiftKey) { saveError = undefined; saveOpen = true; } else quickSave(); }
    else if (mod && key === 'z') e.shiftKey ? ed.redo() : ed.undo();
    else if (mod && key === 'y') ed.redo();
    else if (mod) handled = false;
    // En la tira completa y al traducir no se edita la página: solo lo general.
    else if (view !== 'page') {
      if (key === 'l') read();
      else if (key === '?') help = true;
      else if (key === 'PageDown') ed.goTo(ed.current + 1);
      else if (key === 'PageUp') ed.goTo(ed.current - 1);
      else handled = false;
    }
    // Mayús + R/E/P convierte la viñeta seleccionada en esa forma.
    else if (e.shiftKey && ed.selected && (key === 'r' || key === 'e' || key === 'p')) ed.setType(key === 'r' ? 'rect' : key === 'e' ? 'ellipse' : 'polygon');
    else if (key === 'v') ed.tool = 'select';
    else if (key === 'r') ed.tool = 'rect';
    else if (key === 'e') ed.tool = 'ellipse';
    else if (key === 'p') ed.tool = 'polygon';
    else if (key === 'd') (ed.layer === 'panels' ? detectHere : detectTextsHere)();
    else if (key === 'l') read();
    else if (key === '?') help = true;
    else if (key === '+' || key === '=') canvas?.zoomBy(1.25);
    else if (key === '-') canvas?.zoomBy(1 / 1.25);
    else if (key === '0') canvas?.fitPage();
    else if (key === 'Escape') { if (ed.tool !== 'select') ed.tool = 'select'; else if (ed.vertex !== undefined) ed.vertex = undefined; else ed.selected = undefined; }
    // Con un vértice elegido, Supr quita el vértice; si no, la viñeta.
    else if ((key === 'Delete' || key === 'Backspace') && ed.selected) {
      if (ed.vertex === undefined) ed.remove();
      else if (!ed.removeVertex()) ed.toast = { text: 'Un polígono necesita al menos 3 vértices' };
    }
    else if (key === 'Tab' && ed.items.length) ed.cycle(e.shiftKey ? -1 : 1);
    else if (key === 't') showTab(ed.layer === 'panels' ? 'texts' : 'panels');
    else if ((key === '[' || key === ']') && ed.selected) {
      const i = ed.items.findIndex((v) => v.id === ed.selected);
      ed.move(ed.selected, i + (key === '[' ? -1 : 1));
    } else if (key.startsWith('Arrow') && ed.selected) {
      const step = e.shiftKey ? 10 : 1;
      ed.nudge(key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0, key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0);
    } else if (key === 'PageDown' || key === (ed.rtl ? 'ArrowLeft' : 'ArrowRight') || (key === 'ArrowDown' && scrolled)) ed.goTo(ed.current + 1);
    else if (key === 'PageUp' || key === (ed.rtl ? 'ArrowRight' : 'ArrowLeft') || (key === 'ArrowUp' && scrolled)) ed.goTo(ed.current - 1);
    else handled = false;
    if (handled) e.preventDefault();
  }

  // La miniatura actual, siempre a la vista.
  let thumbs = $state<HTMLElement>();
  $effect(() => {
    const el = thumbs?.querySelector<HTMLElement>(`[data-i="${ed.current}"]`);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  function close() {
    if (dirty && !confirm('Hay cambios sin guardar. Queda una copia en este navegador: podrás recuperarla al volver a abrir el cómic. ¿Salir?')) return;
    onclose();
  }

  const SHORTCUTS: [string, string][] = [
    ['L', 'Vista de lectura: recorrer el cómic viñeta a viñeta'], ['V', 'Seleccionar y mover'], ['R · E · P', 'Dibujar rectángulo, elipse o polígono'], ['D', 'Detectar viñetas o bocadillos en la página'],
    ['T', 'Cambiar entre viñetas y textos'], ['Supr', 'Borrar lo seleccionado'], ['Tab', 'Seleccionar lo siguiente'], ['[  ]', 'Adelantar o retrasar en el orden de lectura'],
    ['Flechas', 'Mover la viñeta (con Mayús, de 10 en 10)'], ['Re Pág · Av Pág', 'Página anterior o siguiente'],
    ['Ctrl+S', 'Guardar (Ctrl+Mayús+S: guardar como)'], ['Ctrl+Z · Ctrl+Mayús+Z', 'Deshacer y rehacer'], ['+ · − · 0', 'Acercar, alejar y ver la página entera'],
    ['Ctrl + rueda', 'Zoom donde está el ratón'], ['Espacio + arrastrar', 'Desplazar la página'],
    ['Mayús + R · E · P', 'Convertir la viñeta en rectángulo, elipse o polígono'],
    ['+ en un lado', 'Arrastrar para añadir un vértice (o doble clic en el borde)'], ['Alt+clic', 'Quitar un vértice'], ['Esc', 'Cancelar o deseleccionar'],
  ];
</script>

<svelte:window {onkeydown} />

<div class="editor" class:wide={view === 'translate'}>
  <header class="bar">
    <button class="btn ghost small" onclick={close}>← Inicio</button>
    <div class="title">
      <strong>{first(md.series?.title) ?? opened.name}</strong>
      {#if md.unit?.number}<span class="muted">· {md.unit.type === 'volume' ? 'Tomo' : md.unit.type === 'chapter' ? 'Capítulo' : 'Nº'} {md.unit.number}</span>{/if}
    </div>
    <div class="spacer"></div>
    <button class="valid small" class:bad={nErrors} class:warn={!nErrors && issues.length} onclick={() => showTab('problems')}
      title="Comprobación según la especificación Koma">
      {nErrors ? `${nErrors} error${nErrors === 1 ? '' : 'es'}` : issues.length ? `Válido · ${issues.length} aviso${issues.length === 1 ? '' : 's'}` : '✓ Válido'}
    </button>
    <span class="state small muted" aria-live="polite"
      title={dirty && session.backupAt ? `Copia en este navegador a las ${time(session.backupAt)}, por si se cierra la pestaña` : undefined}>
      {#if saving}Guardando…
      {:else if dirty}<span class="dot" aria-hidden="true"></span>Sin guardar{session.backupAt ? ' · copia local' : ''}
      {:else if session.savedAt}Guardado a las {time(session.savedAt)}
      {:else if session.saved}Sin cambios
      {/if}
    </span>
    <button class="btn small ghost" onclick={() => onsettings()} title="Ajustes: OCR, traducción automática y profundidad" aria-label="Ajustes">⚙</button>
    <button class="btn small" onclick={() => (fichaOpen = true)} title="Título, número, tipo de obra, créditos y sinopsis">Ficha</button>
    <button class="btn small" onclick={read} title="Vista de lectura: comprobar el orden viñeta a viñeta (L)">▶ Leer</button>
    <button class="btn small primary" onclick={quickSave} disabled={!!saving} title="Guardar (Ctrl+S)">Guardar</button>
  </header>

  <nav class="thumbs" aria-label="Páginas" bind:this={thumbs}>
    {#each pages as p, i (p.id)}
      {#if chapterAt(i)}<button class="chapter small" onclick={() => { ed.goTo(i); showTab('contents'); }} title="Ver en el índice">{first(chapterAt(i)!.title) ?? `${contentTypeLabel(chapterAt(i)!.type)} ${chapterAt(i)!.number ?? ''}`}</button>{/if}
      <button class="thumb" data-i={i} class:on={i === ed.current} class:spread={p.spread} onclick={() => ed.goTo(i)} aria-label="Página {i + 1}, {p.panels?.length ?? 0} viñetas" aria-current={i === ed.current ? 'page' : undefined}>
        <PageImage file={fileOf(i)} alt="" fit={scrolled ? 'cover' : 'contain'} />
        <span class="n">{i + 1}</span>
        {#if p.panels?.length}<span class="pc" title="{p.panels.length} viñetas">▦ {p.panels.length}</span>{/if}
      </button>
    {/each}
  </nav>

  <main class="stage">
    <div class="tools" class:left={view === 'translate'}>
      <div class="views card" role="tablist" aria-label="Vista">
        <button role="tab" aria-selected={view === 'page'} onclick={() => (view = 'page')} title="Editar las viñetas y los textos">Editar</button>
        {#if scrolled}
          <button role="tab" aria-selected={view === 'strip'} onclick={() => (view = 'strip')} title="Ver la tira entera y cortar los tramos entre viñetas">Tira completa</button>
        {/if}
        <button role="tab" aria-selected={view === 'translate'} onclick={() => (view = 'translate')} title="Traducir: el original y la traducción en dos columnas, texto a texto">Traducir</button>
      </div>
      {#if view === 'page'}
        <Toolbar {ed} busy={!!job} ondetect={() => (ed.layer === 'panels' ? detectHere : detectTextsHere)()} onzoom={(f) => canvas?.zoomBy(f)} onfit={() => canvas?.fitPage()} onhelp={() => (help = true)} />
      {/if}
    </div>
    <div class="canvas">
      {#if view === 'strip'}
        <StripView {ed} {fileOf} busy={!!job} ondetect={detectWholeStrip} onapply={askRecut} onopen={openPage} />
      {:else if view === 'translate'}
        <TranslateView {ed} {fileOf} {scrolled} busy={!!job} onlangs={() => openLangs()} onocr={(scope, id) => readTexts(scope, id)} onsettings={() => onsettings('mt')} />
      {:else}
        <Canvas bind:this={canvas} {ed} file={fileOf(ed.current)} />
      {/if}
    </div>
    {#if job}
      <div class="job card appear" role="status">
        <div class="spinner" aria-hidden="true"></div>
        <div class="grow">
          <strong class="small">{job.title ?? `Buscando ${job.label.includes('bocadillos') ? 'bocadillos' : 'viñetas'}…`} {job.done} de {job.total}</strong>
          <div class="bar-track"><div class="bar-fill" style:width="{(job.done / job.total) * 100}%"></div></div>
        </div>
        <button class="btn small ghost" onclick={() => job?.ctrl.abort()}>Parar</button>
      </div>
    {/if}
    {#if ed.toast}
      <div class="toast appear" role="status" aria-live="polite">
        <span>{ed.toast.text}</span>
        {#if ed.toast.undo && ed.canUndo}<button onclick={() => { ed.undo(); }}>Deshacer</button>{/if}
      </div>
    {/if}
  </main>

  <aside class="side">
    <div class="tabs" role="tablist">
      <button role="tab" aria-selected={tab === 'panels'} onclick={() => showTab('panels')} title="Viñetas de la página (T)">Viñetas</button>
      <button role="tab" aria-selected={tab === 'texts'} onclick={() => showTab('texts')} title="Bocadillos y textos de la página (T)">Textos</button>
      <button role="tab" aria-selected={tab === 'contents'} onclick={() => showTab('contents')} title="Capítulos y demás entradas del índice">Índice</button>
      <button role="tab" aria-selected={tab === 'problems'} onclick={() => showTab('problems')}>
        Problemas {#if issues.length}<span class="badge" class:bad={nErrors}>{issues.length}</span>{/if}
      </button>
    </div>
    {#if tab === 'panels'}
      <PanelList {ed} file={fileOf(ed.current)} busy={!!job} ondetect={detectHere} ondetectall={detectEmpty} />
      <DepthPanel {ed} busy={!!job} oncompute={computeDepth} />
    {:else if tab === 'contents'}
      <ContentsList {ed} {fileOf} {scrolled} />
    {:else if tab === 'texts'}
      <TextList {ed} busy={!!job} onlangs={() => openLangs()} ondetect={detectTextsHere} ondetectall={detectTextsEmpty} onocr={readTexts} />
    {:else}
      <Problems {issues} doc={ed.doc} ongo={goTo} />
    {/if}
    <details class="ficha">
      <summary>Ficha</summary>
      <dl>
        <dt>Lectura</dt><dd>{ed.rtl ? 'Derecha a izquierda' : 'Izquierda a derecha'} · {scrolled ? 'tira vertical' : 'por páginas'}</dd>
        {#if md.categories?.length}<dt>Tipo</dt><dd>{md.categories.map(categoryLabel).join(', ')}</dd>{/if}
        {#if ed.doc.translations?.length}<dt>Idioma</dt><dd>{ed.doc.translations.map((t) => langName(t.lang)).join(', ')}</dd>{/if}
        {#if md.genres?.length}<dt>Géneros</dt><dd>{md.genres.map(genreLabel).join(', ')}</dd>{/if}
        <dt>Índice</dt><dd><button class="link" onclick={() => showTab('contents')}>{ed.doc.contents?.length ?? 0} entrada{ed.doc.contents?.length === 1 ? '' : 's'}</button></dd>
      </dl>
      <button class="btn small edit-ficha" onclick={() => (fichaOpen = true)}>Editar la ficha</button>
    </details>
  </aside>
</div>

{#if reading}
  <Reader doc={snapshot()} files={$state.snapshot(ed.files)} fileOf={(i) => fileOf(i)} depthOf={(i) => ed.depthOf(i)} start={reading}
    onclose={(page) => { reading = undefined; ed.goTo(page); }}
    onedit={(page, panel) => { reading = undefined; ed.goTo(page); ed.tool = 'select'; if (panel) ed.selected = panel; }} />
{/if}

{#if saveOpen}
  <SaveDialog {opened} doc={snapshot()} extras={ed.extras()} pack={ed.packEntries()} {issues} initial={session.kind} {saving} error={saveError}
    onsave={(k) => save(k)} onclose={() => (saveOpen = false)} onproblems={() => { saveOpen = false; showTab('problems'); }} />
{/if}

{#if recut}
  <RecutDialog doc={snapshot()} plan={recut} cbz={!!opened.cbzEntries} onapply={applyRecut} onclose={() => (recut = undefined)} />
{/if}

{#if fichaOpen}
  <FichaDialog {opened} doc={snapshot()} onclose={() => (fichaOpen = false)} onlangs={() => { fichaOpen = false; openLangs(); }}
    onsave={(md) => { ed.setMetadata(md); fichaOpen = false; ed.toast = { text: 'Ficha guardada', undo: true }; }} />
{/if}

{#if langsOpen}
  <LangsDialog {ed} preset={langsPreset} onclose={() => (langsOpen = false)} />
{/if}

{#if prep}
  <PrepareScreen tasks={prep.tasks} running={prep.running} steps={prep.steps} {job} installing={prep.installing}
    onstart={startPrepare} onskip={() => finishPrepare()} onstop={stopPrepare} />
{/if}

{#if ocrInstall}
  <OcrInstallDialog packs={ocrInstall.packs} lang={ocrInstall.lang} onclose={() => { const later = ocrInstall?.later; ocrInstall = undefined; later?.(); }}
    {...ocrInstall.depth ? { title: 'Calcular la profundidad', intro: 'Para calcular la profundidad hace falta instalar, una sola vez:', action: 'Instalar y calcular' } : {}}
    {...ocrInstall.det ? { title: 'Detectar el texto', intro: 'Para encontrar también cartelas oscuras, texto suelto sobre el dibujo y onomatopeyas, y no marcar caras como bocadillos, hace falta instalar una sola vez (con «Ahora no» se detectan solo los bocadillos claros):', action: 'Instalar y detectar' } : {}}
    ondone={() => { const then = ocrInstall?.then; ocrInstall = undefined; then?.(); }} />
{/if}

{#if help}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="modal-bg" onclick={() => (help = false)}>
    <div class="modal card appear" role="dialog" aria-modal="true" aria-label="Atajos de teclado" tabindex="-1" onclick={(e) => e.stopPropagation()}>
      <header><h3>Atajos de teclado</h3><button class="btn small ghost" onclick={() => (help = false)}>Cerrar</button></header>
      <dl class="keys">
        {#each SHORTCUTS as [k, d]}<dt><kbd>{k}</kbd></dt><dd>{d}</dd>{/each}
      </dl>
    </div>
  </div>
{/if}

<style>
  .editor { display: grid; grid-template-columns: 132px minmax(0, 1fr) 340px; grid-template-rows: auto 1fr; height: 100vh; }
  /* Al traducir, la lista de textos ocupa el sitio del panel lateral. */
  .editor.wide { grid-template-columns: 132px minmax(0, 1fr); }
  .editor.wide .side { display: none; }
  .bar { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; padding: 10px 16px; border-bottom: 1px solid var(--line); background: var(--surface); }
  .title { display: flex; gap: 6px; align-items: baseline; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .spacer { flex: 1; }
  .valid { padding: 4px 10px; border: 0; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer; color: #1d7a45; background: color-mix(in srgb, #2e9d5b 14%, transparent); }
  .valid.warn { color: #9a6408; background: color-mix(in srgb, #d08a12 16%, transparent); }
  .valid.bad { color: var(--accent); background: var(--accent-soft); }
  .state { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
  .state .dot { width: 8px; height: 8px; border-radius: 50%; background: #d08a12; }
  .tabs { display: flex; gap: 2px; padding: 2px; border-radius: 10px; background: var(--surface-2); }
  .tabs button { flex: 1 1 auto; display: inline-flex; justify-content: center; align-items: center; gap: 4px; padding: 7px 4px; border: 0; border-radius: 8px; background: none; color: var(--ink-2); font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
  .tabs button[aria-selected="true"] { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgb(0 0 0 / 0.12); }
  .badge { min-width: 20px; padding: 0 6px; border-radius: 999px; font-size: 11px; color: #fff; background: #d08a12; }
  .badge.bad { background: var(--accent); }
  .thumbs { overflow-y: auto; min-height: 0; padding: 12px; display: flex; flex-direction: column; gap: 10px; border-right: 1px solid var(--line); background: var(--surface); }
  .chapter { margin-top: 6px; padding: 0; border: 0; background: none; font: inherit; font-weight: 700; color: var(--accent); text-align: left; cursor: pointer; }
  .chapter:hover { text-decoration: underline; }
  .link { border: 0; background: none; padding: 0; color: inherit; font: inherit; text-decoration: underline; cursor: pointer; }
  .edit-ficha { margin-top: 10px; }
  .thumb { position: relative; display: block; flex: none; width: 100%; padding: 0; border: 2px solid transparent; border-radius: 6px; overflow: hidden; aspect-ratio: 2 / 3; background: var(--surface-2); cursor: pointer; }
  .thumb.spread { aspect-ratio: 4 / 3; }
  .thumb.on { border-color: var(--accent); }
  .thumb .n, .thumb .pc { position: absolute; bottom: 4px; padding: 0 6px; border-radius: 999px; background: rgb(0 0 0 / 0.6); color: #fff; font-size: 11px; font-weight: 700; }
  .thumb .n { right: 4px; }
  .thumb .pc { left: 4px; background: var(--accent); }
  .stage { position: relative; min-height: 0; min-width: 0; overflow: hidden; display: grid; grid-template-rows: auto 1fr; background: var(--surface-2); }
  .tools { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 8px 10px; padding: 12px 12px 0; min-width: 0; }
  .tools:has(.views):not(:has(.toolbar)) { padding-bottom: 0; }
  .tools.left { justify-content: flex-start; }
  .views { display: flex; gap: 2px; padding: 4px; border-radius: 12px; }
  .views button { padding: 8px 12px; border: 0; border-radius: 9px; background: none; color: var(--ink-2); font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; white-space: nowrap; }
  .views button[aria-selected="true"] { background: var(--ink); color: var(--bg); }
  .canvas { min-height: 0; position: relative; }
  .job { position: absolute; top: 74px; left: 50%; transform: translateX(-50%); z-index: 2; display: flex; align-items: center; gap: 12px; padding: 10px 12px 10px 16px; width: min(420px, 90%); }
  .grow { flex: 1; display: grid; gap: 6px; }
  .bar-track { height: 6px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .bar-fill { height: 100%; background: var(--accent); transition: width var(--t); }
  .spinner { width: 20px; height: 20px; border-radius: 50%; border: 3px solid var(--line); border-top-color: var(--accent); animation: spin 0.9s linear infinite; flex: none; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .toast { position: absolute; bottom: 56px; left: 50%; transform: translateX(-50%); z-index: 3; display: flex; align-items: center; gap: 14px; padding: 10px 12px 10px 18px; border-radius: 12px; background: var(--ink); color: var(--bg); font-size: 14px; box-shadow: var(--shadow-lg); white-space: nowrap; }
  .toast button { border: 0; background: none; color: inherit; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; padding: 4px 6px; }
  /* Sin scroll horizontal: el contenido se adapta al ancho del panel. */
  .side { padding: 16px; border-left: 1px solid var(--line); background: var(--surface); overflow-y: auto; overflow-x: hidden; scrollbar-gutter: stable; display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; align-content: start; }
  .side > :global(*) { min-width: 0; }
  .ficha summary { cursor: pointer; font-weight: 700; }
  .ficha dl { margin-top: 10px; }
  dl { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; font-size: 14px; }
  dt { color: var(--ink-2); font-weight: 600; }
  dd { margin: 0; }
  .modal-bg { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; background: rgb(0 0 0 / 0.35); }
  .modal { width: min(560px, 92vw); max-height: 86vh; overflow: auto; padding: 20px 22px; display: grid; gap: 14px; }
  .modal header { display: flex; justify-content: space-between; align-items: center; }
  .keys { grid-template-columns: max-content 1fr; gap: 8px 16px; }
  kbd { padding: 1px 7px; border: 1px solid var(--line); border-bottom-width: 2px; border-radius: 6px; font: 600 12px var(--font); background: var(--surface-2); white-space: nowrap; }
  @media (max-width: 900px) { .editor { grid-template-columns: 96px 1fr; } .side { display: none; } }
</style>

