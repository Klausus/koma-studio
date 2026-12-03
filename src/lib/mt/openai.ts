// Servicios con la API de OpenAI (chat completions): OpenAI en la nube (o, cambiando la dirección,
// otro servicio compatible como OpenRouter) y la IA local (Ollama, LM Studio, llama.cpp), que hablan
// la misma API en el propio equipo.
import { cliCredential } from './cli.ts';
import { mtSettings } from './settings.svelte.ts';
import { parseResult, systemPrompt, userPrompt } from './prompt.ts';
import { MtError, type MtEngine, type MtRequest } from './types.ts';

const local = (url: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/.test(url);
const base = (url: string) => url.trim().replace(/\/+$/, '');

async function chat(url: string, key: string, model: string, req: MtRequest) {
  const body = (json: boolean) => JSON.stringify({
    model,
    messages: [{ role: 'system', content: systemPrompt(req.from, req.to) }, { role: 'user', content: userPrompt(req) }],
    ...(json ? { response_format: { type: 'json_object' } } : {}),
  });
  const send = (json: boolean) => fetch(`${base(url)}/chat/completions`, {
    method: 'POST', signal: req.signal, body: body(json),
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
  });
  let res: Response;
  try {
    res = await send(true);
    // Algunos servidores no conocen response_format: sin él, el JSON se pide en el texto.
    if (res.status === 400) res = await send(false);
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new MtError(local(url)
      ? `No se ha podido conectar con ${url}. ¿Está en marcha? Ollama necesita permitir esta página: arráncalo con OLLAMA_ORIGINS=${location.origin}.`
      : `No se ha podido conectar con ${url}.`);
  }
  if (res.status === 401 || res.status === 403) throw new MtError('El servicio no acepta la clave.');
  if (res.status === 404) throw new MtError(`El servicio no tiene el modelo «${model}».`);
  if (res.status === 429) throw new MtError('Demasiadas peticiones, o sin saldo: espera un poco o revisa tu cuenta.');
  if (!res.ok) throw new MtError(`El servicio ha respondido con un error (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const data = await res.json() as { choices?: { message?: { content?: string } }[] };
  return parseResult(data.choices?.[0]?.message?.content ?? '', req);
}

/** Modelos que ofrece un servicio (GET /models), para elegir sin tener que saber el nombre. */
export async function listModels(url: string, key = ''): Promise<string[]> {
  const res = await fetch(`${base(url)}/models`, { headers: key ? { Authorization: `Bearer ${key}` } : {} });
  if (!res.ok) throw new MtError(res.status === 401 ? 'El servicio no acepta la clave.' : `No se han podido leer los modelos (${res.status}).`);
  const data = await res.json() as { data?: { id: string }[] };
  return (data.data ?? []).map((m) => m.id).sort();
}

export const localEngine: MtEngine = {
  id: 'local',
  batch: 40,
  label: () => `${mtSettings.local.model || 'IA local'} (en este equipo)`,
  async check() {
    if (!mtSettings.local.url.trim()) return { ok: false, why: 'Falta la dirección del programa de IA local (en Ajustes).' };
    if (!mtSettings.local.model.trim()) return { ok: false, why: 'Falta elegir el modelo de la IA local (en Ajustes).' };
    return { ok: true };
  },
  translate: (req) => chat(mtSettings.local.url, '', mtSettings.local.model.trim(), req),
};

export const openaiEngine: MtEngine = {
  id: 'openai',
  batch: 40,
  label: () => `OpenAI (${mtSettings.openai.model || 'modelo'})`,
  async check() {
    const s = mtSettings.openai;
    if (s.auth === 'key' && !s.key.trim()) return { ok: false, why: 'Falta la clave de la API de OpenAI (en Ajustes).' };
    if (!s.model.trim()) return { ok: false, why: 'Falta elegir el modelo de OpenAI (en Ajustes).' };
    return { ok: true };
  },
  async translate(req) {
    const s = mtSettings.openai;
    const key = s.auth === 'cli' ? await cliCredential('openai') : s.key.trim();
    return chat(s.url || 'https://api.openai.com/v1', key, s.model.trim(), req);
  },
};
