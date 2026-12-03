// Google Cloud Translation (v2) con la clave del usuario: frase a frase, rápido. El texto sale hacia
// Google.
import { googleLang } from './langs.ts';
import { mtSettings } from './settings.svelte.ts';
import { MtError, type MtEngine } from './types.ts';

export const googleEngine: MtEngine = {
  id: 'google',
  batch: 100,
  label: () => 'Google Translate',
  async check() {
    if (!mtSettings.google.key.trim()) return { ok: false, why: 'Falta la clave de Google Cloud Translation (en Ajustes).' };
    return { ok: true };
  },
  async translate(req) {
    let res: Response;
    try {
      res = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(mtSettings.google.key.trim())}`, {
        method: 'POST', signal: req.signal, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: req.items.map((i) => i.text), source: googleLang(req.from), target: googleLang(req.to), format: 'text' }),
      });
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      throw new MtError('No se ha podido conectar con Google Translate.');
    }
    if (res.status === 400 || res.status === 403) throw new MtError(`Google no acepta la petición: ${((await res.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? res.status}`);
    if (!res.ok) throw new MtError(`Google ha respondido con un error (${res.status}).`);
    const data = await res.json() as { data: { translations: { translatedText: string }[] } };
    return Object.fromEntries(req.items.map((it, k) => [it.id, data.data.translations[k]?.translatedText?.trim() ?? '']).filter(([, t]) => t));
  },
};
