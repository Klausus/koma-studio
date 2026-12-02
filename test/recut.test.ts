// Volver a cortar la tira: nombres de los tramos nuevos y la lista de imágenes que se guarda en la
// copia local y se rehace al recuperarla.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { InputFile, Manifest, RecutPlan } from 'koma-js';
import { isMade, madeFile, madeImages, nameTramos, renamedFile, restoreImages } from '../src/lib/recut.ts';

const file = (name: string, bytes = [1, 2, 3]): InputFile => ({ name, read: async () => Uint8Array.from(bytes) });
const page = (id: string, image: string) => ({ id, image, width: 10, height: 10 });

test('los tramos nuevos llevan la extensión de su formato; los conservados, la suya', () => {
  const plan = {
    unchanged: false, crossing: 0, unlinked: [],
    tramos: [{ top: 0, bottom: 10, pieces: [] }, { top: 10, bottom: 20, keep: 1, pieces: [] }],
    pages: [page('p1', 'a/001.jpg'), page('p2', 'a/002.jpg')],
  } as RecutPlan;
  nameTramos(plan, () => 'image/png');
  assert.deepEqual(plan.pages.map((p) => p.image), ['a/001.png', 'a/002.jpg']);
});

test('un tramo renombrado lee del original; uno hecho, de sus bytes', async () => {
  const orig = file('a/1.jpg', [9]);
  const r = renamedFile(orig, 'a/001.jpg');
  assert.equal(r.name, 'a/001.jpg');
  assert.deepEqual(await r.read(), Uint8Array.from([9]));
  // Renombrar dos veces sigue apuntando al fichero original.
  assert.equal((renamedFile(r, 'a/003.jpg') as InputFile & { from: string }).from, 'a/1.jpg');
  const m = renamedFile(madeFile('a/002.png', Uint8Array.from([7])), 'a/004.png');
  assert.ok(isMade(m));
  assert.deepEqual(await m.read(), Uint8Array.from([7]));
});

test('copia local: se guardan los tramos hechos y los renombrados, y se rehace la lista', async () => {
  const original = [page('p1', 'a/1.jpg'), page('p2', 'a/2.jpg')];
  const opened = [file('a/1.jpg', [1]), file('a/2.jpg', [2]), file('ComicInfo.xml', [0])];
  // La tira cortada: el tramo 2 se conserva como a/002.jpg y el 1 se rehízo (a/001.png).
  const after = [file('ComicInfo.xml', [0]), madeFile('a/001.png', Uint8Array.from([5])), renamedFile(opened[1], 'a/002.jpg')];
  const saved = madeImages(after);
  assert.deepEqual(Object.keys(saved.images), ['a/001.png']);
  assert.deepEqual(saved.renamed, { 'a/002.jpg': 'a/2.jpg' });

  const doc = { koma: '0.1', pages: [page('p1', 'a/001.png'), page('p2', 'a/002.jpg')] } as Manifest;
  restoreImages(opened, original, doc, saved);
  // Fuera las imágenes originales que ya no son páginas; lo demás (ComicInfo.xml) se queda.
  assert.deepEqual(opened.map((f) => f.name), ['ComicInfo.xml', 'a/001.png', 'a/002.jpg']);
  assert.deepEqual(await opened[1].read(), Uint8Array.from([5]));
  assert.deepEqual(await opened[2].read(), Uint8Array.from([2]));
});

test('copia local de antes de cortar (o deshecha): la lista no cambia', () => {
  const original = [page('p1', 'a/1.jpg')];
  const opened = [file('a/1.jpg')];
  restoreImages(opened, original, { koma: '0.1', pages: original } as Manifest, { images: { 'a/001.png': Uint8Array.from([1]) }, renamed: {} });
  assert.deepEqual(opened.map((f) => f.name), ['a/1.jpg']);
});
