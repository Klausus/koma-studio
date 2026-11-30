// URLs de las imágenes de página, creadas bajo demanda (solo se lee la imagen cuando se muestra) y
// liberadas al cerrar el cómic.
import type { InputFile } from 'koma-js';

const urls = new Map<string, Promise<string>>();

export function imageUrl(file: InputFile | undefined): Promise<string> | undefined {
  if (!file) return undefined;
  let p = urls.get(file.name);
  if (!p) {
    p = file.read().then((bytes) => URL.createObjectURL(new Blob([bytes as BlobPart])));
    urls.set(file.name, p);
  }
  return p;
}

export async function releaseImages(): Promise<void> {
  const all = [...urls.values()];
  urls.clear();
  for (const p of all) URL.revokeObjectURL(await p.catch(() => ''));
}
