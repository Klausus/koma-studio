// Codificación de los tramos nuevos de una tira (en segundo plano), con los codificadores de koma-js:
// PNG con el mejor filtro por fila, la compresión máxima y en gris si la imagen lo es, y JPEG con las
// tablas y el submuestreo del original. Ocupan casi lo mismo que los originales (el PNG del navegador,
// RGBA y poco comprimido, ocupa la mitad más; su JPEG al 95 %, bastante más que el original).
import { encodeJpeg, encodePng, isGray, type JpegOptions } from 'koma-js';

export interface EncodeRequest { id: number; width: number; height: number; data: ArrayBuffer; jpeg?: JpegOptions }
export interface EncodeResponse { id: number; bytes?: Uint8Array; error?: string }

self.onmessage = (ev: MessageEvent<EncodeRequest>) => {
  const { id, width, height, jpeg } = ev.data;
  try {
    const px = { width, height, data: new Uint8Array(ev.data.data) };
    const bytes = jpeg ? encodeJpeg(px, jpeg) : encodePng(px, isGray(px), 9);
    (self as unknown as Worker).postMessage({ id, bytes } satisfies EncodeResponse, [bytes.buffer]);
  } catch (e) {
    (self as unknown as Worker).postMessage({ id, error: (e as Error).message } satisfies EncodeResponse);
  }
};
