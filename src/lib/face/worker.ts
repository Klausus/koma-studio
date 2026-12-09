// Detección de la cara en segundo plano (Web Worker), para mover el paralaje con la cabeza: UltraFace
// RFB-320 con ONNX Runtime en la CPU (WASM). Recibe fotogramas de la cámara ya reducidos a 320×240 y
// devuelve dónde está la cara (la más grande, que es la de quien lee). Nada sale del equipo.
import { bestFace, FACE_H, FACE_W, type Face } from './detect.ts';

type Ort = typeof import('ort-wasm');

export type FaceRequest =
  | { type: 'init'; wasm: ArrayBuffer; wasmPaths: string; model: ArrayBuffer }
  | { type: 'frame'; id: number; bitmap: ImageBitmap };
export type FaceResponse =
  | { type: 'ready' }
  | { type: 'frame'; id: number; face: Face | null; ms: number }
  | { type: 'error'; id?: number; message: string };

let ready: Promise<(t: Float32Array) => Promise<{ scores: Float32Array; boxes: Float32Array }>> | undefined;
const post = (m: FaceResponse) => (self as unknown as Worker).postMessage(m);
const canvas = new OffscreenCanvas(FACE_W, FACE_H);
const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
const input = new Float32Array(3 * FACE_W * FACE_H);

self.onmessage = async (ev: MessageEvent<FaceRequest>) => {
  const m = ev.data;
  if (m.type === 'init') {
    ready = (async () => {
      const ort = (await import('ort-wasm')) as Ort;
      ort.env.wasm.wasmBinary = m.wasm;
      ort.env.wasm.wasmPaths = m.wasmPaths;
      ort.env.wasm.numThreads = 1;
      ort.env.logLevel = 'error';
      const session = await ort.InferenceSession.create(new Uint8Array(m.model), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3 });
      return async (t: Float32Array) => {
        const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, FACE_H, FACE_W]) });
        return { scores: out.scores.data as Float32Array, boxes: out.boxes.data as Float32Array };
      };
    })();
    try { await ready; post({ type: 'ready' }); } catch (e) { ready = undefined; post({ type: 'error', message: (e as Error).message }); }
    return;
  }
  try {
    if (!ready) throw new Error('el modelo no está cargado');
    const run = await ready;
    const t0 = performance.now();
    ctx.drawImage(m.bitmap, 0, 0, FACE_W, FACE_H);
    m.bitmap.close();
    const px = ctx.getImageData(0, 0, FACE_W, FACE_H).data;
    const n = FACE_W * FACE_H;
    // RGB normalizado como en el entrenamiento: (v - 127) / 128, por planos.
    for (let i = 0; i < n; i++) {
      input[i] = (px[i * 4] - 127) / 128;
      input[n + i] = (px[i * 4 + 1] - 127) / 128;
      input[2 * n + i] = (px[i * 4 + 2] - 127) / 128;
    }
    const { scores, boxes } = await run(input);
    post({ type: 'frame', id: m.id, face: bestFace(scores, boxes), ms: performance.now() - t0 });
  } catch (e) {
    post({ type: 'error', id: m.id, message: (e as Error).message });
  }
};
