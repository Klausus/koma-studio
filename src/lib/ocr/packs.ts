// Paquetes de OCR que se pueden instalar: el motor (ONNX Runtime) y un modelo de reconocimiento
// PP-OCRv5 por alfabeto. Son los modelos ONNX oficiales de PaddlePaddle (Apache-2.0), fijados por
// commit y huella. scripts/ocr-assets.ts los prepara en public/ocr/ y la aplicación los instala
// (descarga desde sí misma a la caché del navegador) cuando hacen falta.
// Este fichero lo usa también el script con Node: solo datos, sin dependencias.

export interface OcrFile { path: string; size: number; type: string }
export interface OcrPack {
  id: string;
  label: string;
  hint: string;
  /** Idiomas (subetiqueta principal de BCP 47) que reconoce. */
  langs: string[];
  files: OcrFile[];
  /** Origen del modelo (para el script). `file`: ruta dentro del repositorio, si no es la del OCR. */
  source?: { repo: string; revision: string; sha256: string; file?: string };
}

export const ORT_VERSION = '1.31.1';

export const RUNTIME: OcrPack = {
  id: 'runtime',
  label: 'Motor de reconocimiento',
  hint: `ONNX Runtime ${ORT_VERSION}: ejecuta los modelos en tu equipo. Lo necesitan todos los idiomas.`,
  langs: [],
  files: [
    { path: 'ocr/ort/ort-wasm-simd-threaded.wasm', size: 14_848_852, type: 'application/wasm' },
    { path: 'ocr/ort/ort-wasm-simd-threaded.mjs', size: 24_738, type: 'text/javascript' },
  ],
};

const model = (id: string, size: number, repo: string, revision: string, sha256: string): Pick<OcrPack, 'files' | 'source'> => ({
  files: [
    { path: `ocr/${id}/model.onnx`, size, type: 'application/octet-stream' },
    { path: `ocr/${id}/chars.json`, size: 0, type: 'application/json' },
  ],
  source: { repo, revision, sha256 },
});

export const MODELS: OcrPack[] = [
  {
    id: 'latin', label: 'Alfabeto latino', hint: 'Español, inglés, francés, italiano, portugués, catalán, alemán y el resto de lenguas de alfabeto latino.',
    langs: ['es', 'en', 'fr', 'it', 'pt', 'ca', 'gl', 'eu', 'de', 'nl', 'pl', 'ro', 'cs', 'sk', 'sl', 'hr', 'bs', 'hu', 'sv', 'da', 'no', 'nb', 'nn', 'fi', 'et', 'lv', 'lt', 'tr', 'id', 'ms', 'tl', 'la', 'af', 'sq', 'is', 'ga', 'cy', 'mt', 'oc', 'sw'],
    ...model('latin', 8_042_023, 'PaddlePaddle/latin_PP-OCRv5_mobile_rec_onnx', '89d3a50e2c27e2e7cceeab0e944c25c807d5db4f', '7888113072263cb471b93f66dd5e2ad70548dc526fa1ace760d0d973dd121498'),
  },
  {
    id: 'cjk', label: 'Chino y japonés', hint: 'Chino (simplificado y tradicional) y japonés escrito en horizontal. Para manga en vertical hará falta manga-ocr.',
    langs: ['zh', 'ja'],
    ...model('cjk', 16_534_782, 'PaddlePaddle/PP-OCRv5_mobile_rec_onnx', 'ed152b8b495f84de93cda5709d768548a9127622', 'da72dc72ca4dc220df0dfde68c1dedc31c58d3e76a25871122e5056227d50092'),
  },
  {
    id: 'korean', label: 'Coreano', hint: 'Hangul (manhwa).',
    langs: ['ko'],
    ...model('korean', 13_418_787, 'PaddlePaddle/korean_PP-OCRv5_mobile_rec_onnx', '5c6f574b8e2230adf4287b33e736d71b9fabd28e', '92f0b7785e64fc9090106a241cf4c1eb97472824558272751b88a2a4476d3a08'),
  },
  {
    id: 'cyrillic', label: 'Alfabeto cirílico', hint: 'Ruso, ucraniano, búlgaro, serbio y otras lenguas de alfabeto cirílico.',
    langs: ['ru', 'uk', 'be', 'bg', 'sr', 'mk', 'kk', 'ky', 'mn', 'tg'],
    ...model('cyrillic', 8_048_799, 'PaddlePaddle/cyrillic_PP-OCRv5_mobile_rec_onnx', '2cef88145434beb8afa9dd82d77d799eb1ad7b29', '5371ee1ddaa7983cc62d0818d99e982b6804638c85e4f960d59a574094e172e5'),
  },
];

/**
 * Profundidad para el paralaje (extensión depth, spec §10.1): Depth Anything V2 Small (Apache-2.0),
 * la versión cuantizada a int8 de onnx-community (da mapas prácticamente iguales a la completa, que
 * pesa 99 MB). Usa el mismo motor que el OCR.
 */
export const DEPTH: OcrPack = {
  id: 'depth',
  label: 'Profundidad (paralaje)',
  hint: 'Depth Anything V2 Small: calcula la profundidad de cada viñeta para el efecto de paralaje al leer.',
  langs: [],
  files: [{ path: 'ocr/depth/model.onnx', size: 27_258_801, type: 'application/octet-stream' }],
  source: {
    repo: 'onnx-community/depth-anything-v2-small', revision: '4472b7362082ad9968fee890ca0f1e5aca36b93d',
    sha256: 'fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d', file: 'onnx/model_quantized.onnx',
  },
};

/** Modelo para un idioma (etiqueta BCP 47). */
export function modelFor(lang: string | undefined): OcrPack | undefined {
  const primary = lang?.toLowerCase().split('-')[0];
  return primary ? MODELS.find((m) => m.langs.includes(primary)) : undefined;
}

export const packSize = (p: OcrPack) => p.files.reduce((n, f) => n + f.size, 0);
