// Mapas de profundidad (extensión depth, spec §10.1) desde el editor: el cálculo va en un Web Worker
// con el motor y el modelo instalados (los lee de la caché donde se instalaron y se los pasa).
import type { InputFile, Shape } from 'koma-js';
import { readOcrFile } from '../ocr/install.svelte.ts';
import { DEPTH } from '../ocr/packs.ts';
import type { DepthRequest, DepthResponse } from './worker.ts';

export const depthToolName = 'Depth Anything V2 Small (int8, ONNX Runtime) · Koma Studio';

let worker: Worker | undefined;
let ready: Promise<void> | undefined;
let nextId = 1;
const jobs = new Map<number, { resolve: (r: { png: Uint8Array; ms: number }) => void; reject: (e: Error) => void; progress?: (done: number, total: number) => void }>();

function start(): Promise<void> {
  if (ready) return ready;
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'koma-depth' });
  worker = w;
  ready = new Promise<void>((resolve, reject) => {
    w.onmessage = (ev: MessageEvent<DepthResponse>) => {
      const m = ev.data;
      if (m.type === 'ready') { resolve(); return; }
      if (m.type === 'error' && m.id === undefined) { reject(new Error(m.message)); return; }
      const job = jobs.get(m.id!);
      if (!job) return;
      if (m.type === 'progress') job.progress?.(m.done, m.total);
      else if (m.type === 'done') { jobs.delete(m.id); job.resolve({ png: m.png, ms: m.ms }); }
      else if (m.type === 'error') { jobs.delete(m.id!); job.reject(new Error(m.message)); }
    };
    w.onerror = (e) => reject(new Error(e.message || 'el cálculo de profundidad ha fallado'));
    Promise.all([
      readOcrFile('ocr/ort/ort-wasm-simd-threaded.wasm').then((r) => r.arrayBuffer()),
      readOcrFile(DEPTH.files[0].path).then((r) => r.arrayBuffer()),
    ]).then(([wasm, model]) => {
      const msg: DepthRequest = { type: 'init', wasm, model, wasmPaths: new URL('ocr/ort/', document.baseURI).href };
      w.postMessage(msg, [wasm, model]);
    }, reject);
  });
  ready.catch(() => stop());
  return ready;
}

/** Libera el worker y el modelo (unos 100 MB de memoria) cuando ya no se va a calcular más. */
export function stop() {
  worker?.terminate();
  worker = undefined;
  ready = undefined;
  for (const [, j] of jobs) j.reject(new Error('cancelado'));
  jobs.clear();
}

/** Calcula el mapa de profundidad de una página: PNG gris. */
export async function estimatePage(
  file: InputFile, panels: Shape[], texts: Shape[], scrolled: boolean,
  opts: { signal?: AbortSignal; onProgress?: (done: number, total: number) => void } = {},
): Promise<{ png: Uint8Array; ms: number }> {
  await start();
  const image = await file.read();
  const id = nextId++;
  return new Promise((resolve, reject) => {
    jobs.set(id, { resolve, reject, progress: opts.onProgress });
    opts.signal?.addEventListener('abort', () => worker?.postMessage({ type: 'cancel', id } satisfies DepthRequest), { once: true });
    const copy = image.slice();
    worker!.postMessage({ type: 'page', id, image: copy, panels, texts, scrolled } satisfies DepthRequest, [copy.buffer]);
  });
}
