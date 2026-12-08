// Asistente de complementos: lo que se puede instalar para trabajar sin conexión en este equipo (motor
// del OCR, alfabetos, detección de texto, diccionarios y profundidad), lo que ya está, lo que se
// recomienda (por el idioma del navegador y la GPU) y lo que necesita cada cosa. Lo usan el aviso al
// cargar la aplicación y el bloque de la pantalla de inicio.
//
// Por apartados: uno está listo en cuanto tiene lo mínimo para funcionar (el OCR, su motor y un alfabeto
// cualquiera; los diccionarios, la lista de palabras y el de un país cualquiera; la profundidad, un modelo
// con su motor). Solo los apartados sin terminar hacen saltar el aviso; lo demás es opcional.
import { isSpanish } from 'koma-js';
import { ocr, refreshOcr } from './ocr/install.svelte.ts';
import { DEPTH, DEPTH_MODELS, MODELS, RUNTIME, RUNTIME_GPU, TEXT_DET, modelFor, packSize, type OcrPack } from './ocr/packs.ts';
import { countryDict, DICT_COUNTRIES, DICT_FREQ } from './ocr/dictionaries.ts';
import { chosen, detect, packsFor } from './depth/device.svelte.ts';

export interface SetupItem {
  pack: OcrPack;
  group: string;
  recommended: boolean;
  /** Lo que hace falta para que funcione (se instala con él). */
  needs: OcrPack[];
  /** Para qué es, si no lo dice ya el paquete. */
  note?: string;
}

export interface SetupGroup {
  name: string;
  /** Si hace falta en este equipo (los diccionarios, solo con el navegador en español). */
  required: boolean;
  /** Tiene lo mínimo para funcionar. */
  done: () => boolean;
}

const has = (p: OcrPack) => !!ocr.installed[p.id];
const OCR_G = 'Reconocimiento de texto (OCR)', DET_G = 'Detección de texto', DICT_G = 'Revisión con diccionario (español)', DEPTH_G = 'Profundidad (paralaje)';

const NEVER = 'koma.setup.never';
export const setup = $state({
  items: [] as SetupItem[],
  groups: [] as SetupGroup[],
  ready: false,
  never: (() => { try { return localStorage.getItem(NEVER) === '1'; } catch { return false; } })(),
});

export function neverAsk() {
  setup.never = true;
  try { localStorage.setItem(NEVER, '1'); } catch { /* sin almacenamiento */ }
}

/** Mira qué está instalado y prepara la lista (una vez al cargar, y después de instalar). */
export async function loadSetup() {
  await refreshOcr();
  const lang = navigator.language;
  const own = modelFor(lang) ?? MODELS[0];
  const spanish = isSpanish(lang);
  const items: SetupItem[] = [];
    items.push({ pack: RUNTIME, group: OCR_G, recommended: true, needs: [] });
  for (const m of MODELS) items.push({ pack: m, group: OCR_G, recommended: m === own, needs: [RUNTIME] });
  // La detección de texto en la GPU usa el motor de la GPU (el mismo que la profundidad).
  const info = await detect().catch(() => undefined);
  const gpu = !!info?.gpu;
  items.push({ pack: TEXT_DET, group: DET_G, recommended: true, needs: [RUNTIME] });
  const country = countryDict(spanish ? lang : 'es');
  items.push({ pack: DICT_FREQ, group: DICT_G, recommended: spanish, needs: [] });
  items.push({ pack: country, group: DICT_G, recommended: spanish, needs: [], note: 'El del país del navegador; los de otros países, en Ajustes.' });
  // Profundidad: lo que usa este equipo (en la GPU, su motor y el modelo de su precisión; si no, el de la CPU).
  if (gpu) items.push({ pack: RUNTIME_GPU, group: DEPTH_G, recommended: true, needs: [], note: 'También acelera la detección de texto.' });
  const [runtime, model] = info ? packsFor(chosen(info)) : [RUNTIME, packsFor('cpu')[1]];
  items.push({ pack: model, group: DEPTH_G, recommended: true, needs: [runtime] });
  setup.items = items;
  setup.groups = [
    { name: OCR_G, required: true, done: () => has(RUNTIME) && MODELS.some(has) },
    { name: DET_G, required: true, done: () => has(RUNTIME) && has(TEXT_DET) },
    { name: DICT_G, required: spanish, done: () => has(DICT_FREQ) && DICT_COUNTRIES.some(has) },
    { name: DEPTH_G, required: true, done: () => DEPTH_MODELS.some((d) => has(d) && has(d.id === DEPTH.id ? RUNTIME : RUNTIME_GPU)) },
  ];
  setup.ready = true;
}

const groupDone = (name: string) => !!setup.groups.find((g) => g.name === name)?.done();
/** Apartados que hacen falta y aún no tienen lo mínimo: los que hacen saltar el aviso. */
export const pendingGroups = () => setup.groups.filter((g) => g.required && !g.done());
/** Recomendado ahora: lo recomendado de los apartados sin terminar (los terminados ya no lo necesitan). */
export const recommendedNow = (i: SetupItem) => i.recommended && !has(i.pack) && !groupDone(i.group);
export const isGroupDone = groupDone;
/** Lo recomendado que falta (lo que propone instalar el aviso). */
export const pending = () => setup.items.filter(recommendedNow);
export const pendingSize = () => toInstall(new Set(pending().map((i) => i.pack.id))).reduce((n, p) => n + packSize(p), 0);

/** Lo que hay que descargar para esos elegidos: ellos y lo que necesitan, sin repetir ni lo ya instalado. */
export function toInstall(ids: Set<string>): OcrPack[] {
  const out: OcrPack[] = [];
  // Por id: los de `setup.items` son copias reactivas, no los mismos objetos que los catálogos.
  const add = (p: OcrPack) => { if (!ocr.installed[p.id] && !out.some((o) => o.id === p.id)) out.push(p); };
  for (const i of setup.items) if (ids.has(i.pack.id)) { i.needs.forEach(add); add(i.pack); }
  // Los motores primero.
  const engine = (p: OcrPack) => Number(p.id === RUNTIME.id || p.id === RUNTIME_GPU.id);
  return out.sort((a, b) => engine(b) - engine(a));
}
