// Rotulado: un punto dentro de la forma del bocadillo, con margen.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { insideShape } from '../src/lib/lettering-fit.ts';

const box = { x0: 0, y0: 0, x1: 1, y1: 1 };
test('elipse: el centro sí, las esquinas de su caja no, y el margen cuenta', () => {
  const e = { type: 'ellipse' as const, cx: 0.5, cy: 0.5, rx: 0.5, ry: 0.5 };
  assert.equal(insideShape(e, box, 0.5, 0.5), true);
  assert.equal(insideShape(e, box, 0.05, 0.05), false);
  assert.equal(insideShape(e, box, 0.5, 0.03, 0), true);
  assert.equal(insideShape(e, box, 0.5, 0.03, 0.1), false);
});
test('polígono: encogido hacia su centro', () => {
  const tri = { type: 'polygon' as const, points: [[0, 1], [0.5, 0], [1, 1]] as [number, number][] };
  assert.equal(insideShape(tri, box, 0.5, 0.7), true);
  assert.equal(insideShape(tri, box, 0.1, 0.2), false);
  assert.equal(insideShape(tri, box, 0.5, 0.98, 0), true);
  assert.equal(insideShape(tri, box, 0.5, 0.98, 0.1), false);
});
