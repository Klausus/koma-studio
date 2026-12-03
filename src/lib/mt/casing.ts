// El rotulado de cómic suele ir en mayúsculas, y los traductores frase a frase (entrenados con texto
// normal) se confunden con ellas: «EH, EH, ¿QUÉ PASA, TÍO?» → «HEY, UH, WHAT'S WRITING, UNCLE?», pero
// «Eh, eh, ¿qué pasa, tío?» → «Hey, hey, what's up, man?». Antes de traducir se pasa a minúsculas con
// mayúscula al empezar cada frase; la traducción se devuelve en mayúsculas, como el original.

/** ¿Está casi todo en mayúsculas? */
export function isUpper(text: string) {
  const letters = [...text].filter((c) => c.toLowerCase() !== c.toUpperCase());
  return letters.length >= 3 && letters.filter((c) => c === c.toUpperCase()).length / letters.length >= 0.7;
}

/** Minúsculas, con mayúscula al principio y tras un punto, una exclamación o una interrogación. */
export function sentenceCase(text: string, lang?: string) {
  const low = text.toLocaleLowerCase(lang);
  return low.replace(/(^|[.!?…。！？]\s*|[¡¿]\s*)(\p{L})/gu, (_, pre: string, c: string) => pre + c.toLocaleUpperCase(lang));
}

/** Prepara un texto para traducirlo y devuelve cómo dejar la traducción. */
export function forMt(text: string, from: string, to: string): { text: string; back: (t: string) => string } {
  if (!isUpper(text)) return { text, back: (t) => t };
  return { text: sentenceCase(text, from), back: (t) => t.toLocaleUpperCase(to) };
}
