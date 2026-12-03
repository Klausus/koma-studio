// Códigos de idioma de cada motor a partir de las etiquetas BCP 47 del cómic.
const parts = (tag: string) => {
  const [lang, ...rest] = tag.split('-');
  const script = rest.find((p) => p.length === 4);
  const region = rest.find((p) => p.length === 2 || /^\d{3}$/.test(p));
  return { lang: lang.toLowerCase(), script: script?.toLowerCase(), region: region?.toUpperCase() };
};
/** Chino tradicional: escritura Hant o región de Taiwán, Hong Kong o Macao. */
const traditional = (t: ReturnType<typeof parts>) => t.script === 'hant' || ['TW', 'HK', 'MO'].includes(t.region ?? '');

/** Traductor de Chrome: el idioma, y para el chino «zh» o «zh-Hant». */
export function chromeLang(tag: string) {
  const t = parts(tag);
  return t.lang === 'zh' && traditional(t) ? 'zh-Hant' : t.lang;
}

/** Google Cloud Translation: el idioma; chino zh-CN o zh-TW; hebreo «iw» también vale como «he». */
export function googleLang(tag: string) {
  const t = parts(tag);
  if (t.lang === 'zh') return traditional(t) ? 'zh-TW' : 'zh-CN';
  return t.lang;
}

/** DeepL: el origen sin variante; el destino con ella en inglés, portugués y chino. */
export function deeplLang(tag: string, target: boolean) {
  const t = parts(tag);
  if (!target) return t.lang.toUpperCase();
  if (t.lang === 'en') return t.region === 'GB' ? 'EN-GB' : 'EN-US';
  if (t.lang === 'pt') return t.region === 'PT' ? 'PT-PT' : 'PT-BR';
  if (t.lang === 'zh') return traditional(t) ? 'ZH-HANT' : 'ZH-HANS';
  return t.lang.toUpperCase();
}
