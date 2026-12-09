// Paquetes de OCR que se pueden instalar: el motor (ONNX Runtime) y un modelo de reconocimiento
// PP-OCRv5 por alfabeto. Son los modelos ONNX oficiales de PaddlePaddle (Apache-2.0), fijados por
// commit y huella. scripts/ocr-assets.ts los prepara en public/ocr/ y la aplicación los instala
// (descarga desde sí misma a la caché del navegador) cuando hacen falta.
// Este fichero lo usa también el script con Node: solo datos (y los modelos de profundidad de koma-js).
import { depthModel, TEXT_DET_MODEL, type DepthPrecision } from 'koma-js';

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
  label: 'Motor para la CPU',
  hint: `ONNX Runtime ${ORT_VERSION}: ejecuta los modelos en el procesador de tu equipo. Lo necesitan todos los idiomas del OCR y la profundidad en la CPU.`,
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

/** Motor de ONNX Runtime para la GPU (WebGPU): lo usa la profundidad cuando se calcula en la GPU. */
export const RUNTIME_GPU: OcrPack = {
  id: 'runtime-gpu',
  label: 'Motor para la GPU (WebGPU)',
  hint: `ONNX Runtime ${ORT_VERSION} con WebGPU: calcula en la tarjeta gráfica, unas 10 veces más deprisa que en la CPU.`,
  langs: [],
  files: [
    { path: 'ocr/ort/ort-wasm-simd-threaded.asyncify.wasm', size: 28_747_738, type: 'application/wasm' },
    { path: 'ocr/ort/ort-wasm-simd-threaded.asyncify.mjs', size: 53_457, type: 'text/javascript' },
  ],
};

/**
 * Profundidad para el paralaje (extensión depth, spec §10.1, D31): los modelos de koma-js
 * (DEPTH_MODELS, Depth Anything V2 Small de onnx-community, Apache-2.0), en tres versiones según dónde
 * se calcula: int8 para la CPU, fp16 para las GPU que admiten `shader-f16` (mismo resultado que fp32) y
 * fp32 para las que no.
 */
const depthPack = (id: string, precision: DepthPrecision, label: string, hint: string): OcrPack => {
  const m = depthModel(precision);
  return {
    id, label, hint, langs: [],
    files: [{ path: `ocr/${id}/model.onnx`, size: m.size, type: 'application/octet-stream' }],
    source: { repo: m.repo, revision: m.revision, sha256: m.sha256, file: m.file },
  };
};
export const DEPTH = depthPack('depth', 'int8', 'Profundidad para la CPU (int8)', 'Para calcular en el procesador, varias páginas a la vez.');
export const DEPTH_F16 = depthPack('depth-f16', 'fp16', 'Profundidad para la GPU (fp16)', 'Para tarjetas gráficas con media precisión (la mayoría de las recientes y todos los Mac con Apple Silicon).');
export const DEPTH_F32 = depthPack('depth-f32', 'fp32', 'Profundidad para la GPU (fp32)', 'Para tarjetas gráficas sin media precisión.');
export const DEPTH_MODELS = [DEPTH_F16, DEPTH_F32, DEPTH];

/**
 * Detección de texto (PP-OCRv5 mobile det de PaddlePaddle, Apache-2.0, el TEXT_DET_MODEL de koma-js):
 * encuentra el texto de la página con cualquier fondo (cartelas oscuras, texto suelto, onomatopeyas) y
 * descarta los «bocadillos» sin texto. Sirve para todos los idiomas.
 */
export const TEXT_DET: OcrPack = {
  id: 'det', label: 'Detección de texto',
  hint: 'Encuentra también cartelas oscuras, texto suelto sobre el dibujo y onomatopeyas, y no marca caras como bocadillos. Para todos los idiomas.',
  langs: [],
  files: [{ path: 'ocr/det/model.onnx', size: TEXT_DET_MODEL.size, type: 'application/octet-stream' }],
  source: { repo: TEXT_DET_MODEL.repo, revision: TEXT_DET_MODEL.revision, sha256: TEXT_DET_MODEL.sha256, file: 'inference.onnx' },
};

/**
 * Detección de la cara (UltraFace RFB-320, del ONNX Model Zoo, Apache-2.0): para mover el paralaje
 * con la cabeza, mirando por la cámara. Las imágenes de la cámara se analizan en el equipo y no se
 * guardan ni se envían a ningún sitio.
 */
export const FACE: OcrPack = {
  id: 'face', label: 'Seguimiento de la cara',
  hint: 'Mueve el efecto de profundidad con la cabeza, mirando por la cámara. La imagen de la cámara se analiza en tu equipo: no se guarda ni sale de él.',
  langs: [],
  files: [{ path: 'ocr/face/model.onnx', size: 1_270_727, type: 'application/octet-stream' }],
  source: { repo: 'onnxmodelzoo/version-RFB-320', revision: '6fd293d22b523ec88959f104b8eef5395e3adfbc', sha256: '34cd7e60aeff28744c657de7a3dc64e872d506741de66987f3426f2b79f88017', file: 'version-RFB-320.onnx' },
};

/** Modelo para un idioma (etiqueta BCP 47). */
export function modelFor(lang: string | undefined): OcrPack | undefined {
  const primary = lang?.toLowerCase().split('-')[0];
  return primary ? MODELS.find((m) => m.langs.includes(primary)) : undefined;
}

export const packSize = (p: OcrPack) => p.files.reduce((n, f) => n + f.size, 0);
