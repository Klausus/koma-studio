// Guardar: el cómic completo (CBZ con koma.json, ComicInfo.xml coherente, las imágenes sin
// recomprimir y koma.pack con los mapas de profundidad) o solo los datos junto al CBZ original
// (spec §2.3): el manifiesto externo <nombre>.koma.json, paquetes de traducción externos
// <nombre>.koma.<id>.json para las traducciones que no están dentro del CBZ tal cual, y los recursos
// de las extensiones en <nombre>.koma.pack (§2.5). Donde el navegador lo permite (Chrome, Edge) se escribe
// directamente en el disco, en streaming; en los demás, se descarga.
import { blobSource, buildPack, writeCbz, ZipReader, type InputFile, type Manifest, type PackEntry, type TranslationFile } from 'koma-js';
import type { Opened } from './open.ts';

export type SaveKind = 'cbz' | 'sidecar';
/** Dónde se guarda: un fichero del disco, una carpeta (los datos junto al CBZ) o una descarga. */
export type Target =
  | { kind: 'file'; handle: FileSystemFileHandle; name: string }
  | { kind: 'dir'; handle: FileSystemDirectoryHandle; name: string }
  | { kind: 'download'; name: string };

const stem = (n: string) => n.replace(/\.(cbz|zip|epub|kepub\.epub|divina|pdf|acbf)$/i, '');

export const baseName = (o: Opened) => (o.cbzEntries ? stem(o.fileName) : o.name);
export function suggestedName(o: Opened, kind: SaveKind): string {
  return kind === 'cbz' ? `${baseName(o)}.cbz` : `${baseName(o)}.koma.json`;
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
  return undefined;
}

/** Lo que se escribe junto al CBZ: el manifiesto externo, los paquetes de traducción y el pack. */
export interface SidecarSet { base: string; files: { name: string; data: unknown; kind: 'manifest' | 'translation' | 'pack' }[] }

/**
 * Reparte las traducciones (spec §2.3). Las que están dentro del CBZ y no han cambiado se siguen
 * leyendo de él. Las cambiadas van además como paquete externo, que sustituye a la interna. Las nuevas
 * van solo como paquete: el manifiesto externo no puede apuntar a un fichero que no está en el CBZ (S5).
 */
export function sidecarSet(doc: Manifest, extras: { name: string; data: unknown }[], o: Opened, pack: PackEntry[] = []): SidecarSet {
  const base = baseName(o);
  const inCbz = new Set(o.cbzEntries ?? []);
  const byName = new Map(extras.map((e) => [e.name, e.data as TranslationFile]));
  const original = o.cbzTranslations ?? {};
  const manifest: Manifest = structuredClone(doc);
  const packages: SidecarSet['files'] = [];
  const used = new Set<string>();
  const pkgName = (id: string) => {
    const safe = id.replace(/[^\p{L}\p{N}._-]+/gu, '-');
    let name = `${base}.koma.${safe}.json`, n = 2;
    while (used.has(name)) name = `${base}.koma.${safe}-${n++}.json`;
    used.add(name);
    return name;
  };
  manifest.translations = (doc.translations ?? []).flatMap((ref) => {
    const file = ref.href ? byName.get(ref.href) : undefined;
    const internal = !!ref.href && inCbz.has(ref.href);
    if (!file) {
      if (!ref.href || internal) return [ref];
      // Apunta a un fichero que no hay (no debería pasar): la de la imagen se queda sin él.
      if (ref.lettering === 'image') { const { href: _, ...r } = ref; return [r]; }
      return [];
    }
    if (internal) {
      if (JSON.stringify(original[ref.href!]) !== JSON.stringify(file)) packages.push({ name: pkgName(ref.id), data: file, kind: 'translation' });
      return [ref];
    }
    packages.push({ name: pkgName(ref.id), data: file, kind: 'translation' });
    // La de la imagen puede quedarse sin fichero en el manifiesto; las de texto lo necesitan, así que
    // solo quedan como paquete (los lectores lo encuentran por su nombre).
    if (ref.lettering === 'image') { const { href: _, ...r } = ref; return [r]; }
    return [];
  });
  if (!manifest.translations.length) delete manifest.translations;
  // Los recursos de las extensiones (mapas de profundidad) van en <nombre>.koma.pack: el lector los
  // busca ahí antes que en el koma.pack del CBZ (spec §2.5).
  const extensions: SidecarSet['files'] = pack.length ? [{ name: `${base}.koma.pack`, data: pack, kind: 'pack' }] : [];
  return { base, files: [{ name: `${base}.koma.json`, data: manifest, kind: 'manifest' }, ...packages, ...extensions] };
}

export const canPickFolder = () => typeof (window as any).showDirectoryPicker === 'function';

/** Pregunta la carpeta del CBZ. `undefined` si se cancela. */
export async function pickFolder(): Promise<FileSystemDirectoryHandle | undefined> {
  try {
    return await (window as any).showDirectoryPicker({ id: 'koma-sidecar', mode: 'readwrite' });
  } catch (e) {
    if ((e as Error).name === 'AbortError') return undefined;
    throw e;
  }
}

export async function hasFile(dir: FileSystemDirectoryHandle, name: string) {
  try { await dir.getFileHandle(name); return true; } catch { return false; }
}

/** Escribe el manifiesto y los paquetes en la carpeta (o los descarga uno a uno). */
export async function saveSidecarSet(set: SidecarSet, target: Target) {
  const json = (v: unknown) => new TextEncoder().encode(JSON.stringify(v, null, 2) + '\n');
  for (const f of set.files) {
    const bytes = f.kind === 'pack' ? await buildPack(f.data as PackEntry[]) : json(f.data);
    const type = f.kind === 'pack' ? 'application/zip' : 'application/json';
    if (target.kind === 'dir') {
      const h = await target.handle.getFileHandle(f.name, { create: true });
      await write({ kind: 'file', handle: h, name: f.name }, type, async (sink) => { await sink(bytes); });
    } else {
      download(f.name, [bytes as BlobPart], type);
      // Varias descargas seguidas: un respiro entre una y otra para que el navegador no las junte.
      await new Promise((r) => setTimeout(r, 250));
    }
  }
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
  if (target.kind !== 'file') throw new Error('Destino no válido');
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

export async function saveCbz(doc: Manifest, extras: { name: string; data: unknown }[], o: Opened, target: Target, onProgress?: (done: number, total: number) => void, pack: PackEntry[] = []) {
  // Los ficheros de traducción que había y ya no están (se quitó la traducción) no se copian.
  const old = new Set(o.extra.map((e) => e.name));
  const source = o.files.filter((f) => !old.has(f.name));
  let done = 0;
  const total = source.length;
  const files: InputFile[] = source.map((f) => ({ ...f, read: async () => { const b = await f.read(); onProgress?.(++done, total); return b; } }));
  // koma.pack se escribe entero de nuevo (o se quita si no hay nada): el del original ya está en `pack`.
  await write(target, 'application/vnd.comicbook+zip', (sink) => writeCbz(doc, files, sink, extras, { pack }));
  o.extra = extras;
  if (target.kind === 'file') await repoint(o, target.handle);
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
    o.fileName = handle.name;
    o.cbzTranslations = Object.fromEntries(o.extra.map((e) => [e.name, e.data]));
  } catch {
    // Si no se puede releer, se sigue leyendo del original (que sigue existiendo si era otro fichero).
  }
}
