// Detección de texto con el modelo (PP-OCRv5 det) desde el editor: un worker en la GPU (WebGPU) o en la
// CPU. En «automático» se usa lo más rápido de este equipo: la primera vez se mide (con lo que esté
// instalado) y se recuerda; con un modelo tan pequeño la GPU no siempre gana. Lo que se elige en Ajustes
// y lo medido se guardan en el navegador.
import type { InputFile, TextBox } from 'koma-js';
import { ocr, readOcrFile } from '../ocr/install.svelte.ts';
import { RUNTIME, RUNTIME_GPU, TEXT_DET, type OcrPack } from '../ocr/packs.ts';
import type { DetRequest, DetResponse } from './worker.ts';

export type DetMode = 'auto' | 'gpu' | 'cpu';
export type DetBackend = 'gpu' | 'cpu';

const KEY = 'koma.textdet';
interface Stored { mode: DetMode; measured?: { key: string; cpu?: number; gpu?: number } }
function load(): Stored {
  try { return { mode: 'auto', ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { mode: 'auto' }; }
}
export const detSettings = $state<Stored>(load());
function save() { try { localStorage.setItem(KEY, JSON.stringify($state.snapshot(detSettings))); } catch { /* sin almacenamiento */ } }
export function setDetMode(m: DetMode) { detSettings.mode = m; save(); }

/** ¿Hay WebGPU en este navegador? (y qué GPU, para saber si lo medido sigue valiendo). */
let gpuInfo: Promise<string | undefined> | undefined;
export function webgpu(): Promise<string | undefined> {
  gpuInfo ??= (async () => {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<{ info?: { vendor?: string; architecture?: string } } | null> } }).gpu;
    const a = await gpu?.requestAdapter().catch(() => null);
    // Firefox no dice el fabricante ni la arquitectura (privacidad): la GPU está aunque no tenga nombre.
    return a ? [...new Set([a.info?.vendor, a.info?.architecture].filter(Boolean))].join(' ') || 'WebGPU' : undefined;
  })();
  return gpuInfo;
}

/** Lo que hace falta instalar para detectar con el modelo (el motor de la CPU y el modelo). */
export const detPacks = (): OcrPack[] => [RUNTIME, TEXT_DET];
export const detInstalled = () => ocr.installed[RUNTIME.id] && ocr.installed[TEXT_DET.id];

interface Slot { worker: Worker; ready: Promise<void>; jobs: Map<number, (m: DetResponse) => void> }
let pool: { backend: DetBackend; slot: Slot } | undefined;
let nextId = 1;

async function spawn(backend: DetBackend): Promise<Slot> {
  const runtime = backend === 'gpu' ? RUNTIME_GPU : RUNTIME;
  const [wasm, model] = await Promise.all([
    readOcrFile(runtime.files.find((f) => f.path.endsWith('.wasm'))!.path).then((r) => r.arrayBuffer()),
    readOcrFile(TEXT_DET.files[0].path).then((r) => r.arrayBuffer()),
  ]);
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'koma-textdet' });
  const jobs = new Map<number, (m: DetResponse) => void>();
  const ready = new Promise<void>((resolve, reject) => {
    worker.onmessage = (ev: MessageEvent<DetResponse>) => {
      const m = ev.data;
      if (m.type === 'ready') { resolve(); return; }
      if (m.type === 'error' && m.id === undefined) { reject(new Error(m.message)); return; }
      const job = 'id' in m && m.id !== undefined ? jobs.get(m.id) : undefined;
      if (job) { jobs.delete(m.id!); job(m); }
    };
    worker.onerror = (e) => reject(new Error(e.message || 'la detección de texto ha fallado'));
  });
  worker.postMessage({ type: 'init', gpu: backend === 'gpu', wasm, model, wasmPaths: new URL('ocr/ort/', document.baseURI).href } satisfies DetRequest, [wasm, model]);
  return { worker, ready, jobs };
}
type Job = { type: 'page'; image: Uint8Array } | { type: 'bench' };
function ask(slot: Slot, msg: Job, transfer: Transferable[] = []): Promise<DetResponse> {
  const id = nextId++;
  return new Promise((resolve) => { slot.jobs.set(id, resolve); slot.worker.postMessage({ ...msg, id } as DetRequest, transfer); });
}
async function use(backend: DetBackend) {
  if (pool?.backend === backend) return pool.slot;
  stopDet();
  const slot = await spawn(backend);
  try { await slot.ready; } catch (e) { slot.worker.terminate(); throw e; }
  pool = { backend, slot };
  return slot;
}
export function stopDet() { pool?.slot.worker.terminate(); pool = undefined; }

/** Mide la GPU (si hay WebGPU y su motor está instalado) y la CPU, y lo recuerda. */
export async function measure(): Promise<NonNullable<Stored['measured']>> {
  const gpu = await webgpu();
  const key = `${gpu ?? 'sin-gpu'}|${navigator.hardwareConcurrency}`;
  const out: NonNullable<Stored['measured']> = { key };
  for (const b of ['cpu', 'gpu'] as DetBackend[]) {
    if (b === 'gpu' && (!gpu || !ocr.installed[RUNTIME_GPU.id])) continue;
    try {
      const slot = await use(b);
      const r = await ask(slot, { type: 'bench' });
      if (r.type === 'bench') out[b] = Math.round(r.ms);
    } catch { /* esa vía no sirve aquí */ }
  }
  detSettings.measured = out;
  save();
  return out;
}

/** Dónde se detecta: lo elegido en Ajustes (si se puede) o, en automático, lo más rápido medido. */
export async function chosenDet(): Promise<{ backend: DetBackend; why: string }> {
  const gpu = await webgpu();
  const gpuOk = !!gpu && ocr.installed[RUNTIME_GPU.id];
  if (detSettings.mode === 'cpu') return { backend: 'cpu', why: 'elegido en Ajustes' };
  if (detSettings.mode === 'gpu') return gpuOk ? { backend: 'gpu', why: 'elegido en Ajustes' } : { backend: 'cpu', why: gpu ? 'falta el motor de la GPU' : 'este navegador no tiene WebGPU' };
  if (!gpuOk) return { backend: 'cpu', why: gpu ? 'el motor de la GPU no está instalado' : 'sin WebGPU' };
  const key = `${gpu}|${navigator.hardwareConcurrency}`;
  const m = detSettings.measured?.key === key ? detSettings.measured : await measure();
  const backend: DetBackend = m.gpu !== undefined && (m.cpu === undefined || m.gpu < m.cpu) ? 'gpu' : 'cpu';
  return { backend, why: `lo más rápido en este equipo (GPU ${m.gpu ?? '—'} ms, CPU ${m.cpu ?? '—'} ms por página)` };
}

/** Líneas de texto de una página (en fracción de la página) y su tamaño en píxeles. Si la GPU falla, la CPU. */
export async function detectLines(file: InputFile, backend: DetBackend): Promise<{ lines: TextBox[]; width: number; height: number; backend: DetBackend }> {
  const run = async (b: DetBackend) => {
    const slot = await use(b);
    const image = (await file.read()).slice();
    const r = await ask(slot, { type: 'page', image }, [image.buffer]);
    if (r.type === 'error') throw new Error(r.message);
    if (r.type !== 'page') throw new Error('respuesta inesperada');
    return { lines: r.lines, width: r.width, height: r.height, backend: b };
  };
  try { return await run(backend); } catch (e) {
    if (backend === 'cpu') throw e;
    stopDet();
    return run('cpu');
  }
}
