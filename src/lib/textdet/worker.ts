// Detección de texto en segundo plano (Web Worker): decodifica la página y busca sus líneas de texto
// con el modelo PP-OCRv5 det de koma-js (detectTextLines), en la GPU (WebGPU) o en la CPU (WASM).
// También mide cuánto tarda, para elegir en «automático» lo más rápido de este equipo.
import { benchmarkTextDet, detectTextLines, type TextBox, type TextDetRunner } from 'koma-js';

type Ort = typeof import('ort-wasm');

export type DetRequest =
  | { type: 'init'; gpu: boolean; wasm: ArrayBuffer; wasmPaths: string; model: ArrayBuffer }
  | { type: 'page'; id: number; image: Uint8Array }
  | { type: 'bench'; id: number };

export type DetResponse =
  | { type: 'ready' }
  | { type: 'page'; id: number; lines: TextBox[]; width: number; height: number }
  | { type: 'bench'; id: number; ms: number }
  | { type: 'error'; id?: number; message: string };

let ready: Promise<TextDetRunner> | undefined;
const post = (m: DetResponse) => (self as unknown as Worker).postMessage(m);

async function decode(bytes: Uint8Array) {
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart]));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: img.width, height: img.height, data: new Uint8Array(img.data.buffer) };
}

self.onmessage = async (ev: MessageEvent<DetRequest>) => {
  const m = ev.data;
  if (m.type === 'init') {
    ready = (async () => {
      const ort = (m.gpu ? await import('ort-webgpu') : await import('ort-wasm')) as Ort;
      ort.env.wasm.wasmBinary = m.wasm;
      ort.env.wasm.wasmPaths = m.wasmPaths;
      ort.env.wasm.numThreads = 1;
      ort.env.logLevel = 'error';
      const session = await ort.InferenceSession.create(new Uint8Array(m.model), { executionProviders: [m.gpu ? 'webgpu' : 'wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3 });
      const run: TextDetRunner = async (data, w, h) => {
        const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', data, [1, 3, h, w]) });
        const o = out[session.outputNames[0]];
        const res = (o.location === 'gpu-buffer' ? await o.getData() : o.data) as Float32Array;
        o.dispose?.();
        return res;
      };
      return run;
    })();
    try { await ready; post({ type: 'ready' }); } catch (e) { ready = undefined; post({ type: 'error', message: (e as Error).message }); }
    return;
  }
  try {
    if (!ready) throw new Error('el modelo no está cargado');
    const run = await ready;
    if (m.type === 'bench') { post({ type: 'bench', id: m.id, ms: await benchmarkTextDet(run) }); return; }
    const page = await decode(m.image);
    post({ type: 'page', id: m.id, lines: await detectTextLines(page, run), width: page.width, height: page.height });
  } catch (e) {
    post({ type: 'error', id: m.id, message: (e as Error).message });
  }
};
