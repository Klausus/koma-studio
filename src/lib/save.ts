// Guardar: el cómic completo (CBZ con koma.json, ComicInfo.xml coherente y las imágenes sin
// recomprimir) o solo el manifiesto externo (<nombre>.koma.json) para poner junto al CBZ original.
// Donde el navegador lo permite (Chrome, Edge) se escribe directamente en el disco, en streaming; en
// los demás, se descarga.
import { blobSource, writeCbz, ZipReader, type InputFile, type Manifest } from 'koma-js';
import type { Opened } from './open.ts';

export type SaveKind = 'cbz' | 'sidecar';
/** Dónde se guarda: un fichero del disco o una descarga. */
export type Target = { kind: 'file'; handle: FileSystemFileHandle; name: string } | { kind: 'download'; name: string };

const stem = (n: string) => n.replace(/\.(cbz|zip|epub|kepub\.epub|divina|pdf|acbf)$/i, '');

export function suggestedName(o: Opened, kind: SaveKind): string {
  const base = o.cbzEntries ? stem(o.fileName) : o.name;
  return kind === 'cbz' ? `${base}.cbz` : `${base}.koma.json`;
}

/**
 * ¿Se puede guardar solo el manifiesto externo? Solo si se abrió un CBZ y todo lo que el manifiesto
 * nombra está dentro de ese CBZ tal cual. Devuelve el motivo si no.
 */
export function sidecarProblem(o: Opened, doc: Manifest): string | undefined {
  if (!o.cbzEntries) return 'Solo se puede usar con un CBZ: las imágenes de este cómic no están en ningún CBZ.';
  const names = new Set(o.cbzEntries);
  const missing = doc.pages.filter((p) => !names.has(p.image)).length;
  if (missing) return `${missing} página${missing === 1 ? '' : 's'} no están en el CBZ original con ese nombre.`;
  if ((doc.translations ?? []).some((t) => t.href && !names.has(t.href))) return 'Hay traducciones que no están dentro del CBZ original.';
  return undefined;
}

export const canWriteFiles = () => typeof (window as any).showSaveFilePicker === 'function';

/** Pregunta dónde guardar. `undefined` si se cancela. */
export async function pickTarget(name: string, kind: SaveKind): Promise<Target | undefined> {
  if (!canWriteFiles()) return { kind: 'download', name };
  const types = kind === 'cbz'
    ? [{ description: 'Cómic (CBZ)', accept: { 'application/vnd.comicbook+zip': ['.cbz'] } }]
    : [{ description: 'Manifiesto Koma', accept: { 'application/json': ['.json'] } }];
  try {
    const handle: FileSystemFileHandle = await (window as any).showSaveFilePicker({ suggestedName: name, types, id: 'koma-save' });
    return { kind: 'file', handle, name: handle.name };
  } catch (e) {
    if ((e as Error).name === 'AbortError') return undefined;
    throw e;
  }
}

function download(name: string, parts: BlobPart[], type: string) {
  const url = URL.createObjectURL(new Blob(parts, { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Escribe por trozos en el fichero o, si es una descarga, los junta y la lanza al final. */
async function write(target: Target, type: string, produce: (sink: (c: Uint8Array) => Promise<void> | void) => Promise<void>) {
  if (target.kind === 'download') {
    const parts: BlobPart[] = [];
    await produce((c) => { parts.push(c as BlobPart); });
    download(target.name, parts, type);
    return;
  }
  // createWritable escribe en un fichero temporal y solo sustituye el destino al cerrar: si algo falla,
  // el fichero que hubiera queda intacto (también si es el mismo cómic que se está leyendo).
  const w = await target.handle.createWritable();
  try {
    await produce((c) => w.write(c as BlobPart));
    await w.close();
  } catch (e) {
    await w.abort().catch(() => {});
    throw e;
  }
}

export async function saveCbz(doc: Manifest, extras: { name: string; data: unknown }[], o: Opened, target: Target, onProgress?: (done: number, total: number) => void) {
  // Los ficheros de traducción que había y ya no están (se quitó la traducción) no se copian.
  const old = new Set(o.extra.map((e) => e.name));
  const source = o.files.filter((f) => !old.has(f.name));
  let done = 0;
  const total = source.length;
  const files: InputFile[] = source.map((f) => ({ ...f, read: async () => { const b = await f.read(); onProgress?.(++done, total); return b; } }));
  await write(target, 'application/vnd.comicbook+zip', (sink) => writeCbz(doc, files, sink, extras));
  o.extra = extras;
  if (target.kind === 'file') await repoint(o, target.handle);
}

export async function saveSidecar(doc: Manifest, target: Target) {
  const bytes = new TextEncoder().encode(JSON.stringify(doc, null, 2) + '\n');
  await write(target, 'application/json', async (sink) => { await sink(bytes); });
}

/**
 * Tras escribir un CBZ en el disco, las imágenes pasan a leerse de él. Si se ha guardado encima del
 * cómic abierto, el fichero original ya no existe tal cual y el navegador dejaría de poder leerlo.
 */
async function repoint(o: Opened, handle: FileSystemFileHandle) {
  try {
    const zip = await ZipReader.open(blobSource(await handle.getFile()));
    const names = new Set(zip.names());
    if (!o.files.every((f) => names.has(f.name))) return;
    for (const f of o.files) {
      f.read = () => zip.read(f.name);
      f.readHead = (n: number) => zip.readHead(f.name, n);
    }
    o.cbzEntries = zip.names();
  } catch {
    // Si no se puede releer, se sigue leyendo del original (que sigue existiendo si era otro fichero).
  }
}
