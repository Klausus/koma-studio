// Instalación de los paquetes de OCR: se descargan de la propia aplicación (public/ocr/) a una caché
// del navegador, con progreso, y desde entonces funcionan sin conexión (el service worker los sirve
// de ahí). Quitar un paquete borra sus ficheros de esa caché.
import { DEPTH_MODELS, FACE, MODELS, RUNTIME, RUNTIME_GPU, TEXT_DET, modelFor, packSize, type OcrPack } from './packs.ts';
import { DICTS } from './dictionaries.ts';
import { BERGAMOT_RUNTIME, MT_PACKS } from '../mt/bergamot-packs.ts';

const CACHE = 'koma-ocr';
const url = (path: string) => new URL(path, document.baseURI).href;

export const ocr = $state({
  /** Paquetes instalados (por id). */
  installed: {} as Record<string, boolean>,
  checked: false,
  /** Instalación en curso. */
  busy: undefined as { label: string; done: number; total: number } | undefined,
  error: undefined as string | undefined,
});

/** Mira qué paquetes están ya en la caché. */
export async function refreshOcr() {
  if (!('caches' in window)) { ocr.checked = true; return; }
  const cache = await caches.open(CACHE);
  const installed: Record<string, boolean> = {};
  for (const p of [RUNTIME, RUNTIME_GPU, TEXT_DET, FACE, ...MODELS, ...DEPTH_MODELS, ...DICTS, BERGAMOT_RUNTIME, ...MT_PACKS]) {
    installed[p.id] = (await Promise.all(p.files.map((f) => cache.match(url(f.path))))).every(Boolean);
  }
  ocr.installed = installed;
  ocr.checked = true;
}

/** Paquetes que faltan para reconocer texto en un idioma (el motor y su modelo). */
export function missingFor(lang: string | undefined): OcrPack[] {
  const m = modelFor(lang);
  return [RUNTIME, ...(m ? [m] : [])].filter((p) => !ocr.installed[p.id]);
}

/** De lo que se pasa, lo que aún no está instalado. */
export function missing(packs: OcrPack[]): OcrPack[] {
  return packs.filter((p) => !ocr.installed[p.id]);
}

/** Descarga e instala paquetes, con progreso en bytes. */
export async function installPacks(packs: OcrPack[]) {
  if (ocr.busy) return;
  const total = packs.reduce((n, p) => n + packSize(p), 0);
  ocr.error = undefined;
  ocr.busy = { label: packs.map((p) => p.label).join(', '), done: 0, total };
  try {
    const cache = await caches.open(CACHE);
    for (const p of packs) {
      for (const f of p.files) {
        const res = await fetch(url(f.path), { cache: 'no-store' });
        if (!res.ok || !res.body) throw new Error(`no se ha podido descargar ${f.path} (${res.status})`);
        const reader = res.body.getReader();
        const parts: Uint8Array[] = [];
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value);
          ocr.busy.done += value.length;
        }
        await cache.put(url(f.path), new Response(new Blob(parts as BlobPart[], { type: f.type }), { headers: { 'Content-Type': f.type } }));
      }
      ocr.installed[p.id] = true;
    }
  } catch (e) {
    ocr.error = `No se ha podido instalar: ${(e as Error).message}`;
    throw e;
  } finally {
    ocr.busy = undefined;
  }
}

export async function removePack(p: OcrPack) {
  const cache = await caches.open(CACHE);
  for (const f of p.files) await cache.delete(url(f.path));
  ocr.installed[p.id] = false;
}

/** Lee un fichero instalado (de la caché; si no está, de la aplicación). */
export async function readOcrFile(path: string): Promise<Response> {
  const hit = 'caches' in window ? await (await caches.open(CACHE)).match(url(path)) : undefined;
  return hit ?? fetch(url(path));
}
