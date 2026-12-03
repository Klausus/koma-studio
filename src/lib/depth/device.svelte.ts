// Dónde se calcula la profundidad en este equipo (D31). La elección es de koma-js (depth-device:
// qué admite el equipo, qué vía se elige y cuántas páginas a la vez); aquí se guarda lo que el usuario
// cambia en Ajustes y las GPU que fallaron, y se asocia cada vía a sus paquetes instalables.
import {
  chooseDepthBackend, depthBackends, depthWorkers, detectWebDepthDevice,
  type DepthBackend, type DepthDevice, type DepthMode,
} from 'koma-js';
import { DEPTH, DEPTH_F16, DEPTH_F32, RUNTIME, RUNTIME_GPU, type OcrPack } from '../ocr/packs.ts';

export type { DepthBackend, DepthMode };
export type DeviceInfo = DepthDevice;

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
  detecting ??= detectWebDepthDevice(navigator as Parameters<typeof detectWebDepthDevice>[0]).then((info) => { depthSettings.info = info; return info; });
  return detecting;
}

/** Vías que admite el equipo, de mejor a peor. */
export const available = (info: DeviceInfo): DepthBackend[] => depthBackends(info, depthSettings.badGpu);

/** La vía que se usa: la elegida en Ajustes si el equipo la admite, o la mejor disponible. */
export const chosen = (info: DeviceInfo): DepthBackend => chooseDepthBackend(info, depthSettings.mode, depthSettings.badGpu);

/** Páginas a la vez en la CPU (un worker por página). */
export const workersFor = (info: DeviceInfo): number => depthWorkers(info, depthSettings.workers);

/** Recuerda que esta GPU no sirve (falla o va demasiado lenta) para no volver a elegirla sola. */
export function markGpuBad(info: DeviceInfo, why: string) {
  if (!info.gpu) return;
  depthSettings.badGpu = { ...(depthSettings.badGpu ?? {}), [info.gpu.name]: why };
  if (depthSettings.mode.startsWith('gpu')) depthSettings.mode = 'auto';
  save();
}
export function forgetBadGpu() { depthSettings.badGpu = {}; save(); }
