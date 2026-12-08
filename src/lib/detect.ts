// Detección de viñetas en el navegador: el propio navegador decodifica la imagen (JPEG, PNG, WebP,
// AVIF...) ya reducida y koma-js analiza los píxeles. En webtoon, la tira entera de una pasada.
import { analyseBubbles, assignPanels, detectPanels, StripDetector, type DetectedBubble, type InputFile, type Page, type Panel, type Pixels, type ReadingDirection } from 'koma-js';

/** Decodifica una imagen reducida a `maxWidth` de ancho (o a su tamaño, si es menor). */
export async function decodeImage(file: InputFile, maxWidth = 800): Promise<Pixels> {
  const bitmap = await createImageBitmap(new Blob([(await file.read()) as BlobPart]));
  const scale = Math.min(1, maxWidth / bitmap.width);
  const w = Math.max(1, Math.round(bitmap.width * scale)), h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const data = ctx.getImageData(0, 0, w, h).data;
  return { width: w, height: h, data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength) };
}

/** Viñetas de una página, con ids libres a partir del de la página. */
export async function detectPage(page: Page, file: InputFile, dir: ReadingDirection): Promise<Panel[]> {
  const shapes = detectPanels(await decodeImage(file), dir);
  return shapes.map((shape, i) => ({ id: `${page.id}-v${i + 1}`, shape }));
}

/**
 * Viñetas de toda una tira vertical (webtoon): los tramos se analizan seguidos, en streaming, y las
 * viñetas que cruzan de un tramo a otro se expresan con desbordamiento. Devuelve las páginas nuevas.
 */
export async function detectStrip(pages: Page[], fileOf: (p: Page) => InputFile | undefined, onProgress?: (done: number) => void, signal?: AbortSignal): Promise<{ pages: Page[]; warnings: string[] }> {
  const detector = new StripDetector();
  for (const [i, p] of pages.entries()) {
    if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError');
    const f = fileOf(p);
    if (!f) throw new Error(`Falta la imagen de la página ${i + 1}.`);
    detector.addSlice(await decodeImage(f, p.width));
    onProgress?.(i + 1);
  }
  const { panels, starts, heights } = detector.finish();
  const out = pages.map((p) => ({ ...p, panels: undefined as Panel[] | undefined }));
  const warnings: string[] = [];
  assignPanels(out, panels, starts, heights, warnings);
  return { pages: out, warnings };
}

/**
 * Bocadillos y cartelas de una página. `letterHeight` es la altura de letra del rotulado medida en
 * otras páginas del libro (ayuda en las que tienen poco texto); se devuelve la de esta, si se pudo medir.
 */
export async function detectTexts(file: InputFile, letterHeight?: number): Promise<{ bubbles: DetectedBubble[]; letterHeight?: number; px: Pixels }> {
  // Sin reducir en el navegador (su suavizado cambia el grosor de las letras): reduce koma-js, igual
  // que en Node, donde está ajustado el detector. Los píxeles sirven después para separar los bocadillos
  // pegados (combineTextDetections).
  const px = await decodeImage(file, 2400);
  return { ...analyseBubbles(px, letterHeight ? { letterHeight } : {}), px };
}
