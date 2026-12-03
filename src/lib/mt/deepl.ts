// DeepL con la clave del usuario (la gratuita da 500.000 caracteres al mes). DeepL no deja que un
// navegador le llame directamente (CORS): en la web hace falta un proxy propio; en la aplicación de
// escritorio no. Los textos de la página van como contexto, que ayuda y no se cobra.
import { deeplLang } from './langs.ts';
import { mtSettings } from './settings.svelte.ts';
import { MtError, type MtEngine } from './types.ts';

export const deeplEngine: MtEngine = {
  id: 'deepl',
  batch: 50,
  label: () => 'DeepL',
  async check() {
    if (!mtSettings.deepl.key.trim()) return { ok: false, why: 'Falta la clave de la API de DeepL (en Ajustes).' };
    return { ok: true };
  },
  async translate(req) {
    const s = mtSettings.deepl, key = s.key.trim();
    const base = s.proxy.trim().replace(/\/+$/, '') || (key.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com');
    let res: Response;
    try {
      res = await fetch(`${base}/v2/translate`, {
        method: 'POST', signal: req.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `DeepL-Auth-Key ${key}` },
        body: JSON.stringify({
          text: req.items.map((i) => i.text),
          source_lang: deeplLang(req.from, false), target_lang: deeplLang(req.to, true),
          context: req.items.map((i) => i.text).join('\n'),
          ...(s.formality !== 'default' ? { formality: `prefer_${s.formality}` } : {}),
        }),
      });
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      throw new MtError(s.proxy.trim()
        ? `No se ha podido conectar con el proxy ${s.proxy}.`
        : 'DeepL no deja que el navegador le llame directamente: pon la dirección de un proxy en Ajustes, o usa la aplicación de escritorio.');
    }
    if (res.status === 403) throw new MtError('DeepL no acepta la clave.');
    if (res.status === 456) throw new MtError('Se ha agotado la cuota de caracteres de DeepL de este mes.');
    if (!res.ok) throw new MtError(`DeepL ha respondido con un error (${res.status}).`);
    const data = await res.json() as { translations: { text: string }[] };
    return Object.fromEntries(req.items.map((it, k) => [it.id, data.translations[k]?.text?.trim() ?? '']).filter(([, t]) => t));
  },
};
