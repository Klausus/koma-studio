// Abrir cualquier entrada en el navegador: un CBZ (Koma o normal), una carpeta de imágenes, un EPUB,
// un PDF, un ACBF, Divina, o un volumen de Mokuro o PanelReader con su JSON. Todo en local: los
// ficheros se leen bajo demanda con la API de ficheros del navegador, nunca se suben a ningún sitio.
import {
  blobSource, findDivinaManifest, importAcbf, importDivina, importEpub, importImages, importMokuro, importPanelReader, importPdf,
  bytesSource, isEpub, isMokuro, isPanelReaderJson, parseComicInfo, ZipReader,
  type ComicInfo, type ImportResult, type InputFile, type Manifest, type TranslationFile,
} from 'koma-js';

/** De dónde salen los datos (para las etiquetas "Detectado en…" del asistente). */
export type Origin = 'koma' | 'comicinfo' | 'epub' | 'pdf' | 'acbf' | 'divina' | 'mokuro' | 'panelreader' | 'images';

export interface Opened {
  /** Nombre para mostrar (archivo o carpeta). */
  name: string;
  /** Nombre del archivo o carpeta original, para sugerir datos. */
  fileName: string;
  origin: Origin;
  /** El archivo ya era Koma: el asistente parte de sus datos. */
  isKoma: boolean;
  manifest: Manifest;
  files: InputFile[];
  translations: TranslationFile[];
  /** Ficheros JSON que acompañan al manifiesto (traducciones), con su nombre dentro del CBZ. */
  extra: { name: string; data: unknown }[];
  /** Si se abrió un CBZ: sus entradas (para saber si vale un manifiesto externo junto a él). */
  cbzEntries?: string[];
  /** Ficheros de traducción tal como están dentro del CBZ (para saber cuáles han cambiado). */
  cbzTranslations?: Record<string, unknown>;
  warnings: string[];
  comicInfo?: ComicInfo;
  /**
   * Recursos de `koma.pack` (spec §2.5), los del externo `<nombre>.koma.pack` por encima de los del
   * interno: mapas de profundidad y lo que haya de otras extensiones. El editor los modifica aquí mismo.
   */
  pack: Record<string, Uint8Array>;
}

export class OpenError extends Error {}

/** Un File del navegador como fichero de entrada de koma-js (lectura bajo demanda). */
const fromFile = (name: string, file: Blob): InputFile => ({
  name,
  read: async () => new Uint8Array(await file.arrayBuffer()),
  readHead: async (n: number) => new Uint8Array(await file.slice(0, n).arrayBuffer()),
});

const json = async (f: InputFile) => JSON.parse(new TextDecoder().decode(await f.read()));
const stem = (n: string) => n.replace(/\.[^./]+$/, '');

/** Entradas de un ZIP (CBZ, EPUB, .divina) como ficheros de entrada. */
async function zipFiles(file: File): Promise<InputFile[]> {
  const zip = await ZipReader.open(blobSource(file));
  return zip.names().map((name) => ({ name, read: () => zip.read(name), readHead: (n: number) => zip.readHead(name, n) }));
}

/** Imágenes y demás ficheros → el importador que corresponde. */
async function importFiles(files: InputFile[], extras: InputFile[], fileName: string): Promise<{ result: ImportResult; origin: Origin }> {
  // Ya es Koma: manifiesto y traducciones tal cual.
  const komaJson = files.find((f) => f.name === 'koma.json');
  if (komaJson) {
    const manifest = await json(komaJson) as Manifest;
    const tFiles = (manifest.translations ?? []).map((t) => t.href).filter(Boolean) as string[];
    const translations: TranslationFile[] = [];
    for (const href of tFiles) {
      const f = files.find((x) => x.name === href);
      if (f) translations.push(await json(f));
    }
    const rest = files.filter((f) => f !== komaJson && !tFiles.includes(f.name));
    return { result: { manifest, files: rest, warnings: [], extra: translations.map((t, i) => ({ name: tFiles[i], data: t })) }, origin: 'koma' };
  }
  if (files.some((f) => /\.acbf$/i.test(f.name))) return { result: await importAcbf(files), origin: 'acbf' };
  if (isEpub(files)) return { result: await importEpub(files), origin: 'epub' };
  if (await findDivinaManifest(files)) return { result: await importDivina(files), origin: 'divina' };
  // Mokuro o PanelReader: su JSON viene al lado del volumen (en el mismo arrastre o selección).
  for (const x of extras) {
    let data: unknown;
    try { data = await json(x); } catch { continue; }
    if (/\.mokuro$/i.test(x.name) && isMokuro(data)) return { result: await importMokuro(files, data), origin: 'mokuro' };
    if (/\.json$/i.test(x.name) && isPanelReaderJson(data) && stem(x.name) === stem(fileName)) {
      return { result: await importPanelReader(files, data, { loadJson: async (n) => { const f = extras.find((e) => e.name === n); if (!f) throw new Error(n); return json(f); } }), origin: 'panelreader' };
    }
  }
  const result = await importImages(files);
  return { result, origin: files.some((f) => f.name.toLowerCase() === 'comicinfo.xml') ? 'comicinfo' : 'images' };
}

/** Lee todos los recursos de un `koma.pack` (son pocos y pequeños: mapas de unos 50 KB). */
async function readPack(f: InputFile, pack: Record<string, Uint8Array>, warnings: string[]) {
  try {
    const zip = await ZipReader.open(bytesSource(await f.read()));
    for (const n of zip.names()) if (!n.endsWith('/')) pack[n] = await zip.read(n);
  } catch (e) {
    warnings.push(`«${f.name}» no se puede leer (${(e as Error).message}): se ignora.`);
  }
}

async function finish(name: string, fileName: string, files: InputFile[], result: ImportResult, origin: Origin, cbzEntries?: string[], cbzTranslations?: Record<string, unknown>, sidecarPack?: InputFile): Promise<Opened> {
  const pack: Record<string, Uint8Array> = {};
  const inner = origin === 'koma' ? files.find((f) => f.name === 'koma.pack') : undefined;
  if (inner) await readPack(inner, pack, result.warnings);
  if (sidecarPack) {
    await readPack(sidecarPack, pack, result.warnings);
    result.warnings.push(`Recursos externos: ${sidecarPack.name}.`);
  }
  const ciFile = files.find((f) => f.name.toLowerCase() === 'comicinfo.xml');
  const comicInfo = ciFile ? parseComicInfo(new TextDecoder().decode(await ciFile.read())) : undefined;
  const translations = (result.extra ?? []).map((e) => e.data as TranslationFile).filter((d) => d && typeof d === 'object' && 'texts' in d);
  return { name, fileName, origin, isKoma: origin === 'koma', manifest: result.manifest, files: result.files, translations, extra: result.extra ?? [], cbzEntries,
    // De un CBZ Koma, sus traducciones son las de dentro (salvo que se diga otra cosa).
    cbzTranslations: cbzTranslations ?? (cbzEntries && origin === 'koma' ? Object.fromEntries((result.extra ?? []).map((e) => [e.name, e.data])) : undefined),
    warnings: result.warnings, comicInfo, pack };
}

/** Abre un archivo suelto (y, opcionalmente, sus compañeros: el .mokuro o el JSON de PanelReader). */
export async function openFile(file: File, companions: File[] = []): Promise<Opened> {
  const name = file.name;
  const lower = name.toLowerCase();
  if (/\.(cbr|rar|cb7|7z)$/.test(lower)) {
    throw new OpenError('Los archivos CBR, RAR y 7z no se pueden abrir en el navegador. Conviértelos antes a CBZ con «koma import archivo.cbr» (o con cualquier programa que descomprima RAR).');
  }
  if (lower.endsWith('.pdf')) {
    const result = await importPdf(blobSource(file));
    return finish(stem(name), name, result.files, result, 'pdf');
  }
  if (lower.endsWith('.acbf')) {
    const files = [fromFile(name, file), ...companions.map((c) => fromFile(c.webkitRelativePath || c.name, c))];
    return finish(stem(name), name, files, await importAcbf(files), 'acbf');
  }
  if (/\.(cbz|zip|epub|kepub|divina)$/.test(lower)) {
    const files = await zipFiles(file);
    const extras = companions.map((c) => fromFile(c.name, c));
    // Datos externos junto al CBZ (spec §2.3): el manifiesto <nombre>.koma.json tiene prioridad.
    let sidePack: InputFile | undefined;
    if (/\.(cbz|zip)$/.test(lower)) {
      const s = stem(name);
      sidePack = extras.find((e) => e.name === `${s}.koma.pack`) ?? (extras.filter((e) => /\.koma\.pack$/i.test(e.name)).length === 1 ? extras.find((e) => /\.koma\.pack$/i.test(e.name)) : undefined);
      const side = extras.find((e) => e.name === `${s}.koma.json`) ?? (extras.filter((e) => /\.koma\.json$/i.test(e.name)).length === 1 ? extras.find((e) => /\.koma\.json$/i.test(e.name)) : undefined);
      if (side) return openSidecar(name, files, side, extras.filter((e) => e !== side && /\.koma\.[^/]+\.json$/i.test(e.name)), sidePack);
    }
    const { result, origin } = await importFiles(files, extras, name);
    const cbz = /\.(cbz|zip)$/.test(lower) ? files.map((f) => f.name) : undefined;
    return finish(stem(name.replace(/\.kepub\.epub$/i, '.epub')), name, files, result, origin, cbz, undefined, origin === 'koma' ? sidePack : undefined);
  }
  throw new OpenError(`No sé abrir «${name}». Prueba con un CBZ, un EPUB, un PDF o una carpeta de imágenes.`);
}

/**
 * Un CBZ con su manifiesto externo y, opcionalmente, paquetes de traducción externos. Las
 * traducciones internas se leen del CBZ; un paquete externo con el mismo id la sustituye, y uno con un
 * id nuevo se añade como una traducción más (al guardar el CBZ completo, quedará dentro).
 */
async function openSidecar(name: string, files: InputFile[], side: InputFile, packages: InputFile[], sidePack?: InputFile): Promise<Opened> {
  const manifest = await json(side) as Manifest;
  const warnings: string[] = [`Datos externos: ${side.name}${packages.length ? ` y ${packages.length} traducción${packages.length === 1 ? '' : 'es'} aparte` : ''}.`];
  const byName = new Map(files.map((f) => [f.name, f]));
  const extra: { name: string; data: unknown }[] = [];
  const internal: Record<string, unknown> = {};
  for (const ref of manifest.translations ?? []) {
    const f = ref.href ? byName.get(ref.href) : undefined;
    if (!f) continue;
    const data = await json(f);
    internal[ref.href!] = data;
    extra.push({ name: ref.href!, data });
  }
  const hrefs = new Set((manifest.translations ?? []).map((t) => t.href).filter(Boolean));
  for (const p of packages) {
    let data: TranslationFile;
    try { data = await json(p); } catch { warnings.push(`«${p.name}» no es JSON válido: se ignora.`); continue; }
    if (!data || typeof data !== 'object' || !data.id || !data.lang || !data.texts) { warnings.push(`«${p.name}» no es un fichero de traducción: se ignora.`); continue; }
    manifest.translations ??= [];
    let ref = manifest.translations.find((t) => t.id === data.id);
    if (!ref) {
      ref = { id: data.id, lang: data.lang, lettering: 'text', ...(data.label ? { label: data.label } : {}) };
      manifest.translations.push(ref);
    }
    if (!ref.href) {
      let href = `koma/${data.id}.json`, n = 2;
      while (hrefs.has(href)) href = `koma/${data.id}-${n++}.json`;
      hrefs.add(href);
      ref.href = href;
    }
    const i = extra.findIndex((e) => e.name === ref!.href);
    if (i >= 0) extra[i] = { name: ref.href, data }; else extra.push({ name: ref.href, data });
  }
  const rest = files.filter((f) => f.name !== 'koma.json' && !(f.name in internal));
  return finish(stem(name), name, files, { manifest, files: rest, warnings, extra }, 'koma', files.map((f) => f.name), internal, sidePack);
}

/** Abre una carpeta: lista de ficheros con su ruta relativa ("Tomo 1/001.png"). */
export async function openFolder(folderName: string, entries: { path: string; file: File }[], companions: File[] = []): Promise<Opened> {
  // Quita la carpeta raíz de las rutas ("Tomo 1/001.png" → "001.png").
  const prefix = `${folderName}/`;
  const files = entries.map((e) => fromFile(e.path.startsWith(prefix) ? e.path.slice(prefix.length) : e.path, e.file));
  if (!files.length) throw new OpenError('La carpeta está vacía.');
  const extras = companions.map((c) => fromFile(c.name, c));
  const { result, origin } = await importFiles(files, extras, folderName);
  return finish(folderName, folderName, files, result, origin);
}

/** Recorre lo que se arrastra a la ventana (archivos y carpetas). */
export async function readDrop(items: DataTransferItemList): Promise<{ files: File[]; folders: { name: string; entries: { path: string; file: File }[] }[] }> {
  const files: File[] = [];
  const folders: { name: string; entries: { path: string; file: File }[] }[] = [];
  const asFile = (e: FileSystemFileEntry) => new Promise<File>((res, rej) => e.file(res, rej));
  const children = (d: FileSystemDirectoryEntry) => new Promise<FileSystemEntry[]>((res, rej) => {
    const reader = d.createReader();
    const all: FileSystemEntry[] = [];
    const next = () => reader.readEntries((batch) => { if (!batch.length) res(all); else { all.push(...batch); next(); } }, rej);
    next();
  });
  const walk = async (d: FileSystemDirectoryEntry, base: string, out: { path: string; file: File }[]) => {
    for (const c of await children(d)) {
      if (c.isDirectory) await walk(c as FileSystemDirectoryEntry, `${base}${c.name}/`, out);
      else if (c.isFile) out.push({ path: `${base}${c.name}`, file: await asFile(c as FileSystemFileEntry) });
    }
  };
  const entries = [...items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean) as FileSystemEntry[];
  for (const e of entries) {
    if (e.isDirectory) {
      const out: { path: string; file: File }[] = [];
      await walk(e as FileSystemDirectoryEntry, '', out);
      folders.push({ name: e.name, entries: out.map((o) => ({ path: `${e.name}/${o.path}`, file: o.file })) });
    } else if (e.isFile) files.push(await asFile(e as FileSystemFileEntry));
  }
  return { files, folders };
}

/** Decide qué abrir de un conjunto de archivos y carpetas (arrastrados o elegidos). */
export async function openAny(files: File[], folders: { name: string; entries: { path: string; file: File }[] }[]): Promise<Opened> {
  const isCompanion = (f: File) => /\.(mokuro|json|pack)$/i.test(f.name);
  const main = files.filter((f) => !isCompanion(f));
  const companions = files.filter(isCompanion);
  if (folders.length === 1 && !main.length) return openFolder(folders[0].name, folders[0].entries, companions);
  if (main.length === 1 && !folders.length) return openFile(main[0], companions);
  if (!main.length && !folders.length) throw new OpenError('No hay nada que abrir.');
  // Varias imágenes sueltas: como una carpeta.
  if (!folders.length && main.every((f) => /\.(jpe?g|png|webp|gif|avif)$/i.test(f.name))) {
    return openFolder('Imágenes', main.map((f) => ({ path: f.name, file: f })), companions);
  }
  throw new OpenError('Abre un solo cómic cada vez: un archivo o una carpeta.');
}
