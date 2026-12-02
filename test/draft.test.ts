// La ficha que se edita en el editor: se cambia el idioma que se ve sin perder los demás.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Manifest } from 'koma-js';
import { applyMetadata, draftFromDoc } from '../src/lib/draft.ts';
import type { Opened } from '../src/lib/open.ts';

const doc = (): Manifest => ({
  koma: '0.1',
  metadata: {
    readingDirection: 'rtl', layout: 'paged', categories: ['manga'],
    title: { ja: 'アキラ', es: 'Akira' }, series: { title: { und: 'Akira' } }, synopsis: { es: 'Neo-Tokio, 2019.', en: 'Neo-Tokyo, 2019.' },
  },
  translations: [{ id: 'es', lang: 'es', lettering: 'image' }],
  pages: [{ id: 'p1', image: '1.jpg', width: 10, height: 15 }],
});
const opened = (m: Manifest) => ({ name: 'a', fileName: 'Akira 01.cbz', origin: 'koma', isKoma: true, manifest: m, files: [], translations: [], extra: [], warnings: [], pack: {} }) as Opened;

test('sin tocar nada, la ficha queda igual (sin deducir el número del nombre del archivo)', () => {
  const m = doc();
  // Solo cambia «und», que pasa a ser el idioma de las imágenes.
  assert.deepEqual(applyMetadata(m, draftFromDoc(opened(m), m)), { ...m.metadata, series: { title: { es: 'Akira' } } });
});

test('se cambia el texto del idioma que se ve y se conservan los demás', () => {
  const m = doc();
  const d = draftFromDoc(opened(m), m);
  assert.equal(d.title.value, 'アキラ');
  d.title.value = 'AKIRA';
  d.series.value = 'Akira (Otomo)';
  d.synopsis.value = 'Neo-Tokio, año 2019.';
  const md = applyMetadata(m, d);
  assert.deepEqual(md.title, { ja: 'AKIRA', es: 'Akira' });
  // «und» pasa al idioma de las imágenes.
  assert.deepEqual(md.series?.title, { es: 'Akira (Otomo)' });
  assert.deepEqual(md.synopsis, { es: 'Neo-Tokio, año 2019.', en: 'Neo-Tokyo, 2019.' });
  // Vaciar el que se ve quita solo ese.
  d.synopsis.value = '';
  assert.deepEqual(applyMetadata(m, d).synopsis, { en: 'Neo-Tokyo, 2019.' });
});
