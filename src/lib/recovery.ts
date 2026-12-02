// Copia local del trabajo en el navegador (IndexedDB): si se cierra la pestaña sin guardar, al volver
// a abrir el mismo cómic se ofrece recuperar lo hecho. Nada sale del equipo.
import type { Manifest } from 'koma-js';
import type { Opened } from './open.ts';

export interface Recovery { key: string; name: string; savedAt: number; manifest: Manifest; extra?: { name: string; data: unknown }[] }

const DB = 'koma-studio', STORE = 'recovery';

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'key' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(d.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    d.close();
  }
}

/** Identifica el cómic: mismo archivo y mismas páginas. */
export function recoveryKey(o: Opened): string {
  const pages = o.manifest.pages;
  return [o.fileName, o.origin, pages.length, pages[0]?.image ?? '', pages.at(-1)?.image ?? ''].join('|');
}

// Si el navegador no deja usar IndexedDB (modo privado estricto...), simplemente no hay copia local.
export const loadRecovery = (key: string) => tx<Recovery | undefined>('readonly', (s) => s.get(key)).catch(() => undefined);
export const saveRecovery = (r: Recovery) => tx('readwrite', (s) => s.put(r)).then(() => true, () => false);
export const dropRecovery = (key: string) =>
  tx('readwrite', (s) => s.delete(key)).then(() => tx('readwrite', (s) => s.delete(`${key}#pack`)))
    .then(() => tx('readwrite', (s) => s.delete(`${key}#images`))).catch(() => undefined);

/** Los recursos de koma.pack (mapas de profundidad), aparte: pesan más y cambian poco. */
export const savePackRecovery = (key: string, pack: Record<string, Uint8Array>) =>
  tx('readwrite', (s) => s.put({ key: `${key}#pack`, pack })).then(() => true, () => false);
export const loadPackRecovery = (key: string) =>
  tx<{ pack: Record<string, Uint8Array> } | undefined>('readonly', (s) => s.get(`${key}#pack`)).then((r) => r?.pack, () => undefined);

/** Las imágenes de una tira cortada de nuevo: los tramos nuevos (bytes) y los renombrados (nombre original). */
export interface ImagesRecovery { images: Record<string, Uint8Array>; renamed: Record<string, string> }
export const saveImagesRecovery = (key: string, data: ImagesRecovery) =>
  tx('readwrite', (s) => s.put({ key: `${key}#images`, ...data })).then(() => true, () => false);
export const loadImagesRecovery = (key: string) =>
  tx<ImagesRecovery | undefined>('readonly', (s) => s.get(`${key}#images`)).then((r) => r, () => undefined);
