// Reconocimiento de texto con PP-OCRv5 (ONNX Runtime Web, en tu equipo), en workers (D32): cada uno
// lee una página entera (sus regiones, línea a línea) y se reparten las páginas entre varios a la vez.
// El motor y el modelo se leen de la caché donde se instalaron y se pasan a cada worker.
import type { InputFile, Shape } from 'koma-js';
import { readOcrFile } from './install.svelte.ts';
import { ORT_VERSION, RUNTIME, type OcrPack } from './packs.ts';
import type { OcrRequest, OcrResponse } from './worker.ts';

/** Nombre de la herramienta para `source.tool` de la transcripción (spec §5). */
export const toolName = (pack: OcrPack) => `PaddleOCR PP-OCRv5 ${pack.id} (ONNX Runtime ${ORT_VERSION}) · Koma Studio`;

export interface OcrResult { text: string; confidence: number }
/** Una página para leer: las regiones que interesan. */
export interface OcrTask { index: number; file: InputFile; regions: { id: string; shape: Shape }[] }

interface Job { onRegion: (region: string, r: OcrResult) => void; resolve: () => void; reject: (e: Error) => void }
interface Slot { worker: Worker; ready: Promise<void>; jobs: Map<number, Job> }

let pool: { pack: string; slots: Slot[] } | undefined;
let nextId = 1;

function spawn(wasm: ArrayBuffer, model: ArrayBuffer, chars: string[]): Slot {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'koma-ocr' });
  const jobs = new Map<number, Job>();
  const ready = new Promise<void>((resolve, reject) => {
    worker.onmessage = (ev: MessageEvent<OcrResponse>) => {
      const m = ev.data;
      if (m.type === 'ready') { resolve(); return; }
      if (m.type === 'error' && m.id === undefined) { reject(new Error(m.message)); return; }
      const job = jobs.get(m.id!);
      if (!job) return;
      if (m.type === 'region') job.onRegion(m.region, { text: m.text, confidence: m.confidence });
      else if (m.type === 'done') { jobs.delete(m.id); job.resolve(); }
      else if (m.type === 'error') { jobs.delete(m.id!); job.reject(new Error(m.message)); }
    };
    worker.onerror = (e) => reject(new Error(e.message || 'el OCR ha fallado'));
  });
  worker.postMessage({ type: 'init', wasm, model, chars, wasmPaths: new URL('ocr/ort/', document.baseURI).href } satisfies OcrRequest, [wasm, model]);
  return { worker, ready, jobs };
}

/** Workers de un idioma: se reutilizan si ya hay bastantes; si cambia el idioma o faltan, se rehacen. */
async function prepare(pack: OcrPack, workers: number) {
  if (pool && pool.pack === pack.id && pool.slots.length >= workers) return pool;
  stop();
  const [wasm, model, dict] = await Promise.all([
    readOcrFile(RUNTIME.files.find((f) => f.path.endsWith('.wasm'))!.path).then((r) => r.arrayBuffer()),
    readOcrFile(pack.files[0].path).then((r) => r.arrayBuffer()),
    readOcrFile(pack.files[1].path).then((r) => r.json() as Promise<{ chars: string[] }>),
  ]);
  // Cada worker se queda con su copia (se transfieren).
  const slots = Array.from({ length: workers }, (_, i) => spawn(i === workers - 1 ? wasm : wasm.slice(0), i === workers - 1 ? model : model.slice(0), dict.chars));
  pool = { pack: pack.id, slots };
  try { await Promise.all(slots.map((s) => s.ready)); } catch (e) { stop(); throw e; }
  return pool;
}

/** Libera los workers y sus modelos. */
export function stop() {
  for (const s of pool?.slots ?? []) {
    s.worker.terminate();
    for (const [, j] of s.jobs) j.reject(new Error('cancelado'));
  }
  pool = undefined;
}

/**
 * Lee las regiones de varias páginas, tantas páginas a la vez como workers (no más que páginas: leer
 * una sola región no necesita cuatro). Avisa de cada región leída, en el orden en que acaban. Si una
 * página falla, se para todo y se lanza el error.
 */
export async function readPages(
  tasks: OcrTask[], pack: OcrPack, workers: number, lang: string | undefined,
  opts: { signal?: AbortSignal; onRegion: (page: number, region: string, r: OcrResult) => void },
): Promise<void> {
  const p = await prepare(pack, Math.max(1, Math.min(workers, tasks.length)));
  const queue = [...tasks];
  let failure: Error | undefined;
  const run = async (slot: Slot) => {
    while (queue.length && !failure && !opts.signal?.aborted) {
      const t = queue.shift()!;
      const id = nextId++;
      const image = (await t.file.read()).slice();
      const onAbort = () => slot.worker.postMessage({ type: 'cancel', id } satisfies OcrRequest);
      opts.signal?.addEventListener('abort', onAbort, { once: true });
      try {
        await new Promise<void>((resolve, reject) => {
          slot.jobs.set(id, { resolve, reject, onRegion: (region, r) => { if (!opts.signal?.aborted) opts.onRegion(t.index, region, r); } });
          slot.worker.postMessage({ type: 'page', id, image, regions: t.regions, lang } satisfies OcrRequest, [image.buffer]);
        });
      } catch (e) {
        if (!opts.signal?.aborted) failure ??= e as Error;
      } finally {
        opts.signal?.removeEventListener('abort', onAbort);
      }
    }
  };
  await Promise.all(p.slots.map(run));
  if (failure) { stop(); throw failure; }
}
