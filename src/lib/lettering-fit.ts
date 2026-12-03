// Ajuste del texto de una traducción a la forma de su bocadillo (sin estado: se puede probar en Node).
import type { Shape } from 'koma-js';
import type { Font } from './lettering.svelte.ts';

// --- Ajuste a la forma -------------------------------------------------------------------------

/** ¿Está el punto (en proporción de la caja de la forma, 0–1) dentro de la forma, con margen? */
export function insideShape(shape: Shape, box: { x0: number; y0: number; x1: number; y1: number }, u: number, v: number, margin = 0.1): boolean {
  if (shape.type === 'ellipse') {
    const k = 0.5 * (1 - margin);
    return ((u - 0.5) / k) ** 2 + ((v - 0.5) / k) ** 2 <= 1;
  }
  if (shape.type === 'rect') return u >= margin / 2 && u <= 1 - margin / 2 && v >= margin / 2 && v <= 1 - margin / 2;
  // Polígono: encogido hacia su centro.
  const w = box.x1 - box.x0 || 1, h = box.y1 - box.y0 || 1;
  const pts = shape.points.map(([x, y]) => [(x - box.x0) / w, (y - box.y0) / h]);
  const cx = pts.reduce((n, p) => n + p[0], 0) / pts.length, cy = pts.reduce((n, p) => n + p[1], 0) / pts.length;
  const k = 1 - margin;
  const q = pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
  let inside = false;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
    if ((q[i][1] > v) !== (q[j][1] > v) && u < ((q[j][0] - q[i][0]) * (v - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) inside = !inside;
  }
  return inside;
}

let measurer: HTMLDivElement | undefined;
function getMeasurer() {
  if (!measurer) {
    measurer = document.createElement('div');
    measurer.setAttribute('aria-hidden', 'true');
    Object.assign(measurer.style, { position: 'fixed', left: '-10000px', top: '0', visibility: 'hidden', pointerEvents: 'none' });
    document.body.append(measurer);
  }
  return measurer;
}

export interface Fit { size: number; width: number }
const cache = new Map<string, Fit>();

/**
 * El mayor tamaño de letra con el que el texto cabe dentro de la forma (con margen): prueba varios
 * anchos de línea (en una elipse, más estrecho y más alto suele caber más grande) y, para cada uno,
 * busca el tamaño; una línea cabe si sus cuatro esquinas quedan dentro de la forma.
 */
export function fitText(o: {
  text: string; shape: Shape; box: { x0: number; y0: number; x1: number; y1: number }; w: number; h: number;
  className: string; font: Font; upper: boolean; lang?: string; vertical: boolean; maxSize: number; minSize?: number; margin?: number;
}): Fit {
  const key = JSON.stringify([o.text, o.shape, Math.round(o.w), Math.round(o.h), o.className, o.font.id, o.upper, o.lang, o.vertical, Math.round(o.maxSize), o.margin]);
  const hit = cache.get(key);
  if (hit) return hit;
  const m = getMeasurer();
  m.className = o.className;
  Object.assign(m.style, { fontFamily: o.font.family, fontWeight: String(o.font.weight), textTransform: o.upper ? 'uppercase' : '', writingMode: o.vertical ? 'vertical-rl' : '', height: 'auto', padding: '0', display: 'block', position: 'fixed' });
  if (o.lang) m.lang = o.lang; else m.removeAttribute('lang');
  m.textContent = o.text;
  const margin = o.margin ?? 0.1;
  const min = o.minSize ?? 4;
  const range = document.createRange();

  const fits = (wf: number, size: number) => {
    const bw = o.w * wf;
    m.style.width = o.vertical ? 'auto' : `${bw}px`;
    if (o.vertical) m.style.height = `${o.h * wf}px`;
    m.style.fontSize = `${size}px`;
    // Una palabra más larga que la línea no cabe (no se parte por la mitad).
    if (m.scrollWidth > m.clientWidth + 1 || m.scrollHeight > m.clientHeight + 1 && o.vertical) return false;
    const r0 = m.getBoundingClientRect();
    const blockW = o.vertical ? r0.width : bw, blockH = r0.height;
    if (blockW > o.w || blockH > o.h) return false;
    const dx = (o.w - blockW) / 2, dy = (o.h - blockH) / 2;
    range.selectNodeContents(m);
    for (const r of range.getClientRects()) {
      if (r.width < 0.5) continue;
      const x0 = (r.left - r0.left + dx) / o.w, x1 = (r.right - r0.left + dx) / o.w;
      const y0 = (r.top - r0.top + dy) / o.h, y1 = (r.bottom - r0.top + dy) / o.h;
      for (const [u, v] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) if (!insideShape(o.shape, o.box, u, v, margin)) return false;
    }
    return true;
  };

  let best: Fit = { size: min, width: 1 };
  const widths = o.shape.type === 'rect' ? [1 - margin, 0.8] : [0.55, 0.65, 0.75, 0.85, 0.95];
  for (const wf of widths) {
    if (!fits(wf, Math.max(min, best.size))) continue;
    let lo = Math.max(min, best.size), hi = o.maxSize;
    if (fits(wf, hi)) lo = hi;
    for (let i = 0; i < 9 && hi - lo > 0.25; i++) {
      const mid = (lo + hi) / 2;
      if (fits(wf, mid)) lo = mid; else hi = mid;
    }
    if (lo > best.size || (best.width === 1 && lo >= best.size)) best = { size: lo, width: wf };
  }
  if (best.width === 1) best = { size: min, width: widths.at(-1)! };
  cache.set(key, best);
  if (cache.size > 2000) cache.delete(cache.keys().next().value!);
  return best;
}
