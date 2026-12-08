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
export interface Recent { key: string; name: string; page: number; pages: number; at: number }
const RECENT = 'koma.reader.recent';
export function recents(): Recent[] { try { return JSON.parse(localStorage.getItem(RECENT) ?? '[]'); } catch { return []; } }
/** Guarda por dónde se va (los 12 últimos). */
export function remember(r: Omit<Recent, 'at'>) {
  const list = [{ ...r, at: Date.now() }, ...recents().filter((x) => x.key !== r.key)].slice(0, 12);
  try { localStorage.setItem(RECENT, JSON.stringify(list)); } catch { /* sin almacenamiento */ }
}
export const lastPage = (key: string) => recents().find((x) => x.key === key)?.page;
