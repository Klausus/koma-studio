// Textos de la interfaz que se reutilizan: origen de los datos, tipos de unidad e idiomas habituales.
import { CATEGORIES, GENRES, labelOf, ROLES } from 'koma-js';
import type { Source } from './draft.ts';

export const SOURCE_LABEL: Record<Source, string> = {
  koma: 'Del archivo Koma',
  comicinfo: 'De ComicInfo.xml',
  epub: 'Del EPUB',
  pdf: 'Del PDF',
  acbf: 'Del ACBF',
  divina: 'De Divina',
  mokuro: 'De Mokuro',
  panelreader: 'De PanelReader',
  images: 'De las imágenes',
  filename: 'Del nombre del archivo',
  pages: 'Por la forma de las páginas',
  kind: 'Según el tipo de obra',
  folders: 'De las carpetas del archivo',
};

/** Formato del archivo abierto, para mostrarlo ("CBZ", "EPUB", "Carpeta"…). */
export function formatName(fileName: string, isFolder: boolean): string {
  if (isFolder) return 'Carpeta de imágenes';
  const ext = fileName.match(/\.(\w+)$/)?.[1]?.toLowerCase();
  return ext === 'kepub' || /\.kepub\.epub$/i.test(fileName) ? 'KEPUB' : ext ? ext.toUpperCase() : 'Archivo';
}

export const UNIT_TYPES: { id: string; label: string; hint: string }[] = [
  { id: 'volume', label: 'Tomo', hint: 'Un volumen recopilatorio' },
  { id: 'chapter', label: 'Capítulo', hint: 'Un capítulo suelto' },
  { id: 'issue', label: 'Número (grapas)', hint: 'Un número suelto de cómic, en grapa' },
  { id: 'episode', label: 'Episodio (webtoon)', hint: 'Una entrega de un webtoon' },
  { id: 'oneshot', label: 'Autoconclusivo', hint: 'Una historia completa' },
  { id: 'special', label: 'Especial', hint: 'Extra, recopilatorio especial…' },
];

/** Tipos de entrada del índice (spec §4.3). */
export const CONTENT_TYPES: { id: string; label: string }[] = [
  { id: 'chapter', label: 'Capítulo' }, { id: 'episode', label: 'Episodio' }, { id: 'cover', label: 'Portada' },
  { id: 'preface', label: 'Prefacio' }, { id: 'extra', label: 'Extra' }, { id: 'afterword', label: 'Epílogo' }, { id: 'credits', label: 'Créditos' },
  { id: 'toc', label: 'Índice' }, { id: 'preview', label: 'Avance' }, { id: 'ad', label: 'Publicidad' }, { id: 'other', label: 'Otro' },
];
export const contentTypeLabel = (t: string) => CONTENT_TYPES.find((x) => x.id === t)?.label ?? t;

/** Idiomas habituales para elegir con un toque; el resto se escribe. */
export const COMMON_LANGS = ['es-ES', 'es-419', 'en', 'ja', 'ko', 'zh-Hans', 'zh-Hant', 'fr', 'it', 'de', 'pt-BR', 'ca'];

const names = (() => { try { return new Intl.DisplayNames(['es'], { type: 'language' }); } catch { return undefined; } })();
/** Nombre de un idioma en español ("es-419" → "español latinoamericano"). */
export function langName(tag: string): string {
  if (!tag) return '';
  try {
    const n = names?.of(tag);
    return n ? n.charAt(0).toUpperCase() + n.slice(1) : tag;
  } catch { return tag; }
}

export const genreLabel = (id: string) => labelOf(GENRES, id, 'es');
export const categoryLabel = (id: string) => labelOf(CATEGORIES, id, 'es');
export const roleLabel = (id: string) => labelOf(ROLES, id, 'es');
export { CATEGORIES, GENRES, ROLES };

/** Tipos de región de texto (spec §4.7), en el orden en que más se usan. */
export const TEXT_KINDS: { id: string; label: string }[] = [
  { id: 'speech', label: 'Diálogo' }, { id: 'thought', label: 'Pensamiento' }, { id: 'shout', label: 'Grito' },
  { id: 'whisper', label: 'Susurro' }, { id: 'caption', label: 'Cartela' }, { id: 'narration', label: 'Narrador' },
  { id: 'sfx', label: 'Onomatopeya' }, { id: 'sign', label: 'Cartel o pantalla' }, { id: 'other', label: 'Otro' },
];
export const kindName = (id: string) => TEXT_KINDS.find((k) => k.id === id)?.label ?? (id.startsWith('x-') ? id.slice(2) : 'Otro');

/** Nombre de una traducción para los selectores: idioma y, si lo hay, su nombre. */
export function translationName(t: { lang: string; label?: string; lettering: string }): string {
  return `${langName(t.lang)}${t.label ? ` · ${t.label}` : ''}`;
}
