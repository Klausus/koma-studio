// Paquetes de la traducción en el equipo con Firefox Translations (Bergamot, de Mozilla; MPL-2.0):
// el motor (WebAssembly, de @browsermt/bergamot-translator, servido por la propia aplicación) y un
// modelo por sentido de traducción, que se descarga del almacén público de Mozilla. Se instalan como
// los del OCR (caché del navegador) y funcionan sin conexión.
import type { OcrPack } from '../ocr/packs.ts';
import { BERGAMOT_BASE, BERGAMOT_MODELS, type BergamotModel } from './bergamot-models.ts';

export const BERGAMOT_RUNTIME: OcrPack = {
  id: 'bergamot',
  label: 'Motor de traducción (Bergamot)',
  hint: 'Firefox Translations, de Mozilla: traduce en tu equipo, en cualquier navegador y sin conexión. Lo necesitan todos los idiomas de traducción.',
  langs: [],
  files: [
    { path: 'ocr/bergamot/translator-worker.js', size: 17_191, type: 'text/javascript' },
    { path: 'ocr/bergamot/bergamot-translator-worker.js', size: 80_474, type: 'text/javascript' },
    { path: 'ocr/bergamot/bergamot-translator-worker.wasm', size: 5_174_294, type: 'application/wasm' },
  ],
};

const names = (() => { try { return new Intl.DisplayNames(['es'], { type: 'language' }); } catch { return undefined; } })();
/** Nombre de un idioma de Mozilla («zh_hant» → «chino tradicional»). */
export function bergamotLangName(code: string) {
  if (code === 'zh_hant') return 'Chino tradicional';
  if (code === 'zh') return 'Chino simplificado';
  if (code === 'hbs') return 'Serbocroata';
  const n = names?.of(code) ?? code;
  return n[0].toLocaleUpperCase('es') + n.slice(1);
}

export const mtPackId = (pair: string) => `mt-${pair}`;
const packOf = (m: BergamotModel): OcrPack => ({
  id: mtPackId(m.pair),
  label: `${bergamotLangName(m.from)} → ${bergamotLangName(m.to)}`,
  hint: `Modelo de Firefox Translations (${m.arch}).`,
  langs: [m.from, m.to],
  files: m.files.map((f) => ({ path: `${BERGAMOT_BASE}/${f.path}`, size: f.size, type: 'application/gzip' })),
});
export const MT_PACKS: OcrPack[] = BERGAMOT_MODELS.map(packOf);
export const mtPack = (pair: string) => MT_PACKS.find((p) => p.id === mtPackId(pair));

/** Código de Mozilla para una etiqueta BCP 47 (chino tradicional: «zh_hant»). */
export function bergamotLang(tag: string) {
  const [lang, ...rest] = tag.split('-');
  const l = lang.toLowerCase();
  if (l === 'zh' && rest.some((p) => /^(hant|tw|hk|mo)$/i.test(p))) return 'zh_hant';
  return l;
}

/** Idiomas que se pueden instalar (con el inglés en los dos sentidos o en uno). */
export const BERGAMOT_LANGS = [...new Set(BERGAMOT_MODELS.flatMap((m) => [m.from, m.to]))].filter((l) => l !== 'en')
  .sort((a, b) => bergamotLangName(a).localeCompare(bergamotLangName(b), 'es'));

/** Modelos para traducir de un idioma a otro: directo si uno es el inglés; si no, pasando por él. */
export function bergamotRoute(fromTag: string, toTag: string): BergamotModel[] | undefined {
  const from = bergamotLang(fromTag), to = bergamotLang(toTag);
  const find = (f: string, t: string) => BERGAMOT_MODELS.find((m) => m.from === f && m.to === t);
  if (from === to) return undefined;
  if (from === 'en' || to === 'en') { const m = find(from, to); return m ? [m] : undefined; }
  const a = find(from, 'en'), b = find('en', to);
  return a && b ? [a, b] : undefined;
}
