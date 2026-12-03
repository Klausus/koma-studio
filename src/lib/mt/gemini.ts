// Gemini (Google) con la clave de la API de Google AI Studio, o con la sesión de la CLI de
// Antigravity en la aplicación de escritorio. Recibe la página entera y lo ya traducido, como Claude.
import { cliCredential } from './cli.ts';
import { mtSettings } from './settings.svelte.ts';
import { parseResult, systemPrompt, userPrompt } from './prompt.ts';
import { MtError, type MtEngine } from './types.ts';

const API = 'https://generativelanguage.googleapis.com/v1beta';

/** Modelos de Gemini que generan texto, para elegir. */
export async function listGeminiModels(key: string): Promise<string[]> {
  const res = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
  if (!res.ok) throw new MtError(res.status === 400 || res.status === 403 ? 'Google no acepta la clave.' : `No se han podido leer los modelos (${res.status}).`);
  const data = await res.json() as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  return (data.models ?? []).filter((m) => m.supportedGenerationMethods?.includes('generateContent')).map((m) => m.name.replace(/^models\//, '')).sort();
}

export const geminiEngine: MtEngine = {
  id: 'gemini',
  batch: 60,
  label: () => `Gemini (${mtSettings.gemini.model || 'modelo'})`,
  async check() {
    const s = mtSettings.gemini;
    if (s.auth === 'key' && !s.key.trim()) return { ok: false, why: 'Falta la clave de la API de Gemini (en Ajustes).' };
    if (!s.model.trim()) return { ok: false, why: 'Falta elegir el modelo de Gemini (en Ajustes).' };
    return { ok: true };
  },
  async translate(req) {
    const s = mtSettings.gemini;
    const key = s.auth === 'cli' ? await cliCredential('gemini') : s.key.trim();
    let res: Response;
    try {
      res = await fetch(`${API}/models/${encodeURIComponent(s.model.trim())}:generateContent`, {
        method: 'POST', signal: req.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt(req.from, req.to) }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt(req) }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      throw new MtError('No se ha podido conectar con Gemini.');
    }
    if (res.status === 400 || res.status === 403) throw new MtError(`Gemini no acepta la petición: ${((await res.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? res.status}`);
    if (res.status === 404) throw new MtError(`Gemini no tiene el modelo «${s.model}».`);
    if (res.status === 429) throw new MtError('Demasiadas peticiones a Gemini, o sin cuota: espera un poco.');
    if (!res.ok) throw new MtError(`Gemini ha respondido con un error (${res.status}).`);
    const data = await res.json() as { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[] };
    const c = data.candidates?.[0];
    if (!c?.content) throw new MtError(c?.finishReason === 'SAFETY' ? 'Gemini no ha querido traducir estos textos.' : 'Gemini no ha devuelto nada.');
    return parseResult((c.content.parts ?? []).map((p) => p.text ?? '').join(''), req);
  },
};
