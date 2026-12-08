// Preparación automática de las páginas al terminar el asistente: qué se puede hacer en todo el cómic
// (viñetas, textos, OCR, profundidad), cuánto tardaría aproximadamente en este equipo y lo medido de
// verdad cada vez, para afinar la siguiente estimación.
//
// Se cuenta en «páginas normales»: un tramo alto de webtoon equivale a varias (alto / ancho / 1,45, lo
// que mide una página de cómic). Los tiempos por página parten de lo medido en un Mac con A18 Pro
// (D36–D40) y se sustituyen por los de este equipo en cuanto se mide una vez.
import type { Page } from 'koma-js';
import type { OcrPack } from './ocr/packs.ts';

export type PrepareTask = 'panels' | 'texts' | 'ocr' | 'depth';
export const TASK_ORDER: PrepareTask[] = ['panels', 'texts', 'ocr', 'depth'];

const KEY = 'koma.prepare.ms';
type Times = Partial<Record<string, number>>;
function load(): Times { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } }
export const measured = $state<Times>(load());

/** Milisegundos por página normal, por tarea y vía (los de la CPU, por página y worker). */
const DEFAULT_MS: Record<string, number> = {
  panels: 150, texts: 250, 'texts+model-gpu': 450, 'texts+model-cpu': 1000,
  ocr: 6000, 'depth-gpu': 2000, 'depth-cpu': 11500,
};

/** Equivalente en páginas normales de una página (los tramos altos de webtoon cuentan por varias). */
export const pageUnits = (p: Pick<Page, 'width' | 'height'>) => Math.max(1, p.height / p.width / 1.45);

export interface Estimate { ms: number; measured: boolean }
/** Tiempo aproximado de una tarea para esas páginas. `key`: la vía (p. ej. «depth-gpu»); `parallel`: workers a la vez. */
export function estimate(key: string, pages: Pick<Page, 'width' | 'height'>[], parallel = 1): Estimate {
  const units = pages.reduce((n, p) => n + pageUnits(p), 0);
  const per = measured[key] ?? DEFAULT_MS[key] ?? 1000;
  return { ms: (units * per) / Math.max(1, parallel), measured: measured[key] !== undefined };
}

/** Guarda lo medido (media con lo anterior, para que una vez rara no lo cambie todo). */
export function record(key: string, ms: number, pages: Pick<Page, 'width' | 'height'>[], parallel = 1) {
  const units = pages.reduce((n, p) => n + pageUnits(p), 0);
  if (!units || ms <= 0) return;
  const per = (ms * Math.max(1, parallel)) / units;
  measured[key] = Math.round(measured[key] === undefined ? per : measured[key]! * 0.5 + per * 0.5);
  try { localStorage.setItem(KEY, JSON.stringify($state.snapshot(measured))); } catch { /* sin almacenamiento */ }
}

/** «unos 40 s», «unos 3 min», «1 h 10 min». */
export function duration(ms: number): string {
  const s = Math.max(1, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

export interface TaskInfo {
  id: PrepareTask; label: string; hint: string;
  /** Páginas en que se haría. */
  pages: number;
  estimate: Estimate;
  /** Qué falta instalar para hacerla. */
  needs: OcrPack[];
  /** Si no se puede, por qué. */
  unavailable?: string;
  recommended: boolean;
}
export interface StepState { id: PrepareTask; status: 'pending' | 'running' | 'done' | 'stopped' | 'error'; note?: string }
