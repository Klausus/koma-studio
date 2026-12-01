// Líneas de texto dentro de una región (bocadillo, cartela): el modelo de reconocimiento lee una
// línea cada vez. La región llega ya recortada y con lo de fuera de su forma en blanco.
//
// Se separa la tinta del papel (umbral de Otsu), se buscan las manchas (letras), se descartan las
// que tocan el borde (restos del contorno del bocadillo) y se agrupan por altura en líneas. Las
// manchas pequeñas (acentos, puntos de ¡ ¿ i) se unen a la línea que tienen debajo o encima.

export interface Gray { width: number; height: number; data: Uint8Array }
export interface LineBox { x0: number; y0: number; x1: number; y1: number }

/** Umbral de Otsu sobre el histograma de grises. */
function otsu(data: Uint8Array): number {
  const hist = new Float64Array(256);
  for (const v of data) hist[v]++;
  const total = data.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, t = 128;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; t = i; }
  }
  return t;
}

interface Blob { x0: number; y0: number; x1: number; y1: number; n: number }

/**
 * `mask` (1 = dentro de la forma de la región) permite quitar lo que toca el contorno sin encoger la
 * forma: así no se pierden las líneas que están cerca del borde.
 */
export function textLines(g: Gray, mask?: Uint8Array): LineBox[] {
  const { width: w, height: h, data } = g;
  const edge = (i: number) => {
    if (!mask) return false;
    const x = i % w, y = (i / w) | 0;
    return (x > 0 && !mask[i - 1]) || (x < w - 1 && !mask[i + 1]) || (y > 0 && !mask[i - w]) || (y < h - 1 && !mask[i + w]);
  };
  if (w < 4 || h < 4) return [];
  const t = Math.min(200, Math.max(60, otsu(data)));
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (data[i] < t) ink[i] = 1;

  // Manchas (8 vecinos).
  const seen = new Uint8Array(w * h);
  const q = new Int32Array(w * h);
  const blobs: Blob[] = [];
  for (let s = 0; s < w * h; s++) {
    if (!ink[s] || seen[s]) continue;
    let head = 0, tail = 0;
    const b: Blob = { x0: w, y0: h, x1: 0, y1: 0, n: 0 };
    let onEdge = false;
    q[tail++] = s; seen[s] = 1;
    while (head < tail) {
      const i = q[head++], x = i % w, y = (i / w) | 0;
      b.n++;
      if (!onEdge && edge(i)) onEdge = true;
      if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = yy * w + xx;
        if (ink[j] && !seen[j]) { seen[j] = 1; q[tail++] = j; }
      }
    }
    // Lo que toca el borde es el contorno del bocadillo; lo enorme, dibujo.
    const touches = onEdge || b.x0 === 0 || b.y0 === 0 || b.x1 === w - 1 || b.y1 === h - 1;
    const bh = b.y1 - b.y0 + 1, bw = b.x1 - b.x0 + 1;
    if (touches || bh > h * 0.5 || bw > w * 0.9 || b.n < 2) continue;
    blobs.push(b);
  }
  if (!blobs.length) return [];
  const hs = blobs.filter((b) => b.n >= 4 && b.y1 - b.y0 >= 2).map((b) => b.y1 - b.y0 + 1).sort((a, b) => a - b);
  if (!hs.length) return [];
  const med = hs[hs.length >> 1];
  const big = blobs.filter((b) => b.y1 - b.y0 + 1 >= med * 0.45);
  const small = blobs.filter((b) => b.y1 - b.y0 + 1 < med * 0.45);

  // Líneas: manchas que se solapan en vertical.
  big.sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1));
  const lines: LineBox[] = [];
  for (const b of big) {
    const bh = b.y1 - b.y0 + 1;
    const line = lines.find((l) => {
      const ov = Math.min(l.y1, b.y1) - Math.max(l.y0, b.y0) + 1;
      return ov >= Math.min(bh, l.y1 - l.y0 + 1) * 0.4;
    });
    if (line) { line.x0 = Math.min(line.x0, b.x0); line.x1 = Math.max(line.x1, b.x1); line.y0 = Math.min(line.y0, b.y0); line.y1 = Math.max(line.y1, b.y1); }
    else lines.push({ ...b });
  }
  // Acentos y puntos: a la línea más cercana en vertical (si está cerca).
  for (const s of small) {
    const cy = (s.y0 + s.y1) / 2, cx = (s.x0 + s.x1) / 2;
    let best: LineBox | undefined, bd = Infinity;
    for (const l of lines) {
      if (cx < l.x0 - med || cx > l.x1 + med) continue;
      const d = cy < l.y0 ? l.y0 - cy : cy > l.y1 ? cy - l.y1 : 0;
      if (d < bd) { bd = d; best = l; }
    }
    if (best && bd <= med * 0.8) { best.x0 = Math.min(best.x0, s.x0); best.x1 = Math.max(best.x1, s.x1); best.y0 = Math.min(best.y0, s.y0); best.y1 = Math.max(best.y1, s.y1); }
  }
  // Las «líneas» mucho más bajas que las de texto son trazos sueltos del dibujo.
  const lh = lines.map((l) => l.y1 - l.y0 + 1).sort((a, b) => a - b);
  const medLine = lh[lh.length >> 1];
  // Margen alrededor de cada línea, como en los datos con los que se entrenó el modelo.
  return lines
    .filter((l) => l.y1 - l.y0 + 1 >= medLine * 0.55)
    .sort((a, b) => a.y0 - b.y0)
    .map((l) => {
      const lh = l.y1 - l.y0 + 1;
      return {
        x0: Math.max(0, Math.round(l.x0 - lh * 0.3)), x1: Math.min(w - 1, Math.round(l.x1 + lh * 0.3)),
        y0: Math.max(0, Math.round(l.y0 - lh * 0.15)), y1: Math.min(h - 1, Math.round(l.y1 + lh * 0.15)),
      };
    });
}

/**
 * Une las líneas en un texto: los guiones de final de línea (palabras partidas, muy comunes en el
 * rotulado de cómic) se quitan; lo demás se une con un espacio.
 */
export function joinLines(lines: string[]): string {
  let out = '';
  for (const raw of lines) {
    const l = raw.trim();
    if (!l) continue;
    if (!out) { out = l; continue; }
    if (/\p{L}[-‐]$/u.test(out) && /^\p{L}/u.test(l)) out = out.slice(0, -1) + l;
    else out += ` ${l}`;
  }
  return out
    .replace(/\s+([,.;:!?…»)])/g, '$1').replace(/([¡¿«(])\s+/g, '$1')
    // La O y el 0 se confunden: entre cifras, es un cero.
    .replace(/(?<=\d)[Oo]|[Oo](?=\d)/g, '0');
}

/** Quita lo que no es texto: «líneas» de uno o dos caracteres leídas con poca seguridad (dibujo). */
export function keepLine(r: { text: string; confidence: number }): boolean {
  const t = r.text.trim();
  return !!t && !(t.length <= 2 && r.confidence < 0.75);
}

/** Descodificación CTC voraz: el índice más probable en cada paso, sin repetidos ni el vacío (0). */
export function ctcDecode(probs: Float32Array, steps: number, classes: number, chars: string[]): { text: string; confidence: number } {
  let text = '', prev = -1, conf = 0, n = 0;
  for (let t = 0; t < steps; t++) {
    let best = 0, bp = -Infinity;
    const o = t * classes;
    for (let c = 0; c < classes; c++) if (probs[o + c] > bp) { bp = probs[o + c]; best = c; }
    if (best !== 0 && best !== prev) { text += chars[best - 1] ?? ''; conf += bp; n++; }
    prev = best;
  }
  return { text, confidence: n ? conf / n : 0 };
}
