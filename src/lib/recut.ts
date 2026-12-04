// Volver a cortar la tira vertical (webtoon): compone en el navegador las imágenes de los tramos que
// cambian según el plan de koma-js (planRecut). Los tramos que no cambian conservan su imagen tal
// cual, sin recomprimir. Los nuevos van en PNG (sin pérdida) o, si se pide, como los originales: JPEG
// con sus mismas tablas de cuantización (la misma calidad; pierde algo, poco) o WebP al 90 %. PNG y JPEG
// se codifican en workers con los codificadores de koma-js; WebP, con el del navegador.
import { jpegInfo, type InputFile, type JpegInfo, type JpegOptions, type Manifest, type RecutPlan } from 'koma-js';
import type { EncodeRequest, EncodeResponse } from './recut-worker.ts';

export type RecutFormat = 'same' | 'png';
/** Calidad de los tramos nuevos en WebP (en JPEG, la del original). */
export const QUALITY = 0.9;

/** Una imagen hecha en el editor (un tramo nuevo): sus bytes van en memoria y en la copia local. */
export interface MadeFile extends InputFile { made: Uint8Array }
export const isMade = (f: InputFile): f is MadeFile => 'made' in f;
export const madeFile = (name: string, bytes: Uint8Array): MadeFile => ({
  name, made: bytes,
  read: async () => bytes,
  readHead: async (n: number) => bytes.subarray(0, n),
});

/** Un tramo que se conserva pero cambia de nombre: lee del fichero original (`from`). */
export interface RenamedFile extends InputFile { from: string }
export const renamedFile = (f: InputFile, name: string): InputFile => (isMade(f) ? madeFile(name, f.made)
  : { name, read: f.read, ...(f.readHead ? { readHead: f.readHead } : {}), from: (f as RenamedFile).from ?? f.name } as RenamedFile);

/** Lo que hace falta guardar en la copia local para rehacer la lista de imágenes tras cortar la tira. */
export function madeImages(files: InputFile[]) {
  const images: Record<string, Uint8Array> = {}, renamed: Record<string, string> = {};
  for (const f of files) {
    if (isMade(f)) images[f.name] = f.made;
    else if ('from' in f) renamed[f.name] = (f as RenamedFile).from;
  }
  return { images, renamed };
}

/**
 * Rehace la lista de ficheros del cómic abierto con lo guardado en la copia local: los tramos nuevos y
 * los renombrados que usa el manifiesto, y sin las imágenes originales que ya no son páginas.
 */
export function restoreImages(files: InputFile[], originalPages: Manifest['pages'], doc: Manifest, saved: ReturnType<typeof madeImages>) {
  const byName = new Map(files.map((f) => [f.name, f]));
  const used = new Set(doc.pages.map((p) => p.image));
  const added: InputFile[] = [];
  for (const [n, b] of Object.entries(saved.images)) if (used.has(n)) added.push(madeFile(n, b));
  for (const [n, from] of Object.entries(saved.renamed)) { const f = byName.get(from); if (used.has(n) && f) added.push(renamedFile(f, n)); }
  if (!added.length) return;
  const original = new Set(originalPages.map((p) => p.image)), mine = new Set(added.map((f) => f.name));
  const rest = files.filter((f) => !mine.has(f.name) && !(original.has(f.name) && !used.has(f.name)));
  files.splice(0, files.length, ...rest, ...added);
}

const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

/** ¿Sabe el navegador codificar ese formato? (Safari no codifica WebP: devuelve PNG.) JPEG y PNG los codifica koma-js. */
const encodes = new Map<string, Promise<boolean>>();
function canEncode(type: string): Promise<boolean> {
  if (type === 'image/jpeg' || type === 'image/png') return Promise.resolve(true);
  let p = encodes.get(type);
  if (!p) {
    // Sin contexto de dibujo, convertToBlob falla siempre.
    const c = new OffscreenCanvas(2, 2);
    c.getContext('2d');
    p = c.convertToBlob({ type }).then((b) => b.type === type, () => false);
    encodes.set(type, p);
  }
  return p;
}

/** Tipo de imagen de cada tramo nuevo: PNG, o el del tramo original del que sale (si se sabe codificar). */
export async function outputType(doc: Manifest, plan: RecutPlan, format: RecutFormat): Promise<(j: number) => string> {
  if (format === 'png') return () => 'image/png';
  const types = await Promise.all(plan.tramos.map(async (t) => {
    const ext = /\.([^./]+)$/.exec(doc.pages[t.pieces[0].page].image)?.[1].toLowerCase() ?? 'png';
    const type = MIME[ext] ?? 'image/png';
    return (await canEncode(type)) ? type : type === 'image/webp' ? 'image/jpeg' : 'image/png';
  }));
  return (j) => types[j];
}
export const extFor = (type: string) => EXT[type] ?? 'png';

/** Los tramos nuevos llevan la extensión de su formato (el plan propone la del tramo original). */
export function nameTramos(plan: RecutPlan, typeOf: (j: number) => string) {
  plan.tramos.forEach((t, j) => {
    if (t.keep === undefined) plan.pages[j].image = plan.pages[j].image.replace(/\.[^./]+$/, `.${extFor(typeOf(j))}`);
  });
}

/** Opciones de JPEG para recomprimir con la calidad del original (sus tablas y su submuestreo). */
const jpegLike = (info: JpegInfo | undefined): JpegOptions => (info?.luma
  ? { luma: info.luma, chroma: info.chroma, sampling: info.sampling, gray: info.components === 1 }
  : { quality: info?.quality ?? 90, ...(info ? { sampling: info.sampling, gray: info.components === 1 } : {}) });

/** Workers que codifican PNG y JPEG, varios a la vez (cada tramo, de 0,1 a 1 s). */
function encodePool(size: number) {
  const workers = Array.from({ length: size }, () => new Worker(new URL('./recut-worker.ts', import.meta.url), { type: 'module', name: 'koma-png' }));
  const pending = new Map<number, { resolve: (b: Uint8Array) => void; reject: (e: Error) => void }>();
  for (const w of workers) {
    w.onmessage = (ev: MessageEvent<EncodeResponse>) => {
      const p = pending.get(ev.data.id);
      pending.delete(ev.data.id);
      if (ev.data.bytes) p?.resolve(ev.data.bytes); else p?.reject(new Error(ev.data.error ?? 'no se ha podido codificar'));
    };
    w.onerror = (e) => { for (const p of pending.values()) p.reject(new Error(e.message || 'error en el worker')); pending.clear(); };
  }
  let next = 0;
  return {
    size,
    get busy() { return pending.size; },
    encode(img: ImageData, jpeg?: JpegOptions): Promise<Uint8Array> {
      const id = next++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        workers[id % size].postMessage({ id, width: img.width, height: img.height, data: img.data.buffer, ...(jpeg ? { jpeg } : {}) } satisfies EncodeRequest, [img.data.buffer]);
      });
    },
    close() { for (const w of workers) w.terminate(); for (const p of pending.values()) p.reject(new DOMException('Cancelado', 'AbortError')); pending.clear(); },
  };
}

/**
 * Compone las imágenes de los tramos nuevos (los que no se conservan): de uno en uno, decodificando
 * cada tramo original una vez. Devuelve la imagen de cada tramo nuevo por índice.
 */
export async function renderTramos(doc: Manifest, plan: RecutPlan, fileOf: (i: number) => InputFile | undefined, typeOf: (j: number) => string,
  opts: { signal?: AbortSignal; onProgress?: (done: number, total: number) => void } = {}): Promise<Map<number, Uint8Array>> {
  const todo = plan.tramos.map((t, j) => (t.keep === undefined ? j : -1)).filter((j) => j >= 0);
  const out = new Map<number, Uint8Array>();
  // PNG y JPEG: compone aquí (canvas, rápido) y codifica en workers, varios tramos a la vez.
  const inPool = (type: string) => type === 'image/png' || type === 'image/jpeg';
  const pool = todo.some((j) => inPool(typeOf(j))) ? encodePool(Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1))) : undefined;
  // Cabecera JPEG de cada original que se usa (tablas y submuestreo).
  const infos = new Map<number, JpegInfo | undefined>();
  const inFlight = new Set<Promise<void>>();
  let done = 0;
  // Los tramos originales decodificados que aún hacen falta (como mucho dos a la vez: el anterior y el actual).
  const bitmaps = new Map<number, ImageBitmap>();
  const bitmap = async (k: number) => {
    let b = bitmaps.get(k);
    if (!b) {
      const f = fileOf(k);
      if (!f) throw new Error(`Falta la imagen del tramo ${k + 1}.`);
      const bytes = await f.read();
      if (!infos.has(k)) infos.set(k, jpegInfo(bytes));
      b = await createImageBitmap(new Blob([bytes as BlobPart]));
      bitmaps.set(k, b);
    }
    return b;
  };
  try {
    for (const [n, j] of todo.entries()) {
      opts.signal?.throwIfAborted();
      const t = plan.tramos[j], page = plan.pages[j];
      const canvas = new OffscreenCanvas(page.width, page.height);
      const ctx = canvas.getContext('2d')!;
      const type = typeOf(j);
      // JPEG no tiene transparencia: fondo blanco, como el papel.
      if (type !== 'image/png') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, page.width, page.height); }
      ctx.imageSmoothingQuality = 'high';
      for (const p of t.pieces) {
        const b = await bitmap(p.page);
        ctx.drawImage(b, 0, p.sy, b.width, p.sh, 0, p.dy, page.width, p.dh);
      }
      if (pool && inPool(type)) {
        const jpeg = type === 'image/jpeg' ? jpegLike(infos.get(t.pieces[0].page)) : undefined;
        const job = pool.encode(ctx.getImageData(0, 0, page.width, page.height), jpeg).then((bytes) => {
          out.set(j, bytes);
          opts.onProgress?.(++done, todo.length);
        });
        const tracked = job.finally(() => inFlight.delete(tracked));
        inFlight.add(tracked);
        tracked.catch(() => {}); // el error se recoge abajo (race / all); si se cancela, no hace falta
        // No más de dos tramos por worker esperando (cada uno, unos MB de píxeles).
        while (inFlight.size >= pool.size * 2) await Promise.race(inFlight);
      } else {
        const blob = await canvas.convertToBlob({ type, quality: QUALITY });
        out.set(j, new Uint8Array(await blob.arrayBuffer()));
        opts.onProgress?.(++done, todo.length);
      }
      // Los originales que ya no usa ningún tramo pendiente se liberan.
      const later = new Set(todo.slice(n + 1).flatMap((x) => plan.tramos[x].pieces.map((p) => p.page)));
      for (const [k, b] of bitmaps) if (!later.has(k)) { b.close(); bitmaps.delete(k); }
    }
    await Promise.all(inFlight);
  } finally {
    for (const b of bitmaps.values()) b.close();
    pool?.close();
  }
  return out;
}
