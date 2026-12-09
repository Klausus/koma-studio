// Lo común al worker de la cara y a quien lo usa: el tamaño de entrada de UltraFace RFB-320 y cómo se
// elige la cara de quien lee entre las detectadas.

export const FACE_W = 320, FACE_H = 240;
const MIN_SCORE = 0.7;

/** Centro y tamaño de la cara, de 0 a 1 respecto al fotograma (sin espejo). */
export interface Face { cx: number; cy: number; w: number; h: number; score: number }

/**
 * La cara más grande (por área y confianza) de las que pasan el umbral: la de quien está delante.
 * `scores`: [N, 2] (fondo, cara); `boxes`: [N, 4] esquinas normalizadas (x0, y0, x1, y1).
 */
export function bestFace(scores: Float32Array, boxes: Float32Array, minScore = MIN_SCORE): Face | null {
  let best: Face | null = null, bestKey = 0;
  for (let i = 0; i < scores.length / 2; i++) {
    const score = scores[i * 2 + 1];
    if (score < minScore) continue;
    const x0 = boxes[i * 4], y0 = boxes[i * 4 + 1], x1 = boxes[i * 4 + 2], y1 = boxes[i * 4 + 3];
    const w = x1 - x0, h = y1 - y0;
    if (w <= 0 || h <= 0) continue;
    const key = w * h * score;
    if (key > bestKey) { bestKey = key; best = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w, h, score }; }
  }
  return best;
}

/** Cuánto hay que mover la cabeza (en fracción del ancho de la imagen) para el desplazamiento máximo. */
export const FACE_RANGE = 0.22;
/** Por debajo de esto no se mueve (el temblor de la detección). */
export const FACE_DEAD = 0.004;

/**
 * Postura del paralaje (−1…1) por el desplazamiento de la cara respecto a su reposo. Sin espejo: la
 * derecha de quien lee es la izquierda de la imagen. `aspect`: alto / ancho reales de la cámara (el eje
 * vertical se mide en la misma unidad que el horizontal).
 */
export function facePose(f: { cx: number; cy: number }, neutral: { x: number; y: number }, aspect: number) {
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const dx = neutral.x - f.cx, dy = (f.cy - neutral.y) * aspect;
  return { x: clamp(Math.abs(dx) < FACE_DEAD ? 0 : dx / FACE_RANGE), y: clamp(Math.abs(dy) < FACE_DEAD ? 0 : dy / FACE_RANGE) };
}
