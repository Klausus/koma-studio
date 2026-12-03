// Genera src/lib/mt/bergamot-models.ts: el catálogo de modelos de traducción de Firefox Translations
// (Bergamot, de Mozilla; MPL-2.0) que la aplicación puede instalar. Lee el registro público de Mozilla
// y, para cada par con el inglés publicado en Firefox, elige la versión «base-memory» (casi la misma
// calidad que «base» con menos memoria) y anota rutas, tamaños y la huella del modelo.
// Se ejecuta a mano cuando se quiera actualizar: `node scripts/mt-catalog.ts`.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REGISTRY = 'https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data/db/models.json';
interface Entry {
  architecture: string; releaseStatus?: string | null; sourceLanguage: string; targetLanguage: string;
  files: Record<string, { path: string; uncompressedSize?: number; uncompressedHash?: string }>;
  metrics?: Record<string, { comet22?: number }>;
}
const reg = await (await fetch(REGISTRY)).json() as { generated: string; baseUrl: string; models: Record<string, Entry[]> };
const released = (e: Entry) => (e.releaseStatus ?? '').startsWith('Release');
const ORDER = ['base-memory', 'base', 'tiny'];
const size = async (path: string) => Number((await fetch(`${reg.baseUrl}/${path}`, { method: 'HEAD' })).headers.get('content-length'));

const out: unknown[] = [];
for (const [pair, entries] of Object.entries(reg.models).sort()) {
  const e = entries.filter(released).sort((a, b) => ORDER.indexOf(a.architecture) - ORDER.indexOf(b.architecture))[0];
  if (!e || (e.sourceLanguage !== 'en' && e.targetLanguage !== 'en')) continue;
  const f = e.files;
  const vocabs = ['vocab', 'srcVocab', 'trgVocab'].filter((k) => f[k]).map((k) => f[k].path);
  const files = [f.model.path, f.lexicalShortlist.path, ...vocabs];
  const sizes = await Promise.all(files.map(size));
  out.push({
    pair, from: e.sourceLanguage, to: e.targetLanguage, arch: e.architecture, comet: e.metrics?.['flores200-plus']?.comet22,
    modelSha256: f.model.uncompressedHash, files: files.map((path, i) => ({ path, size: sizes[i] })),
  });
  process.stdout.write('.');
}
const here = dirname(fileURLToPath(import.meta.url));
writeFileSync(join(here, '../src/lib/mt/bergamot-models.ts'), `// Generado por scripts/mt-catalog.ts a partir del registro de Mozilla (${reg.generated}). No editar a mano.
// Modelos de Firefox Translations (Bergamot), de Mozilla, MPL-2.0. Cada par va al inglés o desde él;
// los demás pasan por el inglés. Ficheros comprimidos (gzip): [modelo, lista léxica, vocabularios…].

export const BERGAMOT_BASE = ${JSON.stringify(reg.baseUrl)};

export interface BergamotModel {
  pair: string; from: string; to: string; arch: string; comet?: number;
  /** SHA-256 del modelo descomprimido. */
  modelSha256: string;
  files: { path: string; size: number }[];
}

export const BERGAMOT_MODELS: BergamotModel[] = ${JSON.stringify(out, null, 1)};
`);
console.log(`\n${out.length} modelos`);
