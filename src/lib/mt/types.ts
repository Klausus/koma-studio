// Traducción automática (sugerencias al traducir): lo que se pide a un motor y lo que devuelve.

/** Un texto que traducir, con lo que ayuda a entenderlo (tipo de texto, página, viñeta). */
export interface MtItem { id: string; text: string; kind?: string; page: number; panel?: number }

export interface MtRequest {
  /** Idiomas BCP 47 (los del cómic: «ja», «es-ES», «zh-Hant»…). */
  from: string;
  to: string;
  items: MtItem[];
  /** Lo anterior ya traducido (para que el tono y los nombres sigan igual). Solo lo usan los LLM. */
  context?: { text: string; translation: string; kind?: string }[];
  /** Título de la obra, sentido de lectura…: ayuda a un LLM. */
  about?: string;
  signal?: AbortSignal;
}

/** Traducciones por id. Las que falten no se pudieron traducir. */
export type MtResult = Record<string, string>;

export type EngineId = 'chrome' | 'bergamot' | 'local' | 'openai' | 'claude' | 'gemini' | 'deepl' | 'google';

export interface MtEngine {
  id: EngineId;
  /** Nombre para mostrar y para anotar de dónde salió la sugerencia. */
  label(): string;
  /** ¿Se puede usar con estos idiomas en este equipo? Si no, el motivo. */
  check(from: string, to: string): Promise<{ ok: true; download?: boolean } | { ok: false; why: string; install?: import('../ocr/packs.ts').OcrPack[] }>;
  translate(req: MtRequest): Promise<MtResult>;
  /** Cuántos textos se piden de una vez (los LLM, la página entera). */
  batch: number;
}

export class MtError extends Error {}
