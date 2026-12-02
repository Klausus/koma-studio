// Codificación PNG de los tramos nuevos de una tira (en segundo plano): con el mejor filtro por fila
// y en gris si la imagen lo es, ocupan casi lo mismo que los originales (el PNG del navegador, RGBA y
// poco comprimido, ocupa la mitad más).
import { encodePng } from 'koma-js';

export interface PngRequest { id: number; width: number; height: number; data: ArrayBuffer }
export interface PngResponse { id: number; png?: Uint8Array; error?: string }

self.onmessage = (ev: MessageEvent<PngRequest>) => {
  const { id, width, height } = ev.data;
  try {
    const data = new Uint8Array(ev.data.data);
    let gray = true;
    for (let i = 0; i < data.length; i += 4) if (data[i] !== data[i + 1] || data[i] !== data[i + 2]) { gray = false; break; }
    const png = encodePng({ width, height, data }, gray);
    (self as unknown as Worker).postMessage({ id, png } satisfies PngResponse, [png.buffer]);
  } catch (e) {
    (self as unknown as Worker).postMessage({ id, error: (e as Error).message } satisfies PngResponse);
  }
};
