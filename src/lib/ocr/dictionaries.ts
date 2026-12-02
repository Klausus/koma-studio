// Diccionarios para revisar las palabras leídas por el OCR en español (opcional, se instalan como los
// idiomas). Dos fuentes que se complementan:
// - Frecuencias: las 50.000 palabras más usadas en subtítulos (FrequencyWords, de Hermit Dave; datos
//   CC BY-SA 4.0), con lenguaje coloquial. Sirve para elegir la corrección más probable.
// - Por país: los diccionarios Hunspell de LibreOffice (proyecto RLA-ES; GPL 3, LGPL 3 o MPL 1.1, a
//   elegir). Dicen si una palabra existe, incluidas conjugaciones y formas derivadas.
// Fijados por commit y comprobados por su huella SHA-256 (scripts/ocr-assets.ts).
import type { OcrPack } from './packs.ts';

const LO = '762abe74008b94b2ff06db6f4024b59a8254c467';
const FW = '525f9b560de45753a5ea01069454e72e9aa541c6';

export interface DictPack extends OcrPack {
  kind: 'freq' | 'hunspell';
  /** País (ISO 3166) del diccionario Hunspell. */
  region?: string;
  /** De dónde se descarga cada fichero (en el orden de `files`) y su huella. */
  urls: { url: string; sha256: string }[];
}

function hunspell(region: string, country: string, aff: [number, string], dic: [number, string]): DictPack {
  const base = `https://raw.githubusercontent.com/LibreOffice/dictionaries/${LO}/es/es_${region}`;
  return {
    id: `dict-es-${region}`, kind: 'hunspell', region, langs: ['es'],
    label: `Diccionario de español: ${country}`, hint: 'Hunspell de LibreOffice (RLA-ES): dice si una palabra existe, con sus conjugaciones y formas.',
    files: [
      { path: `ocr/dict/es_${region}.aff`, size: aff[0], type: 'text/plain' },
      { path: `ocr/dict/es_${region}.dic`, size: dic[0], type: 'text/plain' },
    ],
    urls: [{ url: `${base}.aff`, sha256: aff[1] }, { url: `${base}.dic`, sha256: dic[1] }],
  };
}

export const DICT_FREQ: DictPack = {
  id: 'dict-es-freq', kind: 'freq', langs: ['es'],
  label: 'Palabras más usadas en español', hint: 'Las 50.000 palabras más frecuentes en subtítulos (FrequencyWords, CC BY-SA 4.0): para elegir la corrección más probable.',
  files: [{ path: 'ocr/dict/es_50k.txt', size: 658626, type: 'text/plain' }],
  urls: [{ url: `https://raw.githubusercontent.com/hermitdave/FrequencyWords/${FW}/content/2018/es/es_50k.txt`, sha256: 'dcff3ad4316192f4dc4ff7d26e637c6ff314ef1ca0f3f720c5649018a71056c0' }],
};

export const DICT_COUNTRIES: DictPack[] = [
  hunspell('AR', 'Argentina', [171527, 'e9a96514295f8664db270d024c345700ccb9410a384eb71aec0fe5f0931d8c70'], [707817, '4fe3e193425bb3841ee218d36a9fc95d85b8daa8909363bdbba55a2f9f4e3d1d']),
  hunspell('BO', 'Bolivia', [162395, 'dc8213bb8fb08e51dd5869b348d873de23f89e3315656396ca3031fe1d7ffcea'], [702886, 'c882b993a0ae83c94ab94c4b84a8f8300979e0e44fc4dceb2f15eaba521a30e7']),
  hunspell('CL', 'Chile', [162395, 'dc8213bb8fb08e51dd5869b348d873de23f89e3315656396ca3031fe1d7ffcea'], [705568, 'e249a50ed9c9b939801bd2ba12099c9decb59217782c59fc65e7f72831b0b401']),
  hunspell('CO', 'Colombia', [160081, '243d5dc50b68261dd10118799724beb95a6c19d4f9d6848ebfc977430bf2f8e2'], [751422, '10f5e38e1c6898194cd860c237b1569725f721eb5eb0705e3a7158c69652c226']),
  hunspell('CR', 'Costa Rica', [162395, 'dc8213bb8fb08e51dd5869b348d873de23f89e3315656396ca3031fe1d7ffcea'], [700936, '073b27663394a297eb1c896419b5b5518bd5b345acfe244d00968433ad9709bd']),
  hunspell('CU', 'Cuba', [162395, 'dc8213bb8fb08e51dd5869b348d873de23f89e3315656396ca3031fe1d7ffcea'], [702808, '3fc1bb0eeffdb99ec8851166453b8d32745da51e9d1036c689f2512dd22c887c']),
  hunspell('DO', 'República Dominicana', [162395, 'dc8213bb8fb08e51dd5869b348d873de23f89e3315656396ca3031fe1d7ffcea'], [699651, '194293e1785b2a0ce9b8166cdc4164afebc1ef57db92305786b32350fcb13832']),
  hunspell('EC', 'Ecuador', [162395, 'dc8213bb8fb08e51dd5869b348d873de23f89e3315656396ca3031fe1d7ffcea'], [701539, 'caeea1b6bb09c80ca1ff36c81a02ca868fe709f330ac4303806cbf1cd7a6bc0b']),
  hunspell('ES', 'España', [169202, 'e73a9bf8e1383f4986a5dc9e2fbed49371c0c61f511c626d15586bd433c1cad9'], [715989, '6975dddec3d5d2c676069537bc67b4b5f786c65c5d4cf6703a82acf779ac9ec1']),
  hunspell('GQ', 'Guinea Ecuatorial', [171524, '674c5a4b4d39fd3b4452f045a4e6e0649db4a2ce23f5903df8c311e21f1a757c'], [835304, '967175eb16b2cccd8f1ed327098c279848840fff6fe0f729fcf614ec77c54380']),
  hunspell('GT', 'Guatemala', [162395, '2cdfcb8d86b70090b3f23f2fe2b6d9d6cfa5f76c803fa8229c674af2b87e6adc'], [700565, 'f424e3546db88d36b38bbc735fd01126296a4f7500ca1368d7017fac561107e7']),
  hunspell('HN', 'Honduras', [162395, 'dc8213bb8fb08e51dd5869b348d873de23f89e3315656396ca3031fe1d7ffcea'], [702581, 'a1fa7c74a68cb4e7746bae221dd53a27467c320a1cdc2d712cf55926896ee28d']),
  hunspell('MX', 'México', [160081, 'd966cb748e4a688ed75ec84b50c0835ac438e5325ee4fce703a093794f9cba7e'], [723507, '44ce35af220962c68f97962776639bef271f7d90a85ba924b539a36e33315f82']),
  hunspell('NI', 'Nicaragua', [162395, 'dc8213bb8fb08e51dd5869b348d873de23f89e3315656396ca3031fe1d7ffcea'], [701487, '4d7ecc54d369aab904733e64729fffa42413412e14e6a27a32f7fbd56e9161b9']),
  hunspell('PA', 'Panamá', [162395, 'dc8213bb8fb08e51dd5869b348d873de23f89e3315656396ca3031fe1d7ffcea'], [700221, 'bd87e7e25b776d8fe96c4197360909b41d45289ec91c7c47eb000948c04a3ae2']),
  hunspell('PE', 'Perú', [160081, 'd966cb748e4a688ed75ec84b50c0835ac438e5325ee4fce703a093794f9cba7e'], [715404, '1d810a0a319fee329000538cf4df76621bb71228172558b87490f8b9c19b9d75']),
  hunspell('PH', 'Filipinas', [171524, '674c5a4b4d39fd3b4452f045a4e6e0649db4a2ce23f5903df8c311e21f1a757c'], [797554, 'ce05ef779b88e398b9949cb873ee3cf0827685884116d48250d157f50faeb9b3']),
  hunspell('PR', 'Puerto Rico', [162395, 'dc8213bb8fb08e51dd5869b348d873de23f89e3315656396ca3031fe1d7ffcea'], [699760, '11e0815f41a25aac5d6871a13767b1c14a1c6ad5a7c40b359fc4c22f8297ff7f']),
  hunspell('PY', 'Paraguay', [162395, 'dc8213bb8fb08e51dd5869b348d873de23f89e3315656396ca3031fe1d7ffcea'], [700375, 'f9a18929f9e5234bc4aba83df1744351156932cb47b77b2ed3358c3170bb41ff']),
  hunspell('SV', 'El Salvador', [162395, 'dc8213bb8fb08e51dd5869b348d873de23f89e3315656396ca3031fe1d7ffcea'], [700941, '3a015f4469046d37806bf374c4d88149cdf570f467a60732f50d736f23d9cac5']),
  hunspell('US', 'Estados Unidos', [171524, '674c5a4b4d39fd3b4452f045a4e6e0649db4a2ce23f5903df8c311e21f1a757c'], [696235, 'd46932a5c0ec3881fdf265333df4de45a73de51741baedcb5bb54d37b03979c8']),
  hunspell('UY', 'Uruguay', [162371, 'd7ace3a7ef1fdf6dc89701d37f109730c0bc19aeaeda0ecf59fc67a1c5c28232'], [702491, '9f05b75265a78bcd394993b7fee5f9f0e4031c41ce8915828c6fce8ee6579e13']),
  hunspell('VE', 'Venezuela', [160081, 'd966cb748e4a688ed75ec84b50c0835ac438e5325ee4fce703a093794f9cba7e'], [704472, '57eb3aa695c24e1f8f469ac86367b952194c08ee25bc2b761ba4681686ccc723']),
];

export const DICTS: DictPack[] = [DICT_FREQ, ...DICT_COUNTRIES];

/**
 * Diccionario del país de una etiqueta de idioma: «es-MX» → México; «es-419» (Hispanoamérica) →
 * México; «es» o un país sin diccionario → España.
 */
export function countryDict(lang: string | undefined): DictPack {
  const region = lang?.split('-').find((s, i) => i > 0 && /^([A-Za-z]{2}|\d{3})$/.test(s))?.toUpperCase();
  const code = region === '419' ? 'MX' : region;
  return DICT_COUNTRIES.find((d) => d.region === code) ?? DICT_COUNTRIES.find((d) => d.region === 'ES')!;
}
