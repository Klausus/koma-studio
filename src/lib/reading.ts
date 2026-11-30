// Vista de lectura: la secuencia de paradas (viñetas o páginas) y la "escena" donde están, como las
// recorrería un lector Koma. En páginas sueltas la escena es la página, en píxeles de la imagen; en la
// tira vertical es la tira entera, con los tramos escalados al ancho del primero (spec §6.5).
import { bbox, stripLayout, stripY, type Manifest, type Shape } from 'koma-js';

export type ReadMode = 'panels' | 'pages';

export interface Slice { page: number; y: number; h: number }
export interface Scene { width: number; height: number; slices: Slice[] }
export interface Box { x: number; y: number; w: number; h: number }

export interface Stop {
  page: number;
  /** Viñeta (id) y su posición en la página, si la parada es una viñeta. */
  panel?: string;
  index?: number;
  count?: number;
  /** Zona a encuadrar y contorno de la viñeta (trazado SVG), en coordenadas de la escena. */
  box: Box;
  path?: string;
  /** Margen alrededor de la zona (proporción de la pantalla que ocupa). */
  fill: number;
}

export const isStrip = (doc: Manifest) => doc.metadata?.layout === 'scrolled';

/** Escena de una página (páginas sueltas) o de toda la tira (webtoon). */
export function sceneOf(doc: Manifest, page: number): Scene {
  if (!isStrip(doc)) {
    const p = doc.pages[page];
    return { width: p.width, height: p.height, slices: [{ page, y: 0, h: p.height }] };
  }
  const L = stripLayout(doc.pages);
  return { width: doc.pages[0].width, height: L.total, slices: L.heights.map((h, i) => ({ page: i, y: L.starts[i], h })) };
}

/** De coordenadas normalizadas de una página a la escena. */
function mapper(doc: Manifest, page: number) {
  if (!isStrip(doc)) {
    const p = doc.pages[page];
    return { x: (x: number) => x * p.width, y: (y: number) => y * p.height, sx: p.width, sy: p.height };
  }
  const L = stripLayout(doc.pages);
  const W = doc.pages[0].width;
  return { x: (x: number) => x * W, y: (y: number) => stripY(L, page, y), sx: W, sy: L.heights[page] };
}

const f = (v: number) => Math.round(v * 10) / 10;

function shapePath(s: Shape, m: ReturnType<typeof mapper>): string {
  if (s.type === 'rect') {
    const x0 = m.x(s.x), x1 = m.x(s.x + s.w), y0 = m.y(s.y), y1 = m.y(s.y + s.h);
    return `M${f(x0)} ${f(y0)}H${f(x1)}V${f(y1)}H${f(x0)}Z`;
  }
  if (s.type === 'ellipse') {
    const cx = m.x(s.cx), cy = m.y(s.cy), rx = s.rx * m.sx, ry = s.ry * m.sy;
    return `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0Z`;
  }
  return `M${s.points.map(([x, y]) => `${f(m.x(x))} ${f(m.y(y))}`).join('L')}Z`;
}

/**
 * Paradas de lectura. En modo viñetas, cada página sin viñetas se ve entera y, si se pide, también
 * antes de sus viñetas. En la tira vertical, las zonas sin viñetas se recorren a pantallazos.
 */
export function buildStops(doc: Manifest, mode: ReadMode, wholePageFirst: boolean, view: { w: number; h: number }): Stop[] {
  const stops: Stop[] = [];
  const strip = isStrip(doc);
  const pageBox = (i: number): Box => {
    if (!strip) return { x: 0, y: 0, w: doc.pages[i].width, h: doc.pages[i].height };
    const s = sceneOf(doc, i).slices[i];
    return { x: 0, y: s.y, w: doc.pages[0].width, h: s.h };
  };

  if (strip) {
    const scene = sceneOf(doc, 0);
    const W = scene.width;
    // Como un lector de webtoon: la tira a un ancho cómodo (no más de 760 px de pantalla).
    const shown = Math.min(view.w * 0.96, 760);
    const windowH = (view.h * 0.96 * W) / shown;
    const panels = mode === 'panels' ? doc.pages.flatMap((p, i) => (p.panels ?? []).map((v, k) => ({ i, v, k, n: p.panels!.length }))) : [];
    // Pantallazos: un tramo de la tira, del ancho de la pantalla, en partes iguales que lo cubren
    // entero (así no se corta por la mitad un bocadillo que esté entre dos viñetas).
    const windows = (from: number, to: number) => {
      const n = Math.max(1, Math.ceil((to - from) / windowH - 0.15));
      const step = (to - from) / n;
      for (let k = 0; k < n; k++) {
        const y = from + k * step;
        const page = scene.slices.findLast((s) => s.y <= y + step / 2)?.page ?? 0;
        stops.push({ page, box: { x: 0, y, w: W, h: step }, fill: 0.96 });
      }
    };
    if (!panels.length) { windows(0, scene.height); return stops; }
    // Solo las viñetas: el detector de tiras ya cuenta como viñeta todo lo que tiene tinta (también
    // los bocadillos sueltos), así que entre una y otra solo queda fondo.
    for (const { i, v, k, n } of panels) {
      const m = mapper(doc, i);
      const b = bbox(v.shape, { overflow: true });
      const box = { x: m.x(b.x), y: m.y(b.y), w: b.w * m.sx, h: b.h * m.sy };
      stops.push({ page: i, panel: v.id, index: k, count: n, box, path: shapePath(v.shape, m), fill: 0.94 });
    }
    return stops;
  }

  doc.pages.forEach((p, i) => {
    const panels = mode === 'panels' ? p.panels ?? [] : [];
    if (!panels.length || wholePageFirst) stops.push({ page: i, box: pageBox(i), fill: 0.98 });
    const m = mapper(doc, i);
    panels.forEach((v, k) => {
      const b = bbox(v.shape);
      stops.push({ page: i, panel: v.id, index: k, count: panels.length, box: { x: m.x(b.x), y: m.y(b.y), w: b.w * m.sx, h: b.h * m.sy }, path: shapePath(v.shape, m), fill: 0.94 });
    });
  });
  return stops;
}

/** Transformación que encuadra `box` en una pantalla de `w`×`h`. */
export function camera(box: Box, fill: number, view: { w: number; h: number }, maxScale = 3) {
  const s = Math.min(maxScale, (view.w * fill) / Math.max(1, box.w), (view.h * fill) / Math.max(1, box.h));
  return { s, tx: view.w / 2 - (box.x + box.w / 2) * s, ty: view.h / 2 - (box.y + box.h / 2) * s };
}
