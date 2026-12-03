// Firefox Translations (Bergamot) en el equipo: el worker de @browsermt/bergamot-translator con los
// modelos de Mozilla. Frase a frase; entre dos idiomas que no son el inglés, pasa por él (dos
// modelos). Este motor solo admite dos modelos cargados a la vez: se liberan los que no hacen falta.
import type { OcrPack } from '../ocr/packs.ts';
import { ocr, readOcrFile, refreshOcr } from '../ocr/install.svelte.ts';
import { BERGAMOT_BASE, type BergamotModel } from './bergamot-models.ts';
import { BERGAMOT_RUNTIME, bergamotLangName, bergamotRoute, bergamotLang, mtPack } from './bergamot-packs.ts';
import { forMt } from './casing.ts';
import { MtError, type MtEngine } from './types.ts';

interface Call { resolve: (v: unknown) => void; reject: (e: Error) => void }
let worker: { call: (name: string, ...args: unknown[]) => Promise<unknown>; ready: Promise<unknown> } | undefined;
/** Modelos cargados en el worker, del más antiguo al más reciente. */
let loaded: string[] = [];
const verified = new Set<string>();

function start() {
  const w = new Worker(new URL('ocr/bergamot/translator-worker.js', document.baseURI).href, { name: 'koma-bergamot' });
  const pending = new Map<number, Call>();
  let n = 0;
  w.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: { message: string } }>) => {
    const c = pending.get(e.data.id);
    pending.delete(e.data.id);
    if (e.data.error) c?.reject(new MtError(`El motor de traducción ha fallado: ${e.data.error.message}`)); else c?.resolve(e.data.result);
  };
  w.onerror = () => { for (const c of pending.values()) c.reject(new MtError('El motor de traducción se ha detenido.')); pending.clear(); worker = undefined; loaded = []; };
  const call = (name: string, ...args: unknown[]) => new Promise((resolve, reject) => { const id = ++n; pending.set(id, { resolve, reject }); w.postMessage({ id, name, args }); });
  return { call, ready: call('initialize', { cacheSize: 0 }) };
}

async function gunzip(path: string): Promise<ArrayBuffer> {
  const res = await readOcrFile(path);
  if (!res.ok || !res.body) throw new MtError('Falta un fichero del modelo de traducción: vuelve a instalarlo.');
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Carga los modelos de la ruta (y libera los demás si no caben). */
async function ensure(models: BergamotModel[]) {
  worker ??= start();
  await worker.ready;
  for (const m of models) {
    if (loaded.includes(m.pair)) { loaded = [...loaded.filter((p) => p !== m.pair), m.pair]; continue; }
    // Como mucho dos a la vez: fuera el más antiguo que no sea de esta ruta.
    while (loaded.length >= 2) {
      const old = loaded.find((p) => !models.some((x) => x.pair === p)) ?? loaded[0];
      const [from, to] = old.split('-');
      await worker.call('freeTranslationModel', { from, to });
      loaded = loaded.filter((p) => p !== old);
    }
    const [model, shortlist, ...vocabs] = await Promise.all(m.files.map((f) => gunzip(`${BERGAMOT_BASE}/${f.path}`)));
    if (!verified.has(m.pair)) {
      if (hex(await crypto.subtle.digest('SHA-256', model)) !== m.modelSha256) throw new MtError(`El modelo ${m.pair} está dañado: quítalo y vuelve a instalarlo en Ajustes.`);
      verified.add(m.pair);
    }
    await worker.call('loadTranslationModel', { from: m.from, to: m.to }, { model, shortlist, vocabs });
    loaded.push(m.pair);
  }
}

/** Lo que falta instalar para traducir de un idioma a otro. */
export function bergamotMissing(from: string, to: string): OcrPack[] {
  const route = bergamotRoute(from, to) ?? [];
  return [BERGAMOT_RUNTIME, ...route.map((m) => mtPack(m.pair)!)].filter((p) => !ocr.installed[p.id]);
}

export const bergamotEngine: MtEngine = {
  id: 'bergamot',
  batch: 50,
  label: () => 'Firefox Translations',
  async check(from, to) {
    const route = bergamotRoute(from, to);
    if (!route) return { ok: false, why: `Firefox Translations no traduce de ${bergamotLangName(bergamotLang(from)).toLowerCase()} a ${bergamotLangName(bergamotLang(to)).toLowerCase()}.` };
    if (!ocr.checked) await refreshOcr();
    const need = bergamotMissing(from, to);
    if (need.length) return { ok: false, why: `Para traducir en tu equipo falta instalar: ${need.map((p) => p.label).join(', ')}.`, install: need };
    return { ok: true };
  },
  async translate(req) {
    const route = bergamotRoute(req.from, req.to);
    if (!route) throw new MtError('No hay modelos para estos idiomas.');
    await ensure(route);
    const prepared = req.items.map((it) => forMt(it.text, req.from, req.to));
    const res = await worker!.call('translate', {
      models: route.map((m) => ({ from: m.from, to: m.to })),
      texts: prepared.map((p) => ({ text: p.text, html: false })),
    }) as { target: { text: string } }[];
    return Object.fromEntries(req.items.map((it, i) => [it.id, prepared[i].back(res[i]?.target.text.trim() ?? '')]).filter(([, t]) => t));
  },
};
