// Lo que se pide a un modelo de lenguaje (Claude o compatible con OpenAI): traducir los textos de
// una página como un traductor de cómic, con lo anterior ya traducido como referencia, y devolverlos
// en JSON, uno por id.
import type { MtRequest, MtResult } from './types.ts';

const KIND: Record<string, string> = { speech: 'speech balloon', thought: 'thought balloon', shout: 'shout', whisper: 'whisper', caption: 'caption box', narration: 'narration', sfx: 'sound effect', sign: 'sign in the art', other: 'text' };

export function systemPrompt(from: string, to: string) {
  return [
    `You translate the lettering of comics, manga, manhwa and webtoons from ${from} into ${to}, as a professional comic translator would.`,
    'Keep each speaker\'s tone and register, and keep names, nicknames and recurring terms the same as in the earlier translations you are given.',
    'The texts of a page come in reading order, and a sentence often continues across consecutive balloons: translate each balloon on its own, but so that they read naturally one after another.',
    'Comic lettering is short: write only the translation, with no notes, explanations or quotation marks around it. Follow the punctuation conventions of the target language (for Spanish, opening ¡ and ¿).',
    'Sound effects: use the usual equivalent in the target language when there is one, otherwise keep them as they are.',
    'Return every id you are given exactly once.',
  ].join('\n');
}

export function userPrompt(req: MtRequest) {
  const body = {
    ...(req.about ? { about: req.about } : {}),
    ...(req.context?.length ? { earlier_translations: req.context.map((c) => ({ text: c.text, translation: c.translation })) } : {}),
    texts: req.items.map((it) => ({ id: it.id, type: KIND[it.kind ?? ''] ?? 'text', page: it.page + 1, ...(it.panel ? { panel: it.panel } : {}), text: it.text })),
  };
  return `Translate these texts. Reply with JSON: {"translations": [{"id": "...", "text": "..."}]}.\n\n${JSON.stringify(body, null, 1)}`;
}

/** Esquema de la respuesta (salida estructurada). */
export const RESULT_SCHEMA = {
  type: 'object',
  properties: { translations: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, text: { type: 'string' } }, required: ['id', 'text'], additionalProperties: false } } },
  required: ['translations'],
  additionalProperties: false,
};

/** Lee la respuesta: el JSON (aunque venga rodeado de texto o en un bloque de código). */
export function parseResult(text: string, req: MtRequest): MtResult {
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('la respuesta no trae las traducciones');
  const data = JSON.parse(text.slice(start, end + 1)) as { translations?: { id?: unknown; text?: unknown }[] } | Record<string, unknown>;
  const ids = new Set(req.items.map((i) => i.id));
  const out: MtResult = {};
  const list = Array.isArray((data as { translations?: unknown }).translations) ? (data as { translations: { id?: unknown; text?: unknown }[] }).translations : undefined;
  if (list) for (const t of list) { if (typeof t.id === 'string' && typeof t.text === 'string' && ids.has(t.id)) out[t.id] = t.text.trim(); }
  // Algunos modelos responden { "id": "texto" } directamente.
  else for (const [k, v] of Object.entries(data)) if (ids.has(k) && typeof v === 'string') out[k] = v.trim();
  return out;
}
