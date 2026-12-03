// Diccionarios para revisar las palabras leídas por el OCR en español (opcional, se instalan como los
// idiomas). El catálogo es el de koma-js (DICTIONARIES: FrequencyWords y los Hunspell de LibreOffice
// por país, fijados por commit y huella); aquí, como paquetes que se instalan desde la aplicación
// (scripts/ocr-assets.ts los prepara en public/ocr/dict/).
import { DICT_COUNTRIES_ES, DICT_FREQ_ES, countryDictionary, type Dictionary } from 'koma-js';
import type { OcrPack } from './packs.ts';

export interface DictPack extends OcrPack {
  kind: 'freq' | 'hunspell';
  /** País (ISO 3166) del diccionario Hunspell. */
  region?: string;
  /** De dónde se descarga cada fichero (en el orden de `files`) y su huella. */
  urls: { url: string; sha256: string }[];
}

const HINT = {
  freq: 'Las 50.000 palabras más frecuentes en subtítulos (FrequencyWords, CC BY-SA 4.0): para elegir la corrección más probable.',
  hunspell: 'Hunspell de LibreOffice (RLA-ES): dice si una palabra existe, con sus conjugaciones y formas.',
};
const pack = (d: Dictionary): DictPack => ({
  id: d.id, kind: d.kind, ...(d.region ? { region: d.region } : {}), langs: [d.lang], label: d.label, hint: HINT[d.kind],
  files: d.files.map((f) => ({ path: `ocr/dict/${f.name}`, size: f.size, type: 'text/plain' })),
  urls: d.files.map((f) => ({ url: f.url, sha256: f.sha256 })),
});

export const DICT_FREQ: DictPack = pack(DICT_FREQ_ES);
export const DICT_COUNTRIES: DictPack[] = DICT_COUNTRIES_ES.map(pack);
export const DICTS: DictPack[] = [DICT_FREQ, ...DICT_COUNTRIES];

/** Diccionario del país de una etiqueta de idioma (es-MX → México; es-419 → México; es → España). */
export const countryDict = (lang: string | undefined): DictPack => DICT_COUNTRIES.find((d) => d.id === countryDictionary(lang).id)!;
