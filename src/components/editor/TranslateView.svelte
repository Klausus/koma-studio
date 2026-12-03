<script lang="ts">
  // Traducción en paralelo: a la derecha, todos los textos del cómic en orden de lectura, con el
  // original y la traducción en dos columnas; a la izquierda, la página encuadrada en la viñeta del
  // texto que se traduce. Con el teclado: Intro pasa al siguiente (Mayús+Intro, salto de línea),
  // Alt+↑/↓ al anterior o al siguiente, y Tab de traducción en traducción.
  import { tick, untrack } from 'svelte';
  import type { InputFile, TextRegion } from 'koma-js';
  import type { EditorState } from '../../lib/editor.svelte.ts';
  import { bbox } from '../../lib/geometry.ts';
  import { kindName, langName, translationName } from '../../lib/labels.ts';
  import Canvas from './Canvas.svelte';
  import { Suggester } from '../../lib/mt/suggest.svelte.ts';
  import { ENGINE_INFO } from '../../lib/mt/engines.ts';
  import { mtSettings, saveMtSettings } from '../../lib/mt/settings.svelte.ts';
  import type { EngineId, MtItem } from '../../lib/mt/types.ts';
  import { installPacks, ocr } from '../../lib/ocr/install.svelte.ts';
  import { packSize } from '../../lib/ocr/packs.ts';
  import { mb } from '../../lib/ocr/format.ts';

  let { ed, fileOf, busy, scrolled, onlangs, onocr, onsettings }: {
    ed: EditorState; fileOf: (i: number) => InputFile | undefined; busy: boolean; scrolled: boolean;
    onlangs: () => void; onocr: (scope: 'region', id: string) => void; onsettings: () => void;
  } = $props();

  // Se traduce en la capa de textos.
  untrack(() => { ed.layer = 'texts'; if (ed.tool !== 'select') ed.tool = 'select'; });

  const target = $derived(ed.activeRef);
  const image = $derived(ed.refs.find((r) => r.lettering === 'image'));
  /** Desde qué se traduce: la transcripción de las imágenes, si la hay, u otra traducción. */
  let chosenSource = $state<string>();
  const source = $derived(ed.refs.find((r) => r.id === chosenSource && r.id !== target?.id)
    ?? (image && image.id !== target?.id ? image : ed.refs.find((r) => r.id !== target?.id)));
  // Si no se está escribiendo en una traducción, se propone la primera que se pinta encima.
  $effect(() => {
    if (ed.activeRef?.lettering === 'text') return;
    const t = ed.refs.find((r) => r.lettering === 'text');
    if (t) untrack(() => (ed.active = t.id));
  });

  interface Row { page: number; t: TextRegion; n: number }
  const rows = $derived(ed.doc.pages.flatMap((p, page) => (p.texts ?? []).map((t, k) => ({ page, t, n: k + 1 }) as Row)));
  const done = $derived(target ? rows.filter((r) => ed.textOf(r.t.id, target.id)).length : 0);

  // «Solo los que faltan»: los que faltaban al marcarlo (si no, cada texto desaparecería al escribirlo).
  let missing = $state<Set<string>>();
  function toggleMissing() {
    missing = missing ? undefined : new Set(rows.filter((r) => !ed.textOf(r.t.id, target?.id)).map((r) => r.t.id));
  }
  $effect(() => { void target?.id; untrack(() => { if (missing) missing = new Set(rows.filter((r) => !ed.textOf(r.t.id, target?.id)).map((r) => r.t.id)); }); });
  const visible = $derived(missing ? rows.filter((r) => missing!.has(r.t.id)) : rows);

  const current = $derived(ed.layer === 'texts' ? visible.findIndex((r) => r.t.id === ed.selected && r.page === ed.current) : -1);

  /**
   * Lo que se encuadra: el texto y su viñeta. Si la viñeta es muy grande (una ilustración a toda
   * página), el texto con algo de dibujo alrededor, para que se lea.
   */
  const frame = $derived.by(() => {
    const r = visible[current];
    if (!r) return undefined;
    const pg = ed.doc.pages[r.page];
    const b = bbox(r.t.shape);
    const panel = pg.panels?.find((v) => v.id === r.t.panel);
    const p = panel ? bbox(panel.shape) : undefined;
    if (p && (p.x1 - p.x0) * (p.y1 - p.y0) <= 0.35) {
      return { x0: Math.min(b.x0, p.x0), y0: Math.min(b.y0, p.y0), x1: Math.max(b.x1, p.x1), y1: Math.max(b.y1, p.y1) };
    }
    const w = b.x1 - b.x0, h = b.y1 - b.y0;
    return { x0: Math.max(0, b.x0 - w), y0: Math.max(0, b.y0 - h), x1: Math.min(1, b.x1 + w), y1: Math.min(1, b.y1 + h) };
  });

  function select(r: Row) {
    if (ed.current !== r.page) ed.goTo(r.page);
    ed.layer = 'texts';
    ed.selected = r.t.id;
  }

  // Campos de la traducción, para ir de uno a otro con el teclado.
  const fields = new Map<string, HTMLTextAreaElement>();
  function field(el: HTMLTextAreaElement, id: string) {
    fields.set(id, el);
    return { destroy: () => fields.delete(id) };
  }
  async function go(i: number) {
    const r = visible[i];
    if (!r) { ed.toast = { text: i < 0 ? 'Es el primer texto' : `Último texto${missing ? ' de los que faltaban' : ''}: ${done} de ${rows.length} traducidos` }; return; }
    select(r);
    await tick();
    fields.get(r.t.id)?.focus();
  }
  function onkey(e: KeyboardEvent, i: number) {
    if (e.isComposing) return; // Intro de un método de entrada (japonés, chino…): no es pasar al siguiente.
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); accept(visible[i]); go(i + 1); }
    else if (e.key === 'Enter' && !e.shiftKey && !e.altKey) { e.preventDefault(); go(i + 1); }
    else if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); go(i + (e.key === 'ArrowDown' ? 1 : -1)); }
    else if (e.key === 'Escape') { (e.target as HTMLElement).blur(); }
  }
  /** El primero sin traducir a partir del actual (o desde el principio). */
  function nextMissing() {
    const from = Math.max(0, current);
    const order = [...visible.slice(from + (current >= 0 ? 1 : 0)), ...visible.slice(0, from + 1)];
    const r = order.find((x) => !ed.textOf(x.t.id, target?.id));
    if (r) go(visible.indexOf(r)); else ed.toast = { text: 'Ya está todo traducido' };
  }

  // El texto elegido en la página (o con las flechas), a la vista en la lista.
  let list = $state<HTMLElement>();
  $effect(() => {
    const id = ed.selected;
    if (!id || !list) return;
    untrack(() => list!.querySelector(`[data-row="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' }));
  });

  // --- Sugerencias de traducción automática -----------------------------------------------------
  const sug = new Suggester();
  const mtOn = $derived(mtSettings.enabled && !!source && !!target && source.id !== target.id);
  $effect(() => { void mtSettings.engine; void mtSettings.claude.model; void mtSettings.openai.model; if (source && target) sug.configure(source.lang, target.lang); });
  $effect(() => () => sug.stop());
  const srcOf = (r: Row) => (source ? ed.textOf(r.t.id, source.id) : '');
  const panelNo = (r: Row) => { const k = ed.doc.pages[r.page].panels?.findIndex((v) => v.id === r.t.panel) ?? -1; return k >= 0 ? k + 1 : undefined; };
  const item = (r: Row): MtItem => ({ id: r.t.id, text: srcOf(r), kind: r.t.kind, page: r.page, panel: panelNo(r) });
  /** De qué va: ayuda a un LLM a acertar con el tono (título, tipo de obra). */
  const about = $derived.by(() => {
    const md = ed.doc.metadata ?? {};
    const name = first(md.series?.title) ?? first(md.title);
    return [name ? `«${name}»` : '', md.categories?.join(', ') ?? ''].filter(Boolean).join(' · ') || undefined;
  });
  /** Lo ya traducido antes de un texto (los 30 anteriores), para que sigan el tono y los nombres. */
  function contextBefore(r: Row) {
    const k = rows.findIndex((x) => x.t.id === r.t.id);
    return rows.slice(0, Math.max(0, k)).flatMap((x) => {
      const t = ed.textOf(x.t.id, target?.id), o = srcOf(x);
      return t && o && !ed.machineOf(x.t.id, target?.id) ? [{ text: o, translation: t, kind: x.t.kind }] : [];
    }).slice(-30);
  }
  // Al llegar a un texto, se piden los de su página que faltan (los motores frase a frase, solo unos pocos).
  $effect(() => {
    const r = visible[current];
    if (!r || !mtOn) return;
    void mtSettings.engine; void sug.retry;
    const t = setTimeout(() => untrack(() => {
      const few = sug.engine.batch < 10;
      const pool = rows.filter((x) => x.page === r.page || (few && x.page === r.page + 1));
      const from = few ? pool.findIndex((x) => x.t.id === r.t.id) : 0;
      const want = pool.slice(Math.max(0, from), few ? from + 4 : undefined).filter((x) => srcOf(x) && !ed.textOf(x.t.id, target!.id));
      if (want.length) sug.request({ from: source!.lang, to: target!.lang, context: contextBefore(want[0]), about }, want.map(item));
    }), 350);
    return () => clearTimeout(t);
  });
  function accept(r: Row | undefined) {
    if (!r || !target || ed.textOf(r.t.id, target.id)) return;
    const s = sug.get(r.t.id, srcOf(r));
    if (s?.text) ed.setText(r.t.id, s.text, target.id, sug.engine.label());
  }
  /** Instala lo que falta (motor y modelos en el equipo) y vuelve a pedir las sugerencias. */
  async function installMissing() {
    const packs = sug.install;
    if (!packs?.length) return;
    try {
      await installPacks(packs);
      sug.error = undefined; sug.install = undefined; sug.retry++;
    } catch { /* el error queda en ocr.error */ }
  }
  function setEngine(v: string) {
    if (v === 'off') mtSettings.enabled = false;
    else { mtSettings.enabled = true; mtSettings.engine = v as EngineId; }
    saveMtSettings();
  }
  /** «Sugerir todo»: rellena los que faltan con la sugerencia y los marca para revisar (un solo paso). */
  let filling = $state<{ done: number; total: number; ctrl: AbortController }>();
  async function fillAll() {
    if (filling || !source || !target) return;
    const want = visible.filter((x) => srcOf(x) && !ed.textOf(x.t.id, target.id));
    if (!want.length) { ed.toast = { text: 'No falta ninguno con original' }; return; }
    const ctrl = new AbortController();
    filling = { done: 0, total: want.length, ctrl };
    let got: Record<string, string> = {};
    try {
      // Por páginas, en orden: cada una con lo anterior como contexto.
      const pages = [...new Set(want.map((x) => x.page))];
      for (const p of pages) {
        const chunk = want.filter((x) => x.page === p);
        const res = await sug.request({ from: source.lang, to: target.lang, context: contextBefore(chunk[0]), about }, chunk.map(item), { signal: ctrl.signal });
        got = { ...got, ...res };
        if (filling) filling.done += chunk.length;
        if (sug.error) break;
      }
    } catch { /* cancelado */ }
    filling = undefined;
    const n = ed.applyTranslations(got, target.id, sug.engine.label());
    if (n) ed.toast = { text: `${n} sugerencia${n === 1 ? '' : 's'} escrita${n === 1 ? '' : 's'}, marcada${n === 1 ? '' : 's'} para revisar`, undo: true };
    else if (!sug.error) ed.toast = { text: 'No se ha podido sugerir ninguna' };
  }

  const word = $derived(scrolled ? 'Tramo' : 'Página');
  const chapterAt = (i: number) => ed.chapters.find((x) => x.start === i)?.c;
  const first = (t?: Record<string, string>) => (t ? Object.values(t)[0] : undefined);
</script>

<div class="translate">
  <div class="page">
    <Canvas {ed} file={fileOf(ed.current)} {frame} />
  </div>

  <section class="side" aria-label="Traducción">
    <div class="bar">
      {#if ed.refs.length > 1 || (target && source)}
        <label class="small">De
          <select class="select" value={source?.id ?? ''} onchange={(e) => (chosenSource = e.currentTarget.value)}>
            {#each ed.refs.filter((r) => r.id !== target?.id) as r (r.id)}<option value={r.id}>{translationName(r)}{r.lettering === 'image' ? ' (original)' : ''}</option>{/each}
          </select>
        </label>
        <label class="small">a
          <select class="select" value={target?.id ?? ''} onchange={(e) => (ed.active = e.currentTarget.value)}>
            {#each ed.refs as r (r.id)}<option value={r.id}>{translationName(r)}{r.lettering === 'image' ? ' (original)' : ''}</option>{/each}
          </select>
        </label>
      {/if}
      <button class="btn small" onclick={onlangs}>Idiomas…</button>
      <label class="small">Sugerencias
        <select class="select" value={mtSettings.enabled ? mtSettings.engine : 'off'} onchange={(e) => setEngine(e.currentTarget.value)}>
          <option value="off">Sin sugerencias</option>
          {#each ENGINE_INFO as en (en.id)}<option value={en.id}>{en.name}</option>{/each}
        </select>
      </label>
      <button class="btn small ghost" onclick={onsettings} title="Claves, modelos y servicios de traducción automática">Ajustes…</button>
      {#if target?.lettering === 'text'}
        <button class="btn small ghost" aria-pressed={ed.preview} onclick={() => (ed.preview = !ed.preview)} title="Pintar la traducción sobre la página, como en un lector">👁 Rotulado</button>
      {/if}
    </div>

    {#if mtOn && (sug.error || sug.downloading || filling || (ocr.busy && sug.install))}
      <div class="mt small" role="status">
        {#if filling}
          <span>Sugiriendo… {filling.done} de {filling.total}</span>
          <button class="btn small ghost" onclick={() => filling?.ctrl.abort()}>Parar</button>
        {:else if ocr.busy}
          <span>Instalando… {mb(ocr.busy.done)} de {mb(ocr.busy.total)}</span>
        {:else if sug.downloading}
          <span>Descargando el modelo del traductor del navegador (solo la primera vez)…</span>
        {:else if sug.install?.length}
          <span>{sug.error}</span>
          <button class="btn small primary" onclick={installMissing}>Instalar ({mb(sug.install.reduce((n, p) => n + packSize(p), 0))})</button>
          {#if ocr.error}<span class="err">{ocr.error}</span>{/if}
        {:else}
          <span class="err">{sug.error}</span>
          <button class="link" onclick={onsettings}>Ajustes</button>
        {/if}
      </div>
    {/if}

    {#if !rows.length}
      <div class="empty">
        <p><strong>Este cómic aún no tiene textos.</strong></p>
        <p class="small muted">Detecta los bocadillos en la vista Editar (pestaña Textos) o dibújalos; después vuelve aquí para traducirlos.</p>
      </div>
    {:else if !target || !ed.refs.some((r) => r.lettering === 'text')}
      <div class="empty">
        <p><strong>¿A qué idioma traduces?</strong></p>
        <p class="small muted">Añade la traducción{image ? '' : ' (y, si quieres verlo al lado, el idioma del original)'}: se escribe al lado del original, bocadillo a bocadillo.</p>
        <button class="btn small primary" onclick={onlangs}>Añadir traducción</button>
      </div>
    {:else}
      <div class="progress">
        <div class="track" aria-hidden="true"><div class="fill" style:width="{(done / rows.length) * 100}%"></div></div>
        <span class="small"><strong>{done}</strong> de {rows.length} traducidos</span>
        <label class="small check"><input type="checkbox" checked={!!missing} onchange={toggleMissing} /> Solo los que faltan</label>
        <button class="btn small ghost" disabled={done === rows.length} onclick={nextMissing} title="Ir al siguiente sin traducir">Siguiente sin traducir →</button>
        {#if mtOn}
          <button class="btn small" disabled={!!filling || done === rows.length} onclick={fillAll}
            title="Escribe la sugerencia en todos los que faltan{missing ? ' (de la lista)' : ''} y los marca para revisar">✨ Sugerir todo</button>
        {/if}
      </div>
      <div class="heads small">
        <span>{source ? `${langName(source.lang)}${source.lettering === 'image' ? ' · original' : ''}` : 'Original'}</span>
        <span>{langName(target.lang)}{target.label ? ` · ${target.label}` : ''}</span>
      </div>
      <ol class="rows" bind:this={list}>
        {#each visible as r, i (r.t.id)}
          {@const src = source ? ed.textOf(r.t.id, source.id) : ''}
          {#if i === 0 || visible[i - 1].page !== r.page}
            <li class="group small">{word} {r.page + 1}{#if chapterAt(r.page)} · {first(chapterAt(r.page)!.title) ?? chapterAt(r.page)!.number ?? ''}{/if}</li>
          {/if}
          <li class="row" class:on={i === current} data-row={r.t.id}>
            <div class="meta">
              <button class="n" tabindex="-1" onclick={() => go(i)} title="Ir a este texto">{r.n}</button>
              <span class="kind small">{kindName(r.t.kind)}</span>
              {#if ed.review[r.t.id]}<span class="review small" title="El OCR no está seguro de este texto: revísalo">Revisar</span>{/if}
            </div>
            <div class="cols">
              <div class="src">
                {#if source}
                  <textarea class="input" rows="1" tabindex="-1" lang={source.lang} dir="auto" value={src} placeholder={source.lettering === 'image' ? 'Sin transcribir' : 'Sin traducir'}
                    onfocus={() => select(r)} oninput={(e) => ed.setText(r.t.id, e.currentTarget.value, source.id)}></textarea>
                  {#if !src && source.lettering === 'image'}
                    <button class="mini" tabindex="-1" disabled={busy} onclick={() => { select(r); onocr('region', r.t.id); }} title="Leer el texto de la imagen (OCR)">🔤</button>
                  {/if}
                {/if}
              </div>
              <div class="dst">
                <textarea class="input" rows="1" lang={target.lang} dir="auto" use:field={r.t.id} value={ed.textOf(r.t.id, target.id)}
                  placeholder={src ? 'Traducción…' : '…'} onfocus={() => select(r)} onkeydown={(e) => onkey(e, i)}
                  oninput={(e) => ed.setText(r.t.id, e.currentTarget.value, target.id)}></textarea>
                {#if src && !ed.textOf(r.t.id, target.id)}
                  <button class="mini" tabindex="-1" onclick={() => ed.setText(r.t.id, src, target.id)} title="Copiar el original (nombres, onomatopeyas…)">⇥</button>
                {/if}
                {#if mtOn && src && !ed.textOf(r.t.id, target.id)}
                  {@const sg = sug.get(r.t.id, src)}
                  {#if sg?.loading}
                    <p class="sugg small muted">Traduciendo…</p>
                  {:else if sg?.text}
                    <p class="sugg small"><span class="txt" lang={target.lang}>{sg.text}</span>
                      <button class="use" tabindex="-1" onclick={() => { accept(r); go(i + 1); }} title="Usar la sugerencia y pasar al siguiente (Ctrl+Intro)">Usar <kbd>Ctrl</kbd>+<kbd>Intro</kbd></button></p>
                  {/if}
                {:else if ed.textOf(r.t.id, target.id) && ed.machineOf(r.t.id, target.id)}
                  <p class="auto small" title="Sugerencia de {ed.machineOf(r.t.id, target.id)} sin tocar">Automática · revisar</p>
                {/if}
              </div>
            </div>
          </li>
        {/each}
      </ol>
      <p class="keys small muted"><kbd>Intro</kbd> siguiente · <kbd>Mayús</kbd>+<kbd>Intro</kbd> salto de línea · <kbd>Alt</kbd>+<kbd>↑</kbd><kbd>↓</kbd> anterior y siguiente · <kbd>Tab</kbd> también pasa al siguiente{#if mtOn} · <kbd>Ctrl</kbd>+<kbd>Intro</kbd> usar la sugerencia{/if}</p>
    {/if}
  </section>
</div>

<style>
  .translate { height: 100%; min-height: 0; display: grid; grid-template-columns: minmax(300px, 44%) 1fr; }
  .page { position: relative; min-height: 0; min-width: 0; }
  .side { min-height: 0; display: flex; flex-direction: column; border-left: 1px solid var(--line); background: var(--surface); }
  .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 12px 16px; border-bottom: 1px solid var(--line); }
  .bar label { display: inline-flex; align-items: center; gap: 6px; }
  .bar .select { min-height: 32px; height: 32px; padding: 2px 8px; font-size: 14px; max-width: 220px; }
  .bar .btn[aria-pressed="true"] { background: var(--info-soft); color: var(--info); }
  .progress { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 10px 16px; }
  .track { flex: 1 1 120px; height: 6px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .fill { height: 100%; background: var(--ok); transition: width var(--t); }
  .check { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
  .heads { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding: 6px 22px 6px 58px; border-bottom: 1px solid var(--line); color: var(--ink-2); font-weight: 700; }
  .rows { flex: 1; list-style: none; margin: 0; padding: 4px 16px 16px; overflow-y: auto; min-height: 0; display: grid; align-content: start; gap: 4px; }
  .group { position: sticky; top: -4px; z-index: 1; padding: 10px 0 4px; background: var(--surface); color: var(--ink-2); font-weight: 700; }
  .row { display: grid; grid-template-columns: 30px 1fr; gap: 6px; padding: 6px; border-radius: var(--r-sm, 10px); border: 1px solid transparent; }
  .row.on { border-color: var(--info); background: color-mix(in srgb, var(--info) 6%, transparent); }
  .meta { display: grid; justify-items: center; align-content: start; gap: 2px; }
  .meta .kind, .meta .review { display: none; }
  .row.on .meta .kind { display: block; writing-mode: vertical-rl; transform: rotate(180deg); color: var(--ink-3); font-size: 11px; }
  .meta .review { display: block; writing-mode: vertical-rl; transform: rotate(180deg); padding: 4px 0; border-radius: 999px; background: color-mix(in srgb, #d08a12 18%, transparent); color: #9a6408; font-size: 11px; font-weight: 700; }
  .n { width: 26px; height: 22px; display: grid; place-items: center; border: 0; border-radius: 6px; background: var(--info); color: #fff; font: 700 12px var(--font); cursor: pointer; }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; min-width: 0; }
  .src, .dst { position: relative; min-width: 0; }
  textarea { width: 100%; min-height: 40px; resize: none; field-sizing: content; font: inherit; font-size: 14px; line-height: 1.4; padding: 8px 10px; }
  .src textarea { background: var(--surface-2); color: var(--ink-2); border-color: transparent; }
  .src textarea:focus { color: var(--ink); background: var(--surface); }
  .mini { position: absolute; right: 4px; top: 6px; width: 26px; height: 26px; border: 0; border-radius: 6px; background: var(--surface); color: var(--ink-2); cursor: pointer; font: inherit; opacity: 0.7; }
  .mini:hover:not(:disabled) { opacity: 1; background: var(--surface-2); color: var(--ink); }
  .row:not(.on):not(:hover) .dst .mini { display: none; }
  .mt { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 16px; border-bottom: 1px solid var(--line); background: var(--info-soft); }
  .mt .err { color: var(--accent); font-weight: 600; }
  .link { border: 0; background: none; padding: 0; color: inherit; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
  .sugg { margin: 4px 0 0; padding: 6px 8px; border-radius: 8px; background: var(--info-soft); display: flex; gap: 8px; align-items: flex-start; }
  .sugg .txt { flex: 1; white-space: pre-wrap; }
  .use { flex: none; border: 0; border-radius: 6px; padding: 2px 6px; background: var(--surface); color: var(--info); font: inherit; font-weight: 700; cursor: pointer; white-space: nowrap; }
  .use kbd { font-size: 10px; }
  .auto { margin: 2px 0 0; color: #9a6408; font-weight: 700; }
  .keys { margin: 0; padding: 8px 16px; border-top: 1px solid var(--line); }
  kbd { padding: 0 5px; border: 1px solid var(--line); border-bottom-width: 2px; border-radius: 4px; font: 600 11px var(--font); background: var(--surface-2); }
  .empty { margin: 16px; display: grid; gap: 8px; padding: 16px; border: 1px dashed var(--line); border-radius: var(--r); }
  .empty p { margin: 0; }
  .empty .btn { justify-self: start; }
</style>
