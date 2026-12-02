// Validación en vivo con el validador de referencia de koma (el mismo que usa la línea de órdenes):
// esquemas y reglas S1–S26 sobre el documento tal como se guardaría.
import { validatePackage, type Issue } from 'koma-validate';
import { buildComicInfo, type InputFile, type Manifest, type PackEntry, type TranslationFile } from 'koma-js';
import type { Opened } from './open.ts';

export type { Issue };

const enc = new TextEncoder();
const HEAD = 64 * 1024;

/** Lo que hace falta del cómic abierto, preparado una vez: cabeceras de las imágenes y ComicInfo original. */
export class ValidationContext {
  heads = new Map<string, Uint8Array>();
  originalComicInfo?: string;
  private files: Set<string>;

  constructor(private opened: Opened) {
    this.files = new Set(['koma.json', ...opened.files.map((f) => f.name)]);
  }

  /** Las imágenes han cambiado (tira cortada de nuevo): vuelve a leer la lista y las cabeceras. */
  async refresh(doc: Manifest, signal?: AbortSignal) {
    this.files = new Set(['koma.json', ...this.opened.files.map((f) => f.name)]);
    this.heads.clear();
    await this.load(doc, undefined, signal);
  }

  /** Lee el principio de cada imagen de página (para comprobar sus medidas). */
  async load(doc: Manifest, onProgress?: () => void, signal?: AbortSignal) {
    const ci = this.opened.files.find((f) => f.name.toLowerCase() === 'comicinfo.xml');
    if (ci) this.originalComicInfo = new TextDecoder().decode(await ci.read());
    const byName = new Map<string, InputFile>(this.opened.files.map((f) => [f.name, f]));
    let n = 0;
    for (const p of doc.pages) {
      if (signal?.aborted) return;
      const f = byName.get(p.image);
      if (!f || this.heads.has(p.image)) continue;
      const head = f.readHead ? await f.readHead(HEAD) : (await f.read()).subarray(0, HEAD);
      this.heads.set(p.image, head);
      if (++n % 40 === 0) onProgress?.();
    }
    onProgress?.();
  }

  check(doc: Manifest, extras: { name: string; data: unknown }[], pack: PackEntry[] = []): Issue[] {
    const packed = new Map(pack.map((e) => [e.name, e.data]));
    const extra = new Map(extras.map((e) => [e.name, e.data]));
    const translations = extras.map((e) => e.data as TranslationFile).filter((d) => d && typeof d === 'object' && 'texts' in d);
    const { issues } = validatePackage({
      label: this.opened.name,
      manifestFile: 'koma.json',
      manifest: enc.encode(JSON.stringify(doc)),
      read: (path) => (extra.has(path) ? enc.encode(JSON.stringify(extra.get(path))) : undefined),
      // Solo se tiene el principio de la imagen: si no basta para saber sus medidas, no se comprueban.
      readHead: (path) => this.heads.get(path),
      files: new Set([...this.files, ...extras.map((e) => e.name)]),
      manifestOnly: false,
      externalTranslations: [],
      // El ComicInfo.xml que se escribiría al guardar.
      comicInfo: buildComicInfo(doc, translations, this.originalComicInfo),
      // El koma.pack que se escribiría (spec §2.5).
      packs: pack.length ? [{ label: 'koma.pack', files: new Set(packed.keys()), readHead: (p, n) => packed.get(p)?.subarray(0, n) }] : [],
    });
    return issues;
  }
}

/** A qué parte del cómic se refiere un problema (para llevar allí al pulsarlo). */
export function locate(issue: Issue, doc: Manifest): { page?: number; panel?: string; text?: string; label: string } {
  const m = /^\/pages\/(\d+)(?:\/panels\/(\d+))?(?:\/texts\/(\d+))?/.exec(issue.path);
  if (m) {
    const page = Number(m[1]);
    const pg = doc.pages[page];
    const panelIndex = m[2] !== undefined ? Number(m[2]) : undefined;
    const panel = panelIndex !== undefined ? pg?.panels?.[panelIndex]?.id : undefined;
    const text = m[3] !== undefined ? pg?.texts?.[Number(m[3])]?.id : undefined;
    return { page, panel, text, label: `Página ${page + 1}${panelIndex !== undefined ? ` · viñeta ${panelIndex + 1}` : m[3] !== undefined ? ` · texto ${Number(m[3]) + 1}` : ''}` };
  }
  const t = /^\/texts\/([^/]+)/.exec(issue.path);
  if (t && issue.file !== 'koma.json') {
    const id = t[1].replace(/~1/g, '/').replace(/~0/g, '~');
    const page = doc.pages.findIndex((p) => p.texts?.some((x) => x.id === id));
    if (page >= 0) return { page, text: id, label: `Página ${page + 1} · ${issue.file}` };
    return { label: issue.file };
  }
  if (issue.path.startsWith('/metadata')) return { label: 'Ficha' };
  if (issue.path.startsWith('/contents')) return { label: 'Capítulos' };
  if (issue.path.startsWith('/translations')) return { label: 'Idiomas' };
  return { label: issue.file === 'koma.json' ? 'General' : issue.file };
}
