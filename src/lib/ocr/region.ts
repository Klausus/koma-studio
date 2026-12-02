// Preparación de una región para el OCR, sin dependencias del navegador (se prueba en Node): recorte
// con lo de fuera de la forma en blanco, máscara, grises y el tensor de cada línea para PP-OCRv5.
import type { Shape } from 'koma-js';
import { joinLines, keepLine, letterHeight, lineParts, textLines } from './lines.ts';
import { fixInvertedMarks, usesInvertedMarks } from './orthography.ts';
import { cleanSpanish, isSpanish } from './spanish.ts';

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

export interface ReadResult { text: string; confidence: number }
/** Ejecuta el modelo sobre el tensor de una línea (o de un trozo). */
export type LineReader = (tensor: { data: Float32Array; width: number }) => Promise<ReadResult>;

/** Recorte de una zona de la página. */
export function cropOf(page: Rgba, box: { x: number; y: number; w: number; h: number }): Rgba {
  const data = new Uint8ClampedArray(box.w * box.h * 4);
  for (let y = 0; y < box.h; y++) {
    const from = ((box.y + y) * page.width + box.x) * 4;
    data.set(page.data.subarray(from, from + box.w * 4), y * box.w * 4);
  }
  return { width: box.w, height: box.h, data };
}

/**
 * Lee el texto de una región de la página: busca sus líneas, las parte por los signos que se
 * reconocen por su forma (¡ ¿ y el guion final), lee cada trozo con el modelo y une el texto.
 * La misma función sirve en el navegador y en Node: solo cambia cómo se ejecuta el modelo.
 */
export async function readRegion(page: Rgba, shape: Shape, read: LineReader, lang?: string): Promise<ReadResult> {
  const box = shapeBox(shape, page.width, page.height);
  if (box.w < 4 || box.h < 4) return { text: '', confidence: 0 };
  const region = prepareRegion(cropOf(page, box), box, shape, page.width, page.height);
  const spanish = usesInvertedMarks(lang);
  const lines = textLines(region.gray, region.mask);
  const H = letterHeight(lines);
  // Los signos vistos por su forma se anotan con un marcador y se deciden al final (¡ o ¿) por el
  // signo de cierre que viene después.
  const MARK = '\u0001';
  const guesses: ('¡' | '¿')[] = [];
  const out: { text: string; confidence: number; hyphen: boolean }[] = [];
  for (const line of lines) {
    const parts = lineParts(line, H, spanish);
    let text = '', conf = 0, chars = 0;
    for (const seg of parts.segments) {
      if (seg.kind === 'mark') { text += (text && !text.endsWith(' ') ? ' ' : '') + MARK; guesses.push(seg.guess); continue; }
      const r = await read(lineTensor(region.rgba, seg.x0, line.y0, seg.x1 - seg.x0 + 1, line.y1 - line.y0 + 1));
      const t = r.text.trim();
      if (!t) continue;
      text += (text && !text.endsWith(MARK) ? ' ' : '') + t;
      conf += r.confidence * t.length; chars += t.length;
    }
    const r = { text, confidence: chars ? conf / chars : text.includes(MARK) ? 1 : 0 };
    if (keepLine({ text: text.replaceAll(MARK, '¡'), confidence: r.confidence })) out.push({ ...r, hyphen: parts.hyphen });
  }
  let text = joinLines(out);
  let k = 0;
  text = text.replace(new RegExp(MARK, 'g'), (_, at: number) => {
    const close = /[!?]/.exec(text.slice(at))?.[0];
    const g = guesses[k++] ?? '¡';
    return close === '!' ? '¡' : close === '?' ? '¿' : g;
  });
  let confidence = out.length ? out.reduce((a, r) => a + r.confidence * r.text.length, 0) / Math.max(1, out.reduce((a, r) => a + r.text.length, 0)) : 0;
  // Reglas del español: letras, acentos y signos permitidos (spanish.ts).
  if (isSpanish(lang)) text = cleanSpanish(text).text;
  if (spanish) {
    // Antes de pasar a mayúsculas: una «i» minúscula al principio de una frase es «¡» mal leído.
    const fixed = fixInvertedMarks(text);
    // Un signo añadido por ortografía y no visto en la imagen: mejor que alguien lo revise.
    if (fixed.changed) { text = fixed.text; confidence = Math.min(confidence, 0.79); }
  }
  text = normalizeCase(text, lang);
  return { text, confidence };
}
