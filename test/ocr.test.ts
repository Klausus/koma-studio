// Partes puras del OCR: líneas de una región, unión del texto, descodificación CTC y mayúsculas.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ctcDecode, joinLines, keepLine, textLines } from '../src/lib/ocr/lines.ts';
import { normalizeCase, prepareRegion } from '../src/lib/ocr/region.ts';

/** Región de 300×200 en blanco con tres líneas de «letras» (rectangulitos negros) y un contorno. */
function region() {
  const w = 300, h = 200, data = new Uint8Array(w * h).fill(255);
  for (const [ly, n] of [[40, 8], [90, 10], [140, 6]]) {
    for (let k = 0; k < n; k++) {
      const x0 = 150 - (n * 20) / 2 + k * 20;
      for (let y = ly; y < ly + 24; y++) for (let x = x0; x < x0 + 12; x++) data[y * w + x] = 0;
    }
  }
  // Acento sobre la primera letra de la línea de abajo.
  for (let y = 132; y < 136; y++) for (let x = 93; x < 99; x++) data[y * w + x] = 0;
  // Contorno del bocadillo (toca el borde de la máscara).
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = ((x - 150) / 148) ** 2 + ((y - 100) / 98) ** 2;
    if (d <= 1) mask[y * w + x] = 1;
    if (d <= 1 && d > 0.9) data[y * w + x] = 0;
  }
  return { gray: { width: w, height: h, data }, mask };
}

test('líneas de una región: tres, de arriba abajo, con el acento en la suya y sin el contorno', () => {
  const { gray, mask } = region();
  const lines = textLines(gray, mask);
  assert.equal(lines.length, 3, JSON.stringify(lines));
  assert.ok(lines[0].y0 < lines[1].y0 && lines[1].y0 < lines[2].y0);
  assert.ok(lines[2].y0 <= 132, 'el acento va con su línea');
  assert.ok(lines.every((l) => l.x1 - l.x0 < 260), 'el contorno no cuenta');
});

test('unir líneas: guiones de final de línea, puntuación y ceros', () => {
  assert.equal(joinLines(['ESTO VA A CAM-', 'BIAR UN MONTÓN.', '¿ EN UN', 'PARQUE ?']), 'ESTO VA A CAMBIAR UN MONTÓN. ¿EN UN PARQUE?');
  assert.equal(joinLines(['DE 5O PUNTOS']), 'DE 50 PUNTOS');
  assert.ok(!keepLine({ text: 'n', confidence: 0.4 }) && keepLine({ text: 'YA', confidence: 0.95 }));
});

test('CTC: sin repetidos ni vacíos, y confianza media', () => {
  // Pasos: H H _ O L L _ A  (0 = vacío) con diccionario [H, O, L, A]
  const steps = [1, 1, 0, 2, 3, 3, 0, 4], classes = 5;
  const probs = new Float32Array(steps.length * classes);
  steps.forEach((c, t) => { probs[t * classes + c] = 0.9; });
  const r = ctcDecode(probs, steps.length, classes, ['H', 'O', 'L', 'A']);
  assert.equal(r.text, 'HOLA');
  assert.ok(Math.abs(r.confidence - 0.9) < 1e-6);
});

test('mayúsculas del rotulado y recorte con lo de fuera en blanco', () => {
  assert.equal(normalizeCase('El INCREÍBLE TRABAJO de PROTEGER', 'es'), 'EL INCREÍBLE TRABAJO DE PROTEGER');
  assert.equal(normalizeCase('Hola, ¿qué tal?', 'es'), 'Hola, ¿qué tal?');
  const crop = { width: 10, height: 10, data: new Uint8Array(400).fill(0) };
  const r = prepareRegion(crop, { x: 0, y: 0 }, { type: 'ellipse', cx: 0.5, cy: 0.5, rx: 0.3, ry: 0.3 }, 10, 10);
  assert.equal(r.mask[0], 0);
  assert.equal(r.gray.data[0], 255);
  assert.equal(r.mask[55], 1);
});
