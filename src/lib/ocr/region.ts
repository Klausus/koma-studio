// Preparación de una región para el OCR, sin dependencias del navegador (se prueba en Node): recorte
// con lo de fuera de la forma en blanco, máscara, grises y el tensor de cada línea para PP-OCRv5.
import type { Shape } from 'koma-js';

export interface Rgba { width: number; height: number; data: Uint8Array | Uint8ClampedArray }

/** ¿Está el punto (normalizado a la página) dentro de la forma? */
export function insideShape(s: Shape, x: number, y: number): boolean {
  if (s.type === 'rect') return x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h;
  if (s.type === 'ellipse') return s.rx > 0 && s.ry > 0 && ((x - s.cx) / s.rx) ** 2 + ((y - s.cy) / s.ry) ** 2 <= 1;
  const p = s.points;
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  }
  return c;
}

/** Rectángulo de la forma en píxeles de la página. */
export function shapeBox(s: Shape, pw: number, ph: number) {
  const [x0, y0, x1, y1] = s.type === 'rect' ? [s.x, s.y, s.x + s.w, s.y + s.h]
    : s.type === 'ellipse' ? [s.cx - s.rx, s.cy - s.ry, s.cx + s.rx, s.cy + s.ry]
    : [Math.min(...s.points.map((p) => p[0])), Math.min(...s.points.map((p) => p[1])), Math.max(...s.points.map((p) => p[0])), Math.max(...s.points.map((p) => p[1]))];
  const X0 = Math.max(0, Math.floor(x0 * pw)), Y0 = Math.max(0, Math.floor(y0 * ph));
  const X1 = Math.min(pw, Math.ceil(x1 * pw)), Y1 = Math.min(ph, Math.ceil(y1 * ph));
  return { x: X0, y: Y0, w: Math.max(0, X1 - X0), h: Math.max(0, Y1 - Y0) };
}

/**
 * La región recortada (`crop`, con su esquina en `box` de la página) con lo de fuera de la forma en
 * blanco, la máscara y los grises para buscar las líneas.
 */
export function prepareRegion(crop: Rgba, box: { x: number; y: number }, s: Shape, pw: number, ph: number) {
  const { width: w, height: h } = crop;
  const data = new Uint8Array(crop.data);
  const gray = new Uint8Array(w * h), mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const ok = insideShape(s, (box.x + x + 0.5) / pw, (box.y + y + 0.5) / ph);
    if (ok) {
      mask[i] = 1;
      gray[i] = Math.round(data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114);
    } else {
      gray[i] = 255;
      data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 255;
    }
  }
  return { rgba: { width: w, height: h, data } as Rgba, gray: { width: w, height: h, data: gray }, mask };
}

/** Tensor de una línea para PP-OCRv5: alto 48, ancho proporcional, BGR normalizado a [-1, 1]. */
export function lineTensor(img: Rgba, x0: number, y0: number, w: number, h: number): { data: Float32Array; width: number } {
  const H = 48, W = Math.max(16, Math.min(3200, Math.ceil((w / h) * H)));
  const t = new Float32Array(3 * H * W);
  // Muestreo por área (promedio de los píxeles que caen en cada uno), que al reducir no pierde trazos.
  for (let y = 0; y < H; y++) {
    const sy0 = y0 + (y * h) / H, sy1 = y0 + ((y + 1) * h) / H;
    for (let x = 0; x < W; x++) {
      const sx0 = x0 + (x * w) / W, sx1 = x0 + ((x + 1) * w) / W;
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = Math.floor(sy0); yy < Math.max(Math.floor(sy0) + 1, Math.ceil(sy1)); yy++) {
        for (let xx = Math.floor(sx0); xx < Math.max(Math.floor(sx0) + 1, Math.ceil(sx1)); xx++) {
          const cx = Math.min(img.width - 1, Math.max(0, xx)), cy = Math.min(img.height - 1, Math.max(0, yy));
          const i = (cy * img.width + cx) * 4;
          r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; n++;
        }
      }
      const o = y * W + x;
      t[o] = b / n / 127.5 - 1;
      t[H * W + o] = g / n / 127.5 - 1;
      t[2 * H * W + o] = r / n / 127.5 - 1;
    }
  }
  return { data: t, width: W };
}

/**
 * El rotulado de cómic suele ir todo en mayúsculas, pero el modelo a veces lee alguna en minúscula
 * («El INCREÍBLE»): si casi todo está en mayúsculas, todo.
 */
export function normalizeCase(text: string, lang?: string): string {
  const letters = [...text].filter((c) => c.toLowerCase() !== c.toUpperCase());
  const upper = letters.filter((c) => c === c.toUpperCase()).length;
  return letters.length >= 4 && upper / letters.length >= 0.7 ? text.toLocaleUpperCase(lang) : text;
}
