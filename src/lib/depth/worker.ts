// Cálculo de la profundidad en segundo plano (Web Worker), para no congelar el editor: decodifica la
// página, ejecuta Depth Anything V2 Small viñeta a viñeta con ONNX Runtime Web y devuelve el PNG del
// mapa (extensión depth, spec §10.1). En la GPU (WebGPU) o en la CPU (un hilo; para ir más deprisa
// se usan varios workers a la vez, uno por página).
import { encodeDepthPng, estimateDepth, type Shape } from 'koma-js';

type Session = import('ort-wasm').InferenceSession;
type Ort = typeof import('ort-wasm');

export type DepthRequest =
  | { type: 'init'; gpu: boolean; f16: boolean; wasm: ArrayBuffer; wasmPaths: string; model: ArrayBuffer }
  | { type: 'page'; id: number; image: Uint8Array; panels: Shape[]; texts: Shape[]; scrolled: boolean }
  | { type: 'cancel'; id: number };

export type DepthResponse =
  | { type: 'ready' }
  | { type: 'progress'; id: number; done: number; total: number }
  | { type: 'done'; id: number; png: Uint8Array; width: number; height: number; ms: number; perInference: number }
  | { type: 'error'; id?: number; message: string };

let ready: Promise<{ ort: Ort; session: Session }> | undefined;
const cancelled = new Set<number>();
const post = (m: DepthResponse, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);

async function decode(bytes: Uint8Array) {
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart]));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: img.width, height: img.height, data: new Uint8Array(img.data.buffer) };
}

/** Un resultado con valores no finitos o plano no sirve (drivers que calculan mal en fp16, por ejemplo). */
function check(d: Float32Array) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < d.length; i += 7) {
    const v = d[i];
    if (!Number.isFinite(v)) throw new Error('resultado anómalo (valores no finitos)');
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (!(hi - lo > 1e-6)) throw new Error('resultado anómalo (mapa plano)');
}

self.onmessage = async (ev: MessageEvent<DepthRequest>) => {
  const m = ev.data;
  if (m.type === 'cancel') { cancelled.add(m.id); return; }
  if (m.type === 'init') {
    ready = (async () => {
      const ort = (m.gpu ? await import('ort-webgpu') : await import('ort-wasm')) as Ort;
      ort.env.wasm.wasmBinary = m.wasm;
      ort.env.wasm.wasmPaths = m.wasmPaths;
      ort.env.wasm.numThreads = 1;
      ort.env.logLevel = 'error';
      const session = await ort.InferenceSession.create(new Uint8Array(m.model), {
        executionProviders: [m.gpu ? 'webgpu' : 'wasm'],
        // El modelo fp16 no admite todas las optimizaciones del grafo.
        graphOptimizationLevel: m.f16 ? 'basic' : 'all',
        logSeverityLevel: 3,
      });
      return { ort, session };
    })();
    try { await ready; post({ type: 'ready' }); } catch (e) { ready = undefined; post({ type: 'error', message: (e as Error).message }); }
    return;
  }
  const { id } = m;
  try {
    if (!ready) throw new Error('el modelo no está cargado');
    const { ort, session } = await ready;
    const t0 = performance.now();
    const image = await decode(m.image);
    const ctrl = new AbortController();
    let n = 0, inferMs = 0;
    const map = await estimateDepth({ image, panels: m.panels, texts: m.texts, scrolled: m.scrolled }, async (t) => {
      if (cancelled.has(id)) ctrl.abort();
      ctrl.signal.throwIfAborted();
      const a = performance.now();
      const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', t.data, [1, 3, t.height, t.width]) });
      const o = out[session.outputNames[0]];
      const data = (o.location === 'gpu-buffer' ? await o.getData() : o.data) as Float32Array;
      o.dispose?.();
      inferMs += performance.now() - a; n++;
      check(data);
      return data;
    }, { onProgress: (done, total) => post({ type: 'progress', id, done, total }), signal: ctrl.signal });
    const png = encodeDepthPng(map);
    post({ type: 'done', id, png, width: map.width, height: map.height, ms: performance.now() - t0, perInference: n ? inferMs / n : 0 }, [png.buffer]);
  } catch (e) {
    post({ type: 'error', id, message: cancelled.has(id) ? 'cancelado' : (e as Error).message });
  } finally {
    cancelled.delete(id);
  }
};
