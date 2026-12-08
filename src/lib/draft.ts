// Borrador del asistente de primeros pasos: cada dato con su origen ("Detectado en ComicInfo.xml",
// "Del nombre del archivo"...). Se construye a partir de lo abierto y, al terminar, se aplica al
// manifiesto. Nada se da por bueno sin que el usuario lo vea.
import { canonicalLang, parseBookmark, type ContentsEntry, type Creator, type Manifest } from 'koma-js';
import { guessFromName, looksLikeStrip } from './guess.ts';
import type { Opened, Origin } from './open.ts';

export type Source = Origin | 'filename' | 'pages' | 'kind' | 'folders';

export interface Field<T> { value: T; source?: Source; /** El usuario lo ha cambiado. */ edited?: boolean }

export type Tradition = 'manga' | 'manhwa' | 'manhua' | 'american' | 'european' | 'comic' | 'other';
export const TRADITIONS: Tradition[] = ['manga', 'manhwa', 'manhua', 'american', 'european', 'comic', 'other'];
export const FORMATS = ['webtoon', 'graphic-novel', '4koma', 'strip', 'webcomic', 'doujinshi'] as const;

export interface ChapterDraft { key: string; title: string; number: string; type: string; startPage: number }

export interface Draft {
  tradition: Field<Tradition | undefined>;
  formats: Field<string[]>;
  readingDirection: Field<'ltr' | 'rtl'>;
  layout: Field<'paged' | 'scrolled'>;
  series: Field<string>;
  title: Field<string>;
  unitType: Field<string>;
  number: Field<string>;
  /** Idioma rotulado en las imágenes (BCP 47), o vacío si no se sabe o no tiene texto. */
  lang: Field<string>;
  chapters: Field<ChapterDraft[]>;
  /** Pista del nombre del archivo: "contiene los capítulos 1–12". */
  chapterRange?: { from: string; to: string };
  creators: Field<Creator[]>;
  genres: Field<string[]>;
  tags: Field<string>;
  synopsis: Field<string>;
  seriesSynopsis: Field<string>;
  /** Idioma en que el usuario escribe sinopsis y etiquetas (puede no ser el de las imágenes). */
  textLang: Field<string>;
}

const first = (t?: Record<string, string>) => (t ? Object.values(t)[0] ?? '' : '');
/** Idioma de la interfaz del sistema ("es-ES" → "es"). */
const uiLang = () => (typeof navigator !== 'undefined' ? canonicalLang(navigator.language.split('-')[0]) : 'es');
let keySeq = 0;
export const newKey = () => `k${++keySeq}`;

/** Construye el borrador con todo lo que se ha podido leer o deducir. */
export function buildDraft(o: Opened): Draft {
  const m = o.manifest;
  const md = m.metadata ?? {};
  const src: Source = o.origin;
  const name = guessFromName(o.fileName);
  const warned = (re: RegExp) => o.warnings.some((w) => re.test(w));
  const dirDetected = o.isKoma ? !!md.readingDirection : !warned(/(dirección|sentido) de lectura/i);
  const categories = md.categories ?? [];
  const tradition = TRADITIONS.find((t) => categories.includes(t));
  const formats = categories.filter((c) => (FORMATS as readonly string[]).includes(c));
  const strip = md.layout === 'scrolled' || looksLikeStrip(m.pages);
  const imageLang = m.translations?.find((t) => t.lettering === 'image')?.lang ?? '';
  const pageIndex = new Map(m.pages.map((p, i) => [p.id, i]));

  const formatsNow = strip && !formats.includes('webtoon') ? [...formats, 'webtoon'] : formats;
  const unitGuess = defaultUnit(tradition, formatsNow);
  return {
    tradition: { value: tradition, source: tradition ? src : undefined },
    formats: { value: formatsNow, source: formats.length ? src : strip ? 'pages' : undefined },
    readingDirection: { value: md.readingDirection ?? 'ltr', source: dirDetected && md.readingDirection ? src : undefined },
    layout: { value: strip ? 'scrolled' : 'paged', source: md.layout === 'scrolled' ? src : strip ? 'pages' : undefined },
    series: first(md.series?.title) ? { value: first(md.series?.title), source: src } : { value: name.series ?? '', source: name.series ? 'filename' : undefined },
    title: first(md.title) ? { value: first(md.title), source: src } : { value: name.title ?? '', source: name.title ? 'filename' : undefined },
    unitType: md.unit ? { value: md.unit.type, source: src } : name.unitType ? { value: name.unitType, source: 'filename' } : { value: unitGuess, source: unitGuess === 'volume' ? undefined : 'kind' },
    number: md.unit?.number ? { value: md.unit.number, source: src } : { value: name.number ?? '', source: name.number ? 'filename' : undefined },
    lang: { value: imageLang, source: imageLang ? src : undefined },
    chapters: {
      value: (m.contents ?? []).map((c) => ({ key: newKey(), title: first(c.title), number: c.number ?? '', type: c.type, startPage: pageIndex.get(c.start) ?? 0 })),
      // Sin ficha (ComicInfo...), el índice sale de las subcarpetas del archivo.
      source: m.contents?.length ? (o.origin === 'images' ? 'folders' : src) : undefined,
    },
    chapterRange: name.chapters,
    creators: { value: structuredClone(md.creators ?? []), source: md.creators?.length ? src : undefined },
    genres: { value: [...(md.genres ?? [])], source: md.genres?.length ? src : undefined },
    tags: { value: Object.values(md.tags ?? {}).flat().join(', '), source: md.tags ? src : undefined },
    synopsis: { value: first(md.synopsis), source: md.synopsis ? src : undefined },
    seriesSynopsis: { value: first(md.series?.synopsis), source: md.series?.synopsis ? src : undefined },
    textLang: { value: Object.keys(md.synopsis ?? md.series?.synopsis ?? md.tags ?? {})[0] ?? (imageLang || uiLang()) },
  };
}

/**
 * El borrador de la ficha de un documento que ya se está editando: lo que dice el documento, sin
 * deducir nada (ni del nombre del archivo ni de la forma de las páginas), para no guardar sin querer
 * lo que el usuario no ha visto.
 */
export function draftFromDoc(o: Opened, m: Manifest): Draft {
  const d = buildDraft({ ...o, manifest: m, isKoma: true, warnings: [] });
  const md = m.metadata ?? {};
  const categories = md.categories ?? [];
  d.layout = { value: md.layout ?? 'paged' };
  d.readingDirection = { value: md.readingDirection ?? 'ltr' };
  d.formats = { value: categories.filter((c) => (FORMATS as readonly string[]).includes(c)) };
  for (const k of ['series', 'title', 'number'] as const) if (d[k].source === 'filename') d[k] = { value: '' };
  if (d.unitType.source === 'filename') d.unitType = { value: 'volume' };
  d.chapterRange = undefined;
  return d;
}

/** Sentido de lectura habitual de cada tradición. */
export const defaultDirection = (t: Tradition | undefined): 'ltr' | 'rtl' => (t === 'manga' ? 'rtl' : 'ltr');

/** Qué suele ser el archivo según el tipo de obra: un episodio si es webtoon, un número (grapa) si es cómic americano y, si no, un tomo. */
export const defaultUnit = (t: Tradition | undefined, formats: readonly string[]): string =>
  formats.includes('webtoon') ? 'episode' : t === 'american' ? 'issue' : 'volume';

/** El tipo de archivo sigue al tipo de obra, salvo que venga del archivo o lo hayas elegido tú. */
export function followKind(d: Draft) {
  if (d.unitType.edited || (d.unitType.source && d.unitType.source !== 'kind')) return;
  const value = defaultUnit(d.tradition.value, d.formats.value);
  d.unitType = value === 'volume' ? { value } : { value, source: 'kind' };
}

/**
 * Un texto en varios idiomas con el de un idioma cambiado: el borrador muestra el primero, así que se
 * escribe en ese mismo (o en `lang` si no había ninguno o era «und»). Los demás idiomas se conservan.
 */
function setLoc(old: Record<string, string> | undefined, lang: string, value: string, sameKey = true): Record<string, string> | undefined {
  const rest = { ...(old ?? {}) };
  const first = Object.keys(rest)[0];
  const key = sameKey && first && first !== 'und' ? first : lang;
  delete rest.und;
  delete rest[key];
  const v = value.trim();
  const out = v ? { [key]: v, ...rest } : rest;
  return Object.keys(out).length ? out : undefined;
}

/** Aplica al manifiesto la ficha del borrador: tipo, lectura, obra, créditos y sinopsis (devuelve los metadatos nuevos). */
export function applyMetadata(m: Manifest, d: Draft): NonNullable<Manifest['metadata']> {
  const lang = d.lang.value ? canonicalLang(d.lang.value) : 'und';
  const md = structuredClone(m.metadata ?? {});
  const text = (v: string) => v.trim();
  const tl = d.textLang.value ? canonicalLang(d.textLang.value) : lang;

  md.readingDirection = d.readingDirection.value;
  md.layout = d.layout.value;
  const categories = [...(d.tradition.value ? [d.tradition.value] : []), ...d.formats.value];
  if (categories.length) md.categories = [...new Set(categories)]; else delete md.categories;
  const series = setLoc(md.series?.title, lang, d.series.value);
  md.series = { ...(md.series ?? {}) };
  if (series) md.series.title = series; else delete md.series.title;
  const ss = setLoc(md.series.synopsis, tl, d.seriesSynopsis.value, false);
  if (ss) md.series.synopsis = ss; else delete md.series.synopsis;
  if (!md.series.title && !md.series.id && !md.series.synopsis) delete md.series;
  const title = setLoc(md.title, lang, d.title.value);
  if (title) md.title = title; else delete md.title;
  if (text(d.number.value) || d.unitType.value === 'oneshot') md.unit = { type: d.unitType.value, ...(text(d.number.value) ? { number: text(d.number.value) } : {}) };
  else delete md.unit;
  const syn = setLoc(md.synopsis, tl, d.synopsis.value, false);
  if (syn) md.synopsis = syn; else delete md.synopsis;
  const creators = d.creators.value.filter((c) => Object.values(c.name).some((n) => n.trim()) && c.roles.length);
  if (creators.length) md.creators = creators; else delete md.creators;
  if (d.genres.value.length) md.genres = [...d.genres.value]; else delete md.genres;
  const tags = d.tags.value.split(/[,;]/).map((t) => t.trim()).filter(Boolean);
  // Las etiquetas se muestran todas juntas: se guardan en el idioma de los textos.
  if (tags.length) md.tags = { [tl]: [...new Set(tags)] }; else delete md.tags;
  return md;
}

/** Aplica el borrador al manifiesto (devuelve uno nuevo). */
export function applyDraft(m: Manifest, d: Draft): Manifest {
  const out: Manifest = structuredClone(m);
  const lang = d.lang.value ? canonicalLang(d.lang.value) : 'und';
  const text = (v: string) => v.trim();
  out.metadata = applyMetadata(m, d);

  // Idioma de las imágenes: la traducción rotulada en la imagen.
  const others = (out.translations ?? []).filter((t) => t.lettering !== 'image');
  const image = (out.translations ?? []).find((t) => t.lettering === 'image');
  if (d.lang.value) {
    const id = image && canonicalLang(image.lang) === lang ? image.id : lang;
    out.translations = [{ ...(image ?? {}), id, lang, lettering: 'image' }, ...others.filter((t) => t.id !== id)];
  } else out.translations = others.length ? others : undefined;
  if (!out.translations) delete out.translations;

  // Índice: cada capítulo desde su página hasta la anterior al siguiente.
  const chapters = [...d.chapters.value].filter((c) => c.startPage >= 0 && c.startPage < out.pages.length).sort((a, b) => a.startPage - b.startPage);
  const contents: ContentsEntry[] = [];
  const ids = new Set(out.pages.map((p) => p.id));
  const uniqueId = (s: string) => { let id = s; for (let n = 2; ids.has(id); n++) id = `${s}-${n}`; ids.add(id); return id; };
  chapters.forEach((c, i) => {
    if (i > 0 && c.startPage === chapters[i - 1].startPage) return;
    const next = chapters.slice(i + 1).find((x) => x.startPage > c.startPage);
    const end = next ? next.startPage - 1 : out.pages.length - 1;
    const guess = parseBookmark(c.title);
    const type = c.type || guess.type;
    const number = text(c.number) || guess.number;
    const prefix = type === 'episode' ? 'ep' : type === 'chapter' ? 'ch' : null;
    const prev = m.contents?.find((x) => x.start === out.pages[c.startPage].id && x.type === type);
    contents.push({
      id: prev?.id && !ids.has(prev.id) ? (ids.add(prev.id), prev.id) : uniqueId(type === 'cover' ? 'cover' : prefix && number ? `${prefix}-${number}` : `s${i + 1}`),
      type, ...(number ? { number } : {}), ...(text(c.title) ? { title: { [lang]: text(c.title) } } : {}),
      start: out.pages[c.startPage].id, end: out.pages[end].id,
    });
  });
  if (contents.length) out.contents = contents; else delete out.contents;
  return out;
}
