// Sugerencias de traducción automática para la vista Traducir: se piden en segundo plano para los
// textos de la página que se traduce (los LLM, la página entera de una vez) y se guardan mientras no
// cambie el original. Nada se escribe solo: el usuario las acepta.
import { ENGINES } from './engines.ts';
import { mtSettings } from './settings.svelte.ts';
import { MtError, type MtItem, type MtRequest } from './types.ts';

export interface Suggestion { src: string; text?: string; loading?: boolean }

export class Suggester {
  /** Por id de región. */
  items = $state<Record<string, Suggestion>>({});
  /** El último fallo del motor (se muestra una vez, no en cada texto). */
  error = $state<string>();
  /** Lo que falta instalar para poder sugerir (motores en el equipo). */
  install = $state<import('../ocr/packs.ts').OcrPack[]>();
  /** Sube al instalar algo: las sugerencias se vuelven a pedir. */
  retry = $state(0);
  /** Si el motor descarga su modelo la primera vez. */
  downloading = $state(false);
  /** Motor que se usa en lugar del de Ajustes (el lector, si no hay ninguno elegido). */
  override = $state<import('./types.ts').EngineId>();
  private key = '';
  private ctrl = new AbortController();
  /** Lo que ya se está pidiendo, por id: otra petición de los mismos textos lo espera. */
  private pending = new Map<string, Promise<unknown>>();

  /** Motor y par de idiomas: si cambian, se empieza de cero. */
  configure(from: string, to: string) {
    const key = `${this.engineKey}|${from}|${to}`;
    if (key === this.key) return;
    this.key = key;
    this.ctrl.abort();
    this.ctrl = new AbortController();
    this.items = {};
    this.pending.clear();
    this.error = undefined;
    this.install = undefined;
  }

  get engineId() { return this.override ?? mtSettings.engine; }
  get engine() { return ENGINES[this.engineId]; }
  /** El motor y su modelo: si cambia, las sugerencias guardadas ya no valen. */
  get engineKey() { const id = this.engineId; return `${id}|${id === 'claude' ? mtSettings.claude.model : id === 'openai' ? mtSettings.openai.model : id === 'gemini' ? mtSettings.gemini.model : id === 'local' ? mtSettings.local.model : ''}`; }

  /** La sugerencia para un texto, si sigue valiendo para su original. */
  get(id: string, src: string) { const s = this.items[id]; return s && s.src === src ? s : undefined; }

  /**
   * Pide las que falten. `items`: los textos que se quieren; `context`: lo ya traducido antes.
   * Devuelve las traducciones obtenidas (para «Sugerir todo»).
   */
  async request(req: Omit<MtRequest, 'items' | 'signal'>, items: MtItem[], opts: { signal?: AbortSignal; onProgress?: (done: number) => void } = {}): Promise<Record<string, string>> {
    // Los que ya se están pidiendo (al llegar a la página) se esperan, no se piden otra vez.
    const waiting = items.flatMap((it) => (this.get(it.id, it.text)?.loading && this.pending.has(it.id) ? [this.pending.get(it.id)!] : []));
    if (waiting.length) await Promise.allSettled(waiting);
    const todo = items.filter((it) => it.text.trim() && !this.get(it.id, it.text));
    const out: Record<string, string> = {};
    for (const it of items) { const s = this.get(it.id, it.text); if (s?.text) out[it.id] = s.text; }
    if (!todo.length) return out;
    const engine = this.engine;
    const check = await engine.check(req.from, req.to);
    if (!check.ok) { this.error = check.why; this.install = check.install; return out; }
    this.install = undefined;
    this.downloading = !!check.download;
    const signal = opts.signal ? AbortSignal.any([opts.signal, this.ctrl.signal]) : this.ctrl.signal;
    for (const it of todo) this.items[it.id] = { src: it.text, loading: true };
    let done = items.length - todo.length;
    try {
      for (let i = 0; i < todo.length; i += engine.batch) {
        const chunk = todo.slice(i, i + engine.batch);
        const call = engine.translate({ ...req, items: chunk, signal });
        for (const it of chunk) this.pending.set(it.id, call);
        const res = await call.finally(() => { for (const it of chunk) if (this.pending.get(it.id) === call) this.pending.delete(it.id); });
        for (const it of chunk) {
          this.items[it.id] = { src: it.text, text: res[it.id] || undefined };
          if (res[it.id]) out[it.id] = res[it.id];
        }
        this.error = undefined;
        done += chunk.length;
        opts.onProgress?.(done);
      }
    } catch (e) {
      for (const it of todo) if (this.items[it.id]?.loading) delete this.items[it.id];
      if ((e as Error).name !== 'AbortError') this.error = e instanceof MtError ? e.message : `No se ha podido traducir: ${(e as Error).message}`;
      if (opts.signal?.aborted) throw e;
    } finally {
      this.downloading = false;
    }
    return out;
  }

  stop() { this.ctrl.abort(); this.ctrl = new AbortController(); for (const [id, s] of Object.entries(this.items)) if (s.loading) delete this.items[id]; }
}
