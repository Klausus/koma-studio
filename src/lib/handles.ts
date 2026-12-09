// Acceso guardado a los archivos que se leen (File System Access API, en Chrome y Edge): permite
// reabrir un cómic de «Leídos hace poco» con un clic. El navegador vuelve a pedir permiso de lectura
// si hace falta; en los navegadores sin esta API no se guarda nada y se elige otra vez el archivo.
const DB = 'koma-reader', STORE = 'handles';

function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  try {
    return await new Promise<T>((res, rej) => {
      const r = fn(d.transaction(STORE, mode).objectStore(STORE));
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  } finally { d.close(); }
}

/** ¿Se puede guardar el acceso a un archivo en este navegador? */
export const canKeepHandles = () => typeof window !== 'undefined' && 'showOpenFilePicker' in window && 'indexedDB' in window;

export async function saveHandles(key: string, handles: FileSystemFileHandle[]) {
  if (!handles.length) return false;
  try { await tx('readwrite', (s) => s.put(handles, key)); return true; } catch { return false; }
}
export async function dropHandles(key: string) {
  try { await tx('readwrite', (s) => s.delete(key)); } catch { /* nada guardado */ }
}

type Permissioned = FileSystemFileHandle & {
  queryPermission?(o: { mode: 'read' }): Promise<PermissionState>;
  requestPermission?(o: { mode: 'read' }): Promise<PermissionState>;
};
/**
 * Los archivos guardados de un cómic, pidiendo permiso si hace falta (debe llamarse desde un clic).
 * `undefined` si no hay acceso guardado, se deniega o el archivo ya no está.
 */
export async function reopenHandles(key: string): Promise<{ files: File[]; handles: FileSystemFileHandle[] } | undefined> {
  let handles: Permissioned[] | undefined;
  try { handles = await tx<Permissioned[] | undefined>('readonly', (s) => s.get(key)); } catch { return undefined; }
  if (!handles?.length) return undefined;
  try {
    for (const h of handles) {
      let p = (await h.queryPermission?.({ mode: 'read' })) ?? 'granted';
      if (p !== 'granted') p = (await h.requestPermission?.({ mode: 'read' })) ?? 'denied';
      if (p !== 'granted') return undefined;
    }
    return { files: await Promise.all(handles.map((h) => h.getFile())), handles };
  } catch { return undefined; }
}

const ACCEPT = ['.cbz', '.zip', '.epub', '.kepub', '.pdf', '.acbf', '.divina', '.mokuro', '.json', '.pack', '.cbr', '.rar'];
/** El selector de archivos que da acceso guardable; `undefined` si se cancela. */
export async function pickWithHandles(): Promise<{ files: File[]; handles: FileSystemFileHandle[] } | undefined> {
  const pick = (window as unknown as { showOpenFilePicker: (o: unknown) => Promise<FileSystemFileHandle[]> }).showOpenFilePicker;
  try {
    const handles = await pick({ multiple: true, id: 'koma-reader', types: [{ description: 'Cómics', accept: { 'application/octet-stream': ACCEPT } }] });
    return { files: await Promise.all(handles.map((h) => h.getFile())), handles };
  } catch { return undefined; }
}
