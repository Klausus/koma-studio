// Sugerencias para el asistente de primeros pasos a partir del nombre del archivo y de la forma de
// las páginas. Solo sugiere: el usuario confirma o corrige.
import type { Page } from 'koma-js';

export interface NameGuess {
  series?: string;
  /** Título propio de esta publicación ("Piso de Headon"). */
  title?: string;
  unitType?: 'volume' | 'chapter' | 'issue' | 'episode';
  number?: string;
  /** Rango de capítulos que contiene ("#001-012" → 1–12). */
  chapters?: { from: string; to: string };
  /** Nota de edición entre paréntesis ("Edición Original", "Full Color"). */
  edition?: string;
}

const num = (s: string) => {
  const [i, d] = s.replace(',', '.').split('.');
  const n = String(Number(i));
  const dec = d?.replace(/0+$/, '');
  return dec ? `${n}.${dec}` : n;
};

/**
 * Lee lo que suele haber en el nombre de un cómic: serie, tomo o capítulo, rango de capítulos,
 * título propio y edición. "Neon Genesis Evangelion - Tomo 01 (#001-012)",
 * "Tower of God T1 (#001-005) - Piso de Headon", "Akira (Edición Original) - Volumen 01"...
 */
export function guessFromName(fileName: string): NameGuess {
  let s = fileName.replace(/\.(cbz|cbr|zip|rar|epub|kepub|pdf|acbf|cb7|7z|json|mokuro)$/i, '').replace(/\.kepub$/i, '');
  s = s.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const g: NameGuess = {};

  // Rango de capítulos: (#001-012), (#11-12), (c001-005), (Cap. 1-10)
  const range = s.match(/\(\s*(?:#|c\.?|cap\.?|ch\.?|caps?\.?)\s*(\d+(?:\.\d+)?)\s*[-–]\s*#?(\d+(?:\.\d+)?)\s*\)/i);
  if (range) { g.chapters = { from: num(range[1]), to: num(range[2]) }; s = s.replace(range[0], ' '); }

  // Tomo / volumen / capítulo / número
  const patterns: [RegExp, NameGuess['unitType']][] = [
    [/\b(?:tomo|volumen|volume|vol\.?|v\.?)\s*(\d+(?:[.,]\d+)?)\b/i, 'volume'],
    [/\bT(\d+)\b/, 'volume'],
    [/第\s*(\d+)\s*巻/, 'volume'],
    [/\b(?:cap[ií]tulo|chapter|chap\.?|ch\.?|cap\.?)\s*(\d+(?:[.,]\d+)?)\b/i, 'chapter'],
    [/第\s*(\d+)\s*[話话]/, 'chapter'],
    [/\b(?:episodio|episode|ep\.?)\s*(\d+(?:[.,]\d+)?)\b/i, 'episode'],
    [/#\s*(\d+(?:\.\d+)?)\b/, 'issue'],
  ];
  for (const [re, type] of patterns) {
    const m = s.match(re);
    if (!m) continue;
    g.unitType = type;
    g.number = num(m[1]);
    const before = s.slice(0, m.index).trim();
    const after = s.slice(m.index! + m[0].length).trim();
    s = before;
    // "Serie - Tomo 01 - Título" o "Serie T1 - Título"
    const t = after.replace(/^[-–:~]\s*/, '').trim();
    if (t && !/^\(.*\)$/.test(t)) g.title = t.replace(/^[-–:~]\s*|\s*[-–:~]$/g, '').trim() || undefined;
    break;
  }
  // Número suelto al final: "Dandadan ~ Ougon no Tama 01"
  if (!g.unitType) {
    const m = s.match(/^(.*\D)\s(\d{1,4})$/);
    if (m) { g.number = num(m[2]); s = m[1]; }
  }
  // Nota de edición entre paréntesis.
  const ed = s.match(/\(([^)]+)\)/);
  if (ed && !/^\d{4}$/.test(ed[1])) { g.edition = ed[1].trim(); s = s.replace(ed[0], ' '); }
  s = s.replace(/\(\d{4}\)/g, ' ').replace(/\s+/g, ' ').replace(/[\s\-–:~]+$/, '').replace(/^[\s\-–:~]+/, '').trim();
  // "Arco 02 - Despertar": un arco o parte con número es el título de este archivo, no la serie.
  if (s && !/^(arco|arc|parte|part|libro|book)\s*\d+\b/i.test(s)) g.series = s;
  else if (s && !g.title) g.title = s;
  return g;
}

/** ¿Parece una tira vertical (webtoon)? Páginas mucho más altas que anchas en su mayoría. */
export function looksLikeStrip(pages: Pick<Page, 'width' | 'height'>[]): boolean {
  if (!pages.length) return false;
  const tall = pages.filter((p) => p.height / p.width > 2.2).length;
  return tall >= Math.max(1, pages.length * 0.6);
}
