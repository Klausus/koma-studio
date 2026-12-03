// OCR en segundo plano (Web Worker), para que el editor no se note pesado mientras lee (D32): decodifica
// la página una vez, separa las líneas de cada región y las lee con PP-OCRv5 en la CPU (un hilo; para
// ir más deprisa se usan varios workers, una página cada uno).
// El procesado de las regiones es el de koma-js (el mismo que el OCR en Node: koma ocr, MCP).
import { ctcDecode, readRegion, type Shape } from 'koma-js';

type Ort = typeof import('ort-wasm');
type Session = import('ort-wasm').InferenceSession;

export type OcrRequest =
  | { type: 'init'; wasm: ArrayBuffer; wasmPaths: string; model: ArrayBuffer; chars: string[] }
  | { type: 'page'; id: number; image: Uint8Array; regions: { id: string; shape: Shape }[]; lang?: string }
  | { type: 'cancel'; id: number };

export type OcrResponse =
  | { type: 'ready' }
  | { type: 'region'; id: number; region: string; text: string; confidence: number }
  | { type: 'done'; id: number }
  | { type: 'error'; id?: number; message: string };

let ready: Promise<{ ort: Ort; session: Session; chars: string[] }> | undefined;
const cancelled = new Set<number>();
const post = (m: OcrResponse) => (self as unknown as Worker).postMessage(m);

async function decode(bytes: Uint8Array) {
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart]));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: img.width, height: img.height, data: img.data };
}

self.onmessage = async (ev: MessageEvent<OcrRequest>) => {
  const m = ev.data;
  if (m.type === 'cancel') { cancelled.add(m.id); return; }
  if (m.type === 'init') {
    ready = (async () => {
      const ort = await import('ort-wasm');
      ort.env.wasm.wasmBinary = m.wasm;
      ort.env.wasm.wasmPaths = m.wasmPaths;
      ort.env.wasm.numThreads = 1;
      // Sin los avisos de carga del modelo (inicializadores sin usar), que el navegador muestra como errores.
      ort.env.logLevel = 'error';
      const session = await ort.InferenceSession.create(new Uint8Array(m.model), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3 });
      return { ort, session, chars: m.chars };
    })();
    try { await ready; post({ type: 'ready' }); } catch (e) { ready = undefined; post({ type: 'error', message: (e as Error).message }); }
    return;
  }
  const { id } = m;
  try {
    if (!ready) throw new Error('el modelo no está cargado');
    const { ort, session, chars } = await ready;
    const page = await decode(m.image);
    for (const r of m.regions) {
      if (cancelled.has(id)) break;
      const res = await readRegion(page, r.shape, async (t) => {
        const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', t.data, [1, 3, 48, t.width]) });
        const o = out[session.outputNames[0]];
        const [, steps, classes] = o.dims as number[];
        // El modelo añade el espacio al final del diccionario (y el vacío del CTC al principio).
        const dict = classes === chars.length + 2 ? [...chars, ' '] : chars;
        return ctcDecode(o.data as Float32Array, steps, classes, dict);
      }, m.lang);
      post({ type: 'region', id, region: r.id, text: res.text, confidence: res.confidence });
    }
    post({ type: 'done', id });
  } catch (e) {
    post({ type: 'error', id, message: (e as Error).message });
  } finally {
    cancelled.delete(id);
  }
};
