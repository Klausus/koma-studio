// Cómo se usa la aplicación: como lector (abrir y leer cómics, viñeta a viñeta o por páginas, con su
// traducción y el paralaje) o como editor (prepararlos). Se pregunta al cargar, salvo que se haya pedido
// recordar la elección; se cambia en cualquier momento desde la portada.
export type AppMode = 'reader' | 'editor';

const KEY = 'koma.mode';
function load(): AppMode | undefined {
  try { const v = localStorage.getItem(KEY); return v === 'reader' || v === 'editor' ? v : undefined; } catch { return undefined; }
}

export const appMode = $state<{ mode?: AppMode; remembered: boolean }>({ mode: load(), remembered: !!load() });

/** Elige el modo; con `remember`, la próxima vez no se pregunta. */
export function chooseMode(m: AppMode, remember: boolean) {
  appMode.mode = m;
  appMode.remembered = remember;
  try { if (remember) localStorage.setItem(KEY, m); else localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
}

/** Cambia de modo desde la portada (si se recordaba la elección, se recuerda la nueva). */
export function switchMode(m: AppMode) { chooseMode(m, appMode.remembered); }

// --- Lecturas recientes: por dónde ibas en cada cómic ---------------------------------------------
export interface Recent {
  key: string; name: string; page: number; pages: number; at: number;
  /** Si es una carpeta (se vuelve a elegir con el selector de carpetas). */
  folder?: boolean;
  /** Si se guardó el acceso al archivo y se reabre con un clic (Chrome y Edge). */
  handle?: boolean;
}
const RECENT = 'koma.reader.recent';
const MAX_RECENT = 12;
export const recentList = $state<{ list: Recent[] }>({ list: read() });
function read(): Recent[] { try { return JSON.parse(localStorage.getItem(RECENT) ?? '[]'); } catch { return []; } }
function write(list: Recent[]) {
  recentList.list = list;
  try { localStorage.setItem(RECENT, JSON.stringify(list)); } catch { /* sin almacenamiento */ }
}
export function recents(): Recent[] { return recentList.list; }
/** Guarda por dónde se va (los 12 últimos); conserva lo que ya se sabía del cómic. */
export function remember(r: Omit<Recent, 'at'> & Partial<Pick<Recent, 'at'>>) {
  const old = read();
  const prev = old.find((x) => x.key === r.key);
  const list = [{ ...prev, ...r, at: Date.now() }, ...old.filter((x) => x.key !== r.key)];
  write(list.slice(0, MAX_RECENT));
  for (const gone of list.slice(MAX_RECENT)) forgetData(gone.key);
}
/** Lo quita de la lista, con su acceso guardado y sus traducciones automáticas. */
export function forget(key: string) {
  write(read().filter((x) => x.key !== key));
  forgetData(key);
}
function forgetData(key: string) {
  import('./handles.ts').then((h) => h.dropHandles(key)).catch(() => {});
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(`${MT_CACHE}${key}|`)) localStorage.removeItem(k); } catch { /* sin almacenamiento */ }
}
export const lastPage = (key: string) => read().find((x) => x.key === key)?.page;

// --- Traducciones automáticas al leer: se guardan para no pedirlas otra vez -------------------------
const MT_CACHE = 'koma.reader.mt.';
export type MtCache = Record<string, { src: string; text: string }>;
export function loadMtCache(key: string, variant: string): MtCache {
  try { return JSON.parse(localStorage.getItem(`${MT_CACHE}${key}|${variant}`) ?? '{}'); } catch { return {}; }
}
export function saveMtCache(key: string, variant: string, cache: MtCache) {
  try { localStorage.setItem(`${MT_CACHE}${key}|${variant}`, JSON.stringify(cache)); } catch { /* sin espacio: se piden otra vez */ }
}
