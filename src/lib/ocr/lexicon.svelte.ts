// Diccionario del OCR en español (opcional): si está activado, lo leído se revisa con el diccionario
// del país de la transcripción (Hunspell de LibreOffice) y la lista de palabras más usadas, que juntas
// dicen qué palabras existen y cuál es la corrección más probable (correct.ts).
import { readOcrFile } from './install.svelte.ts';
import { countryDict, DICT_FREQ, type DictPack } from './dictionaries.ts';
import { buildLexicon, isSpanish, type Lexicon } from 'koma-js';

const KEY = 'koma.ocr.dict';
function load(): boolean { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } }

export const dictSettings = $state({ enabled: load() });
export function setDictEnabled(v: boolean) {
  dictSettings.enabled = v;
  try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* sin almacenamiento */ }
}

/** Diccionarios para revisar un idioma (vacío si no es español o si la revisión está desactivada). */
export function dictPacksFor(lang: string | undefined): DictPack[] {
  return dictSettings.enabled && isSpanish(lang) ? [DICT_FREQ, countryDict(lang)] : [];
}

const cache = new Map<string, Promise<Lexicon>>();
/** Carga el diccionario de un idioma (una vez por país): unos 0,4 s y 80 MB de memoria. */
export function loadLexicon(lang: string | undefined): Promise<Lexicon> {
  const country = countryDict(lang);
  let p = cache.get(country.id);
  if (!p) {
    p = (async () => {
      const [aff, dic, freq] = await Promise.all([
        readOcrFile(country.files[0].path).then((r) => r.text()),
        readOcrFile(country.files[1].path).then((r) => r.text()),
        readOcrFile(DICT_FREQ.files[0].path).then((r) => r.text()),
      ]);
      // El léxico es el de koma-js (el mismo que usan koma ocr y el MCP).
      return buildLexicon({ aff, dic, freq });
    })();
    p.catch(() => cache.delete(country.id));
    cache.set(country.id, p);
  }
  return p;
}
