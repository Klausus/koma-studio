// Dónde se calcula la profundidad en este equipo (D31): qué admite (GPU con WebGPU y media precisión,
// núcleos de la CPU), qué vía se elige por defecto y lo que el usuario cambie en Ajustes.
//
// Por defecto: GPU con fp16 si la GPU admite `shader-f16`, GPU con fp32 si no, y CPU con varias páginas
// a la vez si no hay GPU útil (sin WebGPU o con el adaptador emulado por software). Si una GPU falla o va
// más lenta que lo razonable, se recuerda y se pasa a la CPU. En la aplicación de escritorio (Tauri),
// el Neural Engine del Mac llegará como otra vía.
import { DEPTH, DEPTH_F16, DEPTH_F32, RUNTIME, RUNTIME_GPU, type OcrPack } from '../ocr/packs.ts';

export type DepthBackend = 'gpu-f16' | 'gpu-f32' | 'cpu';
export type DepthMode = 'auto' | DepthBackend;

export interface DeviceInfo {
  /** GPU con WebGPU (no la emulada por software), si la hay. */
  gpu?: { name: string; f16: boolean };
  /** Por qué no se puede usar la GPU, si no se puede. */
  gpuWhy?: string;
  cores: number;
  /** Memoria del equipo en GB, si el navegador la dice (Chrome, como mucho 8). */
  memory?: number;
}

export const BACKEND_LABEL: Record<DepthBackend, string> = {
  'gpu-f16': 'GPU, media precisión (fp16)',
  'gpu-f32': 'GPU, precisión completa (fp32)',
  cpu: 'CPU, varias páginas a la vez',
};

/** Motor y modelo que necesita cada vía. */
export const packsFor = (b: DepthBackend): OcrPack[] =>
  b === 'gpu-f16' ? [RUNTIME_GPU, DEPTH_F16] : b === 'gpu-f32' ? [RUNTIME_GPU, DEPTH_F32] : [RUNTIME, DEPTH];

const KEY = 'koma.depth';
interface Stored { mode: DepthMode; workers?: number; badGpu?: Record<string, string> }
function load(): Stored {
  try { return { mode: 'auto', ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { mode: 'auto' }; }
}

export const depthSettings = $state<Stored & { info?: DeviceInfo }>(load());

function save() {
  const { info: _, ...s } = $state.snapshot(depthSettings);
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sin almacenamiento */ }
}
export function setMode(m: DepthMode) { depthSettings.mode = m; save(); }
export function setWorkers(n: number | undefined) { depthSettings.workers = n; save(); }

let detecting: Promise<DeviceInfo> | undefined;
/** Mira qué tiene el equipo (una vez). */
export function detect(): Promise<DeviceInfo> {
  detecting ??= (async () => {
    const info: DeviceInfo = { cores: navigator.hardwareConcurrency || 2, memory: (navigator as { deviceMemory?: number }).deviceMemory };
    const gpu = (navigator as { gpu?: { requestAdapter(o?: object): Promise<GpuAdapter | null> } }).gpu;
    if (!gpu) info.gpuWhy = 'Este navegador no tiene WebGPU';
    else {
      try {
        const a = await gpu.requestAdapter({ powerPreference: 'high-performance' });
        if (!a) info.gpuWhy = 'No hay ninguna GPU disponible para WebGPU';
        else if (a.info?.isFallbackAdapter || a.isFallbackAdapter) info.gpuWhy = 'Solo hay una GPU emulada por software (más lenta que la CPU)';
        else {
          const i = a.info ?? {};
          const name = [i.vendor, i.architecture, i.device, i.description].filter(Boolean).join(' ').trim() || 'GPU';
          info.gpu = { name, f16: a.features.has('shader-f16') };
        }
      } catch (e) { info.gpuWhy = `WebGPU no funciona: ${(e as Error).message}`; }
    }
    depthSettings.info = info;
    return info;
  })();
  return detecting;
}
interface GpuAdapter { features: Set<string>; isFallbackAdapter?: boolean; info?: { vendor?: string; architecture?: string; device?: string; description?: string; isFallbackAdapter?: boolean } }

/** Vías que admite el equipo, de mejor a peor. */
export function available(info: DeviceInfo): DepthBackend[] {
  const out: DepthBackend[] = [];
  if (info.gpu && !depthSettings.badGpu?.[info.gpu.name]) {
    if (info.gpu.f16) out.push('gpu-f16');
    out.push('gpu-f32');
  }
  out.push('cpu');
  return out;
}

/** La vía que se usa: la elegida en Ajustes si el equipo la admite, o la mejor disponible. */
export function chosen(info: DeviceInfo): DepthBackend {
  const list = available(info);
  return depthSettings.mode !== 'auto' && list.includes(depthSettings.mode) ? depthSettings.mode : list[0];
}

/**
 * Páginas a la vez en la CPU: un worker de un hilo por página (no hace falta el aislamiento
 * COOP/COEP de los hilos). Por defecto, los núcleos menos dos, entre 1 y 4, y como mucho 2 si el
 * equipo tiene poca memoria (cada worker ocupa unos 250 MB).
 */
export function workersFor(info: DeviceInfo): number {
  if (depthSettings.workers) return Math.max(1, Math.min(info.cores, depthSettings.workers));
  const byCores = Math.max(1, Math.min(4, info.cores - 2));
  return info.memory !== undefined && info.memory <= 4 ? Math.min(2, byCores) : byCores;
}

/** Recuerda que esta GPU no sirve (falla o va demasiado lenta) para no volver a elegirla sola. */
export function markGpuBad(info: DeviceInfo, why: string) {
  if (!info.gpu) return;
  depthSettings.badGpu = { ...(depthSettings.badGpu ?? {}), [info.gpu.name]: why };
  if (depthSettings.mode.startsWith('gpu')) depthSettings.mode = 'auto';
  save();
}
export function forgetBadGpu() { depthSettings.badGpu = {}; save(); }
