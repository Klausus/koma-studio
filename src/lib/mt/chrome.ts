// Traductor integrado de Chrome y Edge (Translator API): en el propio equipo, gratis y sin que el
// texto salga de él. Descarga un modelo por par de idiomas la primera vez. Solo en escritorio.
import { chromeLang } from './langs.ts';
import { forMt } from './casing.ts';
import { MtError, type MtEngine } from './types.ts';

type Availability = 'unavailable' | 'downloadable' | 'downloading' | 'available';
interface ChromeTranslator { translate(text: string, o?: { signal?: AbortSignal }): Promise<string>; destroy(): void }
interface TranslatorApi {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<Availability>;
  create(o: { sourceLanguage: string; targetLanguage: string; signal?: AbortSignal }): Promise<ChromeTranslator>;
}
const api = () => (globalThis as { Translator?: TranslatorApi }).Translator;

const cache = new Map<string, Promise<ChromeTranslator>>();
function translator(from: string, to: string, signal?: AbortSignal) {
  const key = `${from}>${to}`;
  let t = cache.get(key);
  if (!t) {
    t = api()!.create({ sourceLanguage: from, targetLanguage: to, signal });
    t.catch(() => cache.delete(key));
    cache.set(key, t);
  }
  return t;
}

export const chromeEngine: MtEngine = {
  id: 'chrome',
  batch: 4,
  label: () => 'Traductor de Chrome',
  async check(from, to) {
    if (!api()) return { ok: false, why: 'Este navegador no trae traductor integrado: solo Chrome y Edge de escritorio (versión 138 o posterior).' };
    const a = await api()!.availability({ sourceLanguage: chromeLang(from), targetLanguage: chromeLang(to) }).catch(() => 'unavailable' as const);
    if (a === 'unavailable') return { ok: false, why: `El traductor del navegador no sabe traducir de ${chromeLang(from)} a ${chromeLang(to)}.` };
    return { ok: true, download: a !== 'available' };
  },
  async translate(req) {
    if (!api()) throw new MtError('Este navegador no trae traductor integrado.');
    const t = await translator(chromeLang(req.from), chromeLang(req.to), req.signal);
    const out: Record<string, string> = {};
    for (const it of req.items) {
      req.signal?.throwIfAborted();
      const p = forMt(it.text, req.from, req.to);
      out[it.id] = p.back((await t.translate(p.text, { signal: req.signal })).trim());
    }
    return out;
  },
};
