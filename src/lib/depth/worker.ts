// Cálculo de la profundidad en segundo plano (Web Worker), para no congelar el editor: decodifica la
// página, ejecuta Depth Anything V2 Small viñeta a viñeta con ONNX Runtime Web (en la CPU, un hilo) y
// devuelve el PNG del mapa (extensión depth, spec §10.1).
import { encodeDepthPng, estimateDepth, type Shape } from 'koma-js';

type Ort = typeof import('ort-wasm');
type Session = import('ort-wasm').InferenceSession;

export type DepthRequest =
  | { type: 'init'; wasm: ArrayBuffer; wasmPaths: string; model: ArrayBuffer }
  | { type: 'page'; id: number; image: Uint8Array; panels: Shape[]; texts: Shape[]; scrolled: boolean }
  | { type: 'cancel'; id: number };

export type DepthResponse =
  | { type: 'ready' }
  | { type: 'progress'; id: number; done: number; total: number }
  | { type: 'done'; id: number; png: Uint8Array; width: number; height: number; ms: number }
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

self.onmessage = async (ev: MessageEvent<DepthRequest>) => {
  const m = ev.data;
  if (m.type === 'cancel') { cancelled.add(m.id); return; }
  if (m.type === 'init') {
    ready = (async () => {
      const ort = await import('ort-wasm');
      ort.env.wasm.wasmBinary = m.wasm;
      ort.env.wasm.wasmPaths = m.wasmPaths;
      ort.env.wasm.numThreads = 1;
      const session = await ort.InferenceSession.create(new Uint8Array(m.model), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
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
    const map = await estimateDepth({ image, panels: m.panels, texts: m.texts, scrolled: m.scrolled }, async (t) => {
      if (cancelled.has(id)) ctrl.abort();
      ctrl.signal.throwIfAborted();
      const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', t.data, [1, 3, t.height, t.width]) });
      const o = out[session.outputNames[0]];
      const data = o.data as Float32Array;
      o.dispose?.();
      return data;
    }, { onProgress: (done, total) => post({ type: 'progress', id, done, total }), signal: ctrl.signal });
    const png = encodeDepthPng(map);
    post({ type: 'done', id, png, width: map.width, height: map.height, ms: performance.now() - t0 }, [png.buffer]);
  } catch (e) {
    post({ type: 'error', id, message: cancelled.has(id) ? 'cancelado' : (e as Error).message });
  } finally {
    cancelled.delete(id);
  }
};
