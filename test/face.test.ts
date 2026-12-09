// Paralaje con la cámara: qué cara se sigue y cómo su desplazamiento mueve el dibujo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestFace, facePose, FACE_RANGE } from '../src/lib/face/detect.ts';

test('se sigue la cara más grande que pasa el umbral (la de quien lee)', () => {
  // Tres candidatas: una pequeña segura, una grande segura y una enorme dudosa.
  const scores = new Float32Array([0.1, 0.9, 0.05, 0.95, 0.6, 0.4]);
  const boxes = new Float32Array([0.1, 0.1, 0.2, 0.2, 0.4, 0.3, 0.7, 0.8, 0, 0, 1, 1]);
  const f = bestFace(scores, boxes)!;
  assert.ok(Math.abs(f.cx - 0.55) < 1e-6 && Math.abs(f.cy - 0.55) < 1e-6);
  assert.equal(bestFace(new Float32Array([0.9, 0.1]), new Float32Array([0, 0, 1, 1])), null);
});

test('cabeza a la derecha de quien lee (izquierda de la imagen) = postura a la derecha', () => {
  const n = { x: 0.5, y: 0.5 };
  assert.ok(facePose({ cx: 0.4, cy: 0.5 }, n, 0.75).x > 0);
  assert.ok(facePose({ cx: 0.6, cy: 0.5 }, n, 0.75).x < 0);
  // Abajo en la imagen = abajo, como el puntero.
  assert.ok(facePose({ cx: 0.5, cy: 0.6 }, n, 0.75).y > 0);
  // Al llegar al recorrido máximo, el desplazamiento máximo; más allá no pasa de 1.
  assert.ok(Math.abs(facePose({ cx: 0.5 - FACE_RANGE, cy: 0.5 }, n, 0.75).x - 1) < 1e-9);
  assert.equal(facePose({ cx: 0, cy: 0.5 }, n, 0.75).x, 1);
  // El temblor de la detección no mueve nada.
  assert.deepEqual(facePose({ cx: 0.501, cy: 0.499 }, n, 0.75), { x: 0, y: 0 });
});
