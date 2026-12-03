// Traducción automática: códigos de idioma de cada motor y lectura de la respuesta de un LLM.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromeLang, deeplLang, googleLang } from '../src/lib/mt/langs.ts';
import { parseResult, userPrompt } from '../src/lib/mt/prompt.ts';

test('códigos de idioma de cada motor', () => {
  assert.equal(chromeLang('es-ES'), 'es');
  assert.equal(chromeLang('zh-Hant'), 'zh-Hant');
  assert.equal(chromeLang('zh-TW'), 'zh-Hant');
  assert.equal(chromeLang('zh-Hans'), 'zh');
  assert.equal(googleLang('zh-Hant'), 'zh-TW');
  assert.equal(googleLang('es-419'), 'es');
  assert.equal(deeplLang('ja', false), 'JA');
  assert.equal(deeplLang('en', true), 'EN-US');
  assert.equal(deeplLang('en-GB', true), 'EN-GB');
  assert.equal(deeplLang('pt', true), 'PT-BR');
  assert.equal(deeplLang('zh-Hant', true), 'ZH-HANT');
  assert.equal(deeplLang('es-ES', true), 'ES');
});

const req = { from: 'ja', to: 'es', items: [{ id: 'a', text: 'おい！', page: 0 }, { id: 'b', text: 'ドン', page: 0, kind: 'sfx' }] };

test('el pedido lleva los textos con su tipo y lo anterior traducido', () => {
  const p = userPrompt({ ...req, context: [{ text: 'やあ', translation: 'Hola' }], about: '«Akira» · manga' });
  const body = JSON.parse(p.split('\n\n')[1]);
  assert.deepEqual(body.earlier_translations, [{ text: 'やあ', translation: 'Hola' }]);
  assert.deepEqual(body.texts.map((t: { id: string; type: string }) => [t.id, t.type]), [['a', 'text'], ['b', 'sound effect']]);
});

test('la respuesta se lee aunque venga con texto alrededor, y solo con los ids pedidos', () => {
  assert.deepEqual(parseResult('{"translations":[{"id":"a","text":" ¡Eh! "},{"id":"b","text":"¡Bum!"},{"id":"x","text":"?"}]}', req), { a: '¡Eh!', b: '¡Bum!' });
  assert.deepEqual(parseResult('Aquí está:\n```json\n{"translations":[{"id":"a","text":"¡Eh!"}]}\n```', req), { a: '¡Eh!' });
  // Algunos modelos responden { "id": "texto" }.
  assert.deepEqual(parseResult('{"a":"¡Eh!","b":"¡Bum!"}', req), { a: '¡Eh!', b: '¡Bum!' });
  assert.throws(() => parseResult('No puedo.', req));
});

import { bergamotLang, bergamotRoute } from '../src/lib/mt/bergamot-packs.ts';
import { forMt, isUpper, sentenceCase } from '../src/lib/mt/casing.ts';

test('Firefox Translations: directo con el inglés y, si no, pasando por él', () => {
  assert.deepEqual(bergamotRoute('es-ES', 'en')?.map((m) => m.pair), ['es-en']);
  assert.deepEqual(bergamotRoute('ja', 'es-419')?.map((m) => m.pair), ['ja-en', 'en-es']);
  assert.deepEqual(bergamotRoute('zh-Hant', 'es')?.map((m) => m.pair), ['zh_hant-en', 'en-es']);
  assert.equal(bergamotRoute('es', 'es-ES'), undefined);
  assert.equal(bergamotLang('zh-TW'), 'zh_hant');
});

test('mayúsculas del rotulado: se traduce en minúsculas y se devuelve en mayúsculas', () => {
  assert.equal(isUpper('EH, EH, ¿QUÉ PASA, TÍO?'), true);
  assert.equal(isUpper('Eh, ¿qué pasa?'), false);
  assert.equal(sentenceCase('EH, EH, ¿QUÉ PASA, TÍO? ¡VAMOS! YA VOY.', 'es'), 'Eh, eh, ¿Qué pasa, tío? ¡Vamos! Ya voy.');
  const p = forMt('¡VAMOS, KANEDA!', 'es', 'en');
  assert.equal(p.text, '¡Vamos, kaneda!');
  assert.equal(p.back("Come on, Kaneda!"), 'COME ON, KANEDA!');
  assert.equal(forMt('Hola', 'es', 'en').back('Hello'), 'Hello');
});
