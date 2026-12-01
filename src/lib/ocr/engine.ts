// Reconocimiento de texto con PP-OCRv5 (ONNX Runtime Web, en tu equipo). Para cada región: se recorta
// la página, se buscan sus líneas, se lee cada una con el modelo del alfabeto y se une el texto.
import type { InferenceSession } from 'ort-wasm';
import type { InputFile, Shape } from 'koma-js';
import { ctcDecode, joinLines, keepLine, textLines } from './lines.ts';
import { lineTensor, normalizeCase, prepareRegion, shapeBox, type Rgba } from './region.ts';
import { readOcrFile } from './install.svelte.ts';
import { ORT_VERSION, type OcrPack } from './packs.ts';

type Ort = typeof import('ort-wasm');
let ortP: Promise<Ort> | undefined;
async function runtime(): Promise<Ort> {
  ortP ??= import('ort-wasm').then(async (ort) => {
    // El motor, de la caché donde se instaló (sin conexión también).
    const wasm = await (await readOcrFile('ocr/ort/ort-wasm-simd-threaded.wasm')).arrayBuffer();
    ort.env.wasm.wasmBinary = wasm;
    ort.env.wasm.wasmPaths = new URL('ocr/ort/', document.baseURI).href;
    // Un solo hilo: lo que tarda es poco (2 s por página) y así no hacen falta hilos auxiliares, que
    // sin conexión no siempre pueden cargar su código.
    ort.env.wasm.numThreads = 1;
    return ort;
  });
  return ortP;
}

const models = new Map<string, Promise<{ session: InferenceSession; chars: string[]; ort: Ort }>>();
function model(pack: OcrPack) {
  let m = models.get(pack.id);
  if (!m) {
    m = (async () => {
      const ort = await runtime();
      const [bytes, dict] = await Promise.all([
        readOcrFile(pack.files[0].path).then((r) => r.arrayBuffer()),
        readOcrFile(pack.files[1].path).then((r) => r.json() as Promise<{ chars: string[] }>),
      ]);
      const session = await ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      return { session, chars: dict.chars, ort };
    })();
    m.catch(() => models.delete(pack.id));
    models.set(pack.id, m);
  }
  return m;
}

/** Nombre de la herramienta para `source.tool` de la transcripción (spec §5). */
export const toolName = (pack: OcrPack) => `PaddleOCR PP-OCRv5 ${pack.id} (ONNX Runtime ${ORT_VERSION}) · Koma Studio`;

/**
 * Los píxeles de una página a tamaño completo, leídos una sola vez: recortar cada región del lienzo
 * obligaría al navegador a copiarlos de la tarjeta gráfica una y otra vez (muy lento).
 */
export async function loadPage(file: InputFile): Promise<Rgba> {
  const bitmap = await createImageBitmap(new Blob([(await file.read()) as BlobPart]));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: img.width, height: img.height, data: img.data };
}

/** Recorte de una zona de la página. */
function cropOf(page: Rgba, box: { x: number; y: number; w: number; h: number }): Rgba {
  const data = new Uint8ClampedArray(box.w * box.h * 4);
  for (let y = 0; y < box.h; y++) {
    const from = ((box.y + y) * page.width + box.x) * 4;
    data.set(page.data.subarray(from, from + box.w * 4), y * box.w * 4);
  }
  return { width: box.w, height: box.h, data };
}

export interface OcrResult { text: string; confidence: number }

/** Lee el texto de una región de la página. */
export async function recognize(page: Rgba, shape: Shape, pack: OcrPack, lang?: string): Promise<OcrResult> {
  const { session, chars, ort } = await model(pack);
  const box = shapeBox(shape, page.width, page.height);
  if (box.w < 4 || box.h < 4) return { text: '', confidence: 0 };
  const region = prepareRegion(cropOf(page, box), box, shape, page.width, page.height);
  const lines = textLines(region.gray, region.mask);
  const read: OcrResult[] = [];
  for (const l of lines) {
    const t = lineTensor(region.rgba, l.x0, l.y0, l.x1 - l.x0 + 1, l.y1 - l.y0 + 1);
    const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', t.data, [1, 3, 48, t.width]) });
    const o = out[session.outputNames[0]];
    const [, steps, classes] = o.dims as number[];
    // El modelo añade el espacio al final del diccionario (y el vacío del CTC al principio).
    const dict = classes === chars.length + 2 ? [...chars, ' '] : chars;
    read.push(ctcDecode(o.data as Float32Array, steps, classes, dict));
  }
  const kept = read.filter(keepLine);
  const text = normalizeCase(joinLines(kept.map((r) => r.text)), lang);
  const confidence = kept.length ? kept.reduce((a, r) => a + r.confidence * r.text.length, 0) / Math.max(1, kept.reduce((a, r) => a + r.text.length, 0)) : 0;
  return { text, confidence };
}


