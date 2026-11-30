// Sugerencias a partir del nombre del archivo (para el asistente de primeros pasos).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guessFromName, looksLikeStrip } from '../src/lib/guess.ts';

test('nombres habituales de tomos, capítulos y números', () => {
  const cases: [string, ReturnType<typeof guessFromName>][] = [
    ['Neon Genesis Evangelion - Tomo 01 (#001-012).cbr', { chapters: { from: '1', to: '12' }, unitType: 'volume', number: '1', series: 'Neon Genesis Evangelion' }],
    ['Tower of God T1 (#001-005) - Piso de Headon.cbr', { chapters: { from: '1', to: '5' }, unitType: 'volume', number: '1', title: 'Piso de Headon', series: 'Tower of God' }],
    ['Akira (Edición Original) - Volumen 01.cbz', { unitType: 'volume', number: '1', edition: 'Edición Original', series: 'Akira' }],
    ['Akira Full Color - Volumen 01.cbr', { unitType: 'volume', number: '1', series: 'Akira Full Color' }],
    ['Marvel Ultimate Edición Integral #001.cbz', { unitType: 'issue', number: '1', series: 'Marvel Ultimate Edición Integral' }],
    ['Arco 02 - Despertar (#11-12).cbz', { chapters: { from: '11', to: '12' }, title: 'Arco 02 - Despertar' }],
    ['Dandadan ~ Ougon no Tama 01.pdf', { number: '1', series: 'Dandadan ~ Ougon no Tama' }],
    ['One Piece v105.cbz', { unitType: 'volume', number: '105', series: 'One Piece' }],
    ['Berserk Capítulo 12.5.cbz', { unitType: 'chapter', number: '12.5', series: 'Berserk' }],
    ['よつばと! 第15巻.epub', { unitType: 'volume', number: '15', series: 'よつばと!' }],
    ['Saga (2012) #054.cbz', { unitType: 'issue', number: '54', series: 'Saga' }],
  ];
  for (const [name, expected] of cases) assert.deepEqual(guessFromName(name), expected, name);
});

test('tira vertical: la mayoría de las páginas mucho más altas que anchas', () => {
  assert.equal(looksLikeStrip([{ width: 720, height: 3300 }, { width: 720, height: 4000 }, { width: 717, height: 1127 }]), true);
  assert.equal(looksLikeStrip([{ width: 1000, height: 1500 }, { width: 1000, height: 1500 }]), false);
});
