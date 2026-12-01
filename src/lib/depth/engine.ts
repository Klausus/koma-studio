// Mapas de profundidad (extensión depth, spec §10.1) desde el editor, en la vía que toca en este
// equipo (D31): en la GPU un worker, y en la CPU varios a la vez, una página cada uno. El motor y el
// modelo se leen de la caché donde se instalaron y se pasan a cada worker.
import type { InputFile, Shape } from 'koma-js';
import { readOcrFile } from '../ocr/install.svelte.ts';
import { packsFor, type DepthBackend } from './device.svelte.ts';
import type { DepthRequest, DepthResponse } from './worker.ts';

interface Job { resolve: (r: { png: Uint8Array; ms: number; perInference: number }) => void; reject: (e: Error) => void }
interface Slot { worker: Worker; ready: Promise<void>; busy: boolean; jobs: Map<number, Job> }

let pool: { backend: DepthBackend; slots: Slot[] } | undefined;
let nextId = 1;

/** Una página para calcular. */
export interface DepthTask { index: number; file: InputFile; panels: Shape[]; texts: Shape[] }

async function assets(backend: DepthBackend) {
  const [runtime, model] = packsFor(backend);
  const wasm = runtime.files.find((f) => f.path.endsWith('.wasm'))!.path;
  return Promise.all([readOcrFile(wasm).then((r) => r.arrayBuffer()), readOcrFile(model.files[0].path).then((r) => r.arrayBuffer())]);
}

function spawn(backend: DepthBackend, wasm: ArrayBuffer, model: ArrayBuffer): Slot {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'koma-depth' });
  const jobs = new Map<number, Job>();
  const ready = new Promise<void>((resolve, reject) => {
    worker.onmessage = (ev: MessageEvent<DepthResponse>) => {
      const m = ev.data;
      if (m.type === 'ready') { resolve(); return; }
      if (m.type === 'error' && m.id === undefined) { reject(new Error(m.message)); return; }
      if (m.type === 'progress') return;
      const job = jobs.get(m.id!);
      if (!job) return;
      jobs.delete(m.id!);
      if (m.type === 'done') job.resolve({ png: m.png, ms: m.ms, perInference: m.perInference });
      else if (m.type === 'error') job.reject(new Error(m.message));
    };
    worker.onerror = (e) => reject(new Error(e.message || 'el cálculo de profundidad ha fallado'));
  });
  const gpu = backend !== 'cpu';
  const msg: DepthRequest = { type: 'init', gpu, f16: backend === 'gpu-f16', wasm, model, wasmPaths: new URL('ocr/ort/', document.baseURI).href };
  worker.postMessage(msg, [wasm, model]);
  return { worker, ready, busy: false, jobs };
}

/** Prepara los workers de una vía (si cambia la vía o el número, se rehacen). */
async function prepare(backend: DepthBackend, workers: number) {
  const n = backend === 'cpu' ? Math.max(1, workers) : 1;
  if (pool && pool.backend === backend && pool.slots.length === n) return pool;
  stop();
  const [wasm, model] = await assets(backend);
  // Cada worker se queda con su copia (se transfieren).
  const slots = Array.from({ length: n }, (_, i) => spawn(backend, i === n - 1 ? wasm : wasm.slice(0), i === n - 1 ? model : model.slice(0)));
  pool = { backend, slots };
  try { await Promise.all(slots.map((s) => s.ready)); } catch (e) { stop(); throw e; }
  return pool;
}

/** Libera los workers y los modelos (cientos de MB) cuando ya no se va a calcular más. */
export function stop() {
  for (const s of pool?.slots ?? []) {
    s.worker.terminate();
    for (const [, j] of s.jobs) j.reject(new Error('cancelado'));
  }
  pool = undefined;
}

/**
 * Calcula varias páginas: en la GPU, una tras otra; en la CPU, tantas a la vez como workers. Avisa de
 * cada página terminada (en el orden en que acaban). Si una falla, se para todo y se lanza el error.
 */
export async function estimatePages(
  tasks: DepthTask[], backend: DepthBackend, workers: number, scrolled: boolean,
  opts: { signal?: AbortSignal; onPage: (index: number, png: Uint8Array, ms: number, perInference: number) => void },
): Promise<void> {
  const p = await prepare(backend, workers);
  const queue = [...tasks];
  let failure: Error | undefined;
  const run = async (slot: Slot) => {
    while (queue.length && !failure && !opts.signal?.aborted) {
      const t = queue.shift()!;
      const id = nextId++;
      const image = (await t.file.read()).slice();
      const onAbort = () => slot.worker.postMessage({ type: 'cancel', id } satisfies DepthRequest);
      opts.signal?.addEventListener('abort', onAbort, { once: true });
      try {
        const r = await new Promise<{ png: Uint8Array; ms: number; perInference: number }>((resolve, reject) => {
          slot.jobs.set(id, { resolve, reject });
          slot.worker.postMessage({ type: 'page', id, image, panels: t.panels, texts: t.texts, scrolled } satisfies DepthRequest, [image.buffer]);
        });
        if (!opts.signal?.aborted) opts.onPage(t.index, r.png, r.ms, r.perInference);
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
