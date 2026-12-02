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

  let { ed, fileOf, busy, scrolled, onlangs, onocr }: {
    ed: EditorState; fileOf: (i: number) => InputFile | undefined; busy: boolean; scrolled: boolean;
    onlangs: () => void; onocr: (scope: 'region', id: string) => void;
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
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); go(i + 1); }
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
      {#if target?.lettering === 'text'}
        <button class="btn small ghost" aria-pressed={ed.preview} onclick={() => (ed.preview = !ed.preview)} title="Pintar la traducción sobre la página, como en un lector">👁 Rotulado</button>
      {/if}
    </div>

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
              </div>
            </div>
          </li>
        {/each}
      </ol>
      <p class="keys small muted"><kbd>Intro</kbd> siguiente · <kbd>Mayús</kbd>+<kbd>Intro</kbd> salto de línea · <kbd>Alt</kbd>+<kbd>↑</kbd><kbd>↓</kbd> anterior y siguiente · <kbd>Tab</kbd> también pasa al siguiente</p>
    {/if}
  </section>
</div>

<style>
  .translate { height: 100%; min-height: 0; display: grid; grid-template-columns: minmax(300px, 44%) 1fr; }
  .page { position: relative; min-height: 0; min-width: 0; }
  .side { min-height: 0; display: grid; grid-template-rows: auto auto auto 1fr auto; border-left: 1px solid var(--line); background: var(--surface); }
  .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 12px 16px; border-bottom: 1px solid var(--line); }
  .bar label { display: inline-flex; align-items: center; gap: 6px; }
  .bar .select { min-height: 32px; height: 32px; padding: 2px 8px; font-size: 14px; max-width: 220px; }
  .bar .btn[aria-pressed="true"] { background: var(--info-soft); color: var(--info); }
  .progress { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 10px 16px; }
  .track { flex: 1 1 120px; height: 6px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .fill { height: 100%; background: var(--ok); transition: width var(--t); }
  .check { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
  .heads { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding: 6px 22px 6px 58px; border-bottom: 1px solid var(--line); color: var(--ink-2); font-weight: 700; }
  .rows { list-style: none; margin: 0; padding: 4px 16px 16px; overflow-y: auto; min-height: 0; display: grid; align-content: start; gap: 4px; }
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
  .keys { margin: 0; padding: 8px 16px; border-top: 1px solid var(--line); }
  kbd { padding: 0 5px; border: 1px solid var(--line); border-bottom-width: 2px; border-radius: 4px; font: 600 11px var(--font); background: var(--surface-2); }
  .empty { margin: 16px; display: grid; gap: 8px; padding: 16px; border: 1px dashed var(--line); border-radius: var(--r); }
  .empty p { margin: 0; }
  .empty .btn { justify-self: start; }
</style>
