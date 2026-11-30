// Geometría de las formas de Koma en coordenadas normalizadas (0–1): caja, centro, mover, ajustar
// y saber qué hay bajo el puntero.
import type { Shape } from 'koma-js';

export type Pt = [number, number];
export interface Box { x0: number; y0: number; x1: number; y1: number }

export const r4 = (v: number) => Math.round(v * 1e4) / 1e4;
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function bbox(s: Shape): Box {
  if (s.type === 'rect') return { x0: s.x, y0: s.y, x1: s.x + s.w, y1: s.y + s.h };
  if (s.type === 'ellipse') return { x0: s.cx - s.rx, y0: s.cy - s.ry, x1: s.cx + s.rx, y1: s.cy + s.ry };
  const xs = s.points.map((p) => p[0]), ys = s.points.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

export function center(s: Shape): Pt {
  const b = bbox(s);
  return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
}

/** Desplaza una forma sin que se salga de la página. */
export function translate(s: Shape, dx: number, dy: number): Shape {
  const b = bbox(s);
  dx = Math.min(1 - b.x1, Math.max(-b.x0, dx));
  dy = Math.min(1 - b.y1, Math.max(-b.y0, dy));
  if (s.type === 'rect') return { ...s, x: r4(s.x + dx), y: r4(s.y + dy) };
  if (s.type === 'ellipse') return { ...s, cx: r4(s.cx + dx), cy: r4(s.cy + dy) };
  return { ...s, points: s.points.map(([x, y]) => [r4(x + dx), r4(y + dy)] as Pt) };
}

/** Rectángulo a partir de dos esquinas cualesquiera, dentro de la página. */
export function rectFrom(a: Pt, b: Pt): Shape {
  const x0 = clamp01(Math.min(a[0], b[0])), y0 = clamp01(Math.min(a[1], b[1]));
  const x1 = clamp01(Math.max(a[0], b[0])), y1 = clamp01(Math.max(a[1], b[1]));
  return { type: 'rect', x: r4(x0), y: r4(y0), w: r4(x1 - x0), h: r4(y1 - y0) };
}

/** Elipse inscrita en el rectángulo de dos esquinas. */
export function ellipseFrom(a: Pt, b: Pt): Shape {
  const r = rectFrom(a, b) as Extract<Shape, { type: 'rect' }>;
  return { type: 'ellipse', cx: r4(r.x + r.w / 2), cy: r4(r.y + r.h / 2), rx: r4(r.w / 2), ry: r4(r.h / 2) };
}

export const isTiny = (s: Shape, min = 0.01) => { const b = bbox(s); return b.x1 - b.x0 < min || b.y1 - b.y0 < min; };

/** ¿Está el punto dentro de la forma? */
export function contains(s: Shape, [x, y]: Pt): boolean {
  if (s.type === 'rect') return x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h;
  if (s.type === 'ellipse') return s.rx > 0 && s.ry > 0 && ((x - s.cx) / s.rx) ** 2 + ((y - s.cy) / s.ry) ** 2 <= 1;
  let c = false;
  const p = s.points;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  }
  return c;
}

/** Área (para elegir la forma más pequeña cuando hay varias bajo el puntero). */
export function area(s: Shape): number {
  if (s.type === 'rect') return s.w * s.h;
  if (s.type === 'ellipse') return Math.PI * s.rx * s.ry;
  return Math.abs(s.points.reduce((a, p, i) => { const q = s.points[(i + 1) % s.points.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
}

/** Tiradores de una forma: id del tirador y su posición. */
export function handles(s: Shape): { id: string; p: Pt }[] {
  if (s.type === 'polygon') return s.points.map((p, i) => ({ id: `v${i}`, p }));
  const b = bbox(s);
  const mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2;
  if (s.type === 'ellipse') return [{ id: 'n', p: [mx, b.y0] }, { id: 's', p: [mx, b.y1] }, { id: 'w', p: [b.x0, my] }, { id: 'e', p: [b.x1, my] }];
  return [
    { id: 'nw', p: [b.x0, b.y0] }, { id: 'n', p: [mx, b.y0] }, { id: 'ne', p: [b.x1, b.y0] }, { id: 'e', p: [b.x1, my] },
    { id: 'se', p: [b.x1, b.y1] }, { id: 's', p: [mx, b.y1] }, { id: 'sw', p: [b.x0, b.y1] }, { id: 'w', p: [b.x0, my] },
  ];
}

/** Arrastra un tirador de la forma original `s` hasta `p`. */
export function dragHandle(s: Shape, id: string, p: Pt): Shape {
  const q: Pt = [r4(clamp01(p[0])), r4(clamp01(p[1]))];
  if (s.type === 'polygon') {
    const i = Number(id.slice(1));
    return { ...s, points: s.points.map((pt, k) => (k === i ? q : pt)) };
  }
  const b = bbox(s);
  let { x0, y0, x1, y1 } = b;
  if (id.includes('n')) y0 = q[1];
  if (id.includes('s')) y1 = q[1];
  if (id.includes('w')) x0 = q[0];
  if (id.includes('e')) x1 = q[0];
  if (s.type === 'ellipse') {
    // Las elipses se estiran desde el centro opuesto: un tirador mueve un lado.
    return ellipseFrom([x0, y0], [x1, y1]);
  }
  return rectFrom([x0, y0], [x1, y1]);
}

/** Inserta un vértice en el lado del polígono más cercano al punto. */
export function insertVertex(s: Extract<Shape, { type: 'polygon' }>, p: Pt): Shape {
  let best = 0, bestD = Infinity;
  s.points.forEach((a, i) => {
    const b = s.points[(i + 1) % s.points.length];
    const len2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1e-9;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / len2));
    const d = Math.hypot(p[0] - (a[0] + t * (b[0] - a[0])), p[1] - (a[1] + t * (b[1] - a[1])));
    if (d < bestD) { bestD = d; best = i; }
  });
  const pts = [...s.points];
  pts.splice(best + 1, 0, [r4(clamp01(p[0])), r4(clamp01(p[1]))]);
  return { ...s, points: pts };
}

export type ShapeType = Shape['type'];
type Polygon = Extract<Shape, { type: 'polygon' }>;

/**
 * Convierte una forma en otra conservando lo que ocupa: el rectángulo pasa a polígono con sus cuatro
 * esquinas (para ajustarlo después), la elipse a un polígono de 12 lados que la sigue, y cualquiera a
 * rectángulo o elipse a partir de su caja.
 */
export function convertShape(s: Shape, type: ShapeType): Shape {
  if (s.type === type) return s;
  const b = bbox(s);
  if (type === 'rect') return rectFrom([b.x0, b.y0], [b.x1, b.y1]);
  if (type === 'ellipse') return ellipseFrom([b.x0, b.y0], [b.x1, b.y1]);
  if (s.type === 'ellipse') {
    const n = 12;
    const points = Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return [r4(clamp01(s.cx + s.rx * Math.cos(a))), r4(clamp01(s.cy + s.ry * Math.sin(a)))] as Pt;
    });
    return { type: 'polygon', points };
  }
  return { type: 'polygon', points: [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([x, y]) => [r4(x), r4(y)] as Pt) };
}

/** Punto medio de cada lado del polígono (el lado i va del vértice i al siguiente). */
export function midpoints(s: Polygon): Pt[] {
  return s.points.map((a, i) => {
    const b = s.points[(i + 1) % s.points.length];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Pt;
  });
}

/** Añade un vértice en el lado `edge`, en el punto `p` (por defecto, su punto medio). */
export function insertOnEdge(s: Polygon, edge: number, p = midpoints(s)[edge]): Polygon {
  const pts = [...s.points];
  pts.splice(edge + 1, 0, [r4(clamp01(p[0])), r4(clamp01(p[1]))]);
  return { ...s, points: pts };
}

/** Lado más largo (donde añadir un vértice cuando no se dice dónde). */
export function longestEdge(s: Polygon, aspect = 1): number {
  let best = 0, len = -1;
  s.points.forEach((a, i) => {
    const b = s.points[(i + 1) % s.points.length];
    const l = Math.hypot((b[0] - a[0]) * aspect, b[1] - a[1]);
    if (l > len) { len = l; best = i; }
  });
  return best;
}

/** Quita un vértice; un polígono necesita al menos tres. */
export function removeVertex(s: Polygon, i: number): Polygon {
  return s.points.length > 3 ? { ...s, points: s.points.filter((_, k) => k !== i) } : s;
}
