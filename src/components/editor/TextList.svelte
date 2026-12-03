<script lang="ts">
  import type { EditorState } from '../../lib/editor.svelte.ts';
  import { kindName, TEXT_KINDS, translationName } from '../../lib/labels.ts';
  import ShapeControls from './ShapeControls.svelte';

  let { ed, busy, onlangs, ondetect, ondetectall, onocr }: {
    ed: EditorState; busy: boolean; onlangs: () => void; ondetect: () => void; ondetectall: () => void;
    onocr: (scope: 'region' | 'page' | 'all', id?: string) => void;
  } = $props();
  /** La transcripción (texto rotulado en la imagen): es donde escribe el OCR. */
  const transcription = $derived(ed.refs.find((r) => r.lettering === 'image'));
  const unread = $derived(ed.texts.filter((t) => !(transcription && ed.files[transcription.id]?.texts[t.id])).length);
  const unreadAll = $derived(ed.doc.pages.reduce((n, p) => n + (p.texts ?? []).filter((t) => !(transcription && ed.files[transcription.id]?.texts[t.id])).length, 0));
  const empty = $derived(ed.doc.pages.filter((p) => !p.texts?.length).length);

  const sel = $derived(ed.layer === 'texts' ? ed.texts.find((t) => t.id === ed.selected) : undefined);
  const selIndex = $derived(sel ? ed.texts.findIndex((t) => t.id === sel.id) : -1);
  const active = $derived(ed.activeRef);
  /** La transcripción del texto de las imágenes, como referencia al traducir. */
  const original = $derived(ed.refs.find((r) => r.lettering === 'image' && r.id !== ed.active && ed.files[r.id]));
  let dragId = $state<string>();

  // Al dibujar una región, el cursor va a su texto: dibujar y escribir, sin tocar el ratón.
  const areas = new Map<string, HTMLTextAreaElement>();
  function area(el: HTMLTextAreaElement, id: string) {
    areas.set(id, el);
    return { destroy: () => areas.delete(id) };
  }
  $effect(() => {
    const id = ed.focusText;
    if (!id) return;
    queueMicrotask(() => { areas.get(id)?.focus(); ed.focusText = undefined; });
  });
  $effect(() => {
    // La región elegida en la página, a la vista en la lista.
    const id = ed.selected;
    if (id && ed.layer === 'texts') areas.get(id)?.closest('li')?.scrollIntoView({ block: 'nearest' });
  });

  const BACKGROUNDS = [{ v: '#FFFFFF', label: 'Blanco' }, { v: 'none', label: 'Sin fondo' }];
</script>

<section class="list" aria-label="Textos de la página">
  <header>
    <h3>Textos <span class="count">{ed.texts.length}</span></h3>
    <span class="tools">
      {#if active?.lettering === 'text'}
        <button class="btn small ghost" aria-pressed={ed.preview} onclick={() => (ed.preview = !ed.preview)} title="Pintar la traducción sobre la página, como en un lector">👁 Rotulado</button>
      {/if}
      {#if ed.texts.length > 1}
        <button class="btn small ghost" onclick={() => ed.autoOrder()} title="Ordena por viñeta y sentido de lectura">↻ Ordenar</button>
      {/if}
    </span>
  </header>

  {#if ed.texts.length}
    <button class="btn small ocr" disabled={busy || (!!transcription && !unread)} onclick={() => onocr('page')}
      title="Reconoce el texto de la imagen (OCR) y lo escribe en la transcripción">
      🔤 {transcription && !unread ? 'Texto leído en esta página' : `Leer el texto${unread && unread < ed.texts.length ? ` (${unread} sin leer)` : ''}`}
    </button>
  {/if}

  {#if ed.refs.length}
    <label class="small muted lang-label" for="tr-active">Escribes en</label>
    <div class="lang">
      <select id="tr-active" class="input" value={ed.active} onchange={(e) => (ed.active = e.currentTarget.value)}>
        {#each ed.refs as r (r.id)}
          <option value={r.id}>{translationName(r)}{r.lettering === 'image' ? ' (texto de la imagen)' : ''}</option>
        {/each}
      </select>
      <button class="btn small" onclick={onlangs} title="Añadir o cambiar traducciones">Idiomas…</button>
    </div>
    {#if active?.lettering === 'image'}
      <p class="small muted hint">Transcribes el texto rotulado en las imágenes. Sirve para buscar, leer en voz alta y traducir a partir de él.</p>
    {/if}
  {:else}
    <div class="empty">
      <p><strong>¿En qué idioma escribes?</strong></p>
      <p class="small muted">Para escribir lo que dicen los bocadillos, añade antes el idioma: la transcripción del original o una traducción.</p>
      <button class="btn small primary" onclick={onlangs}>Añadir idioma</button>
    </div>
  {/if}

  {#if sel}
    <div class="sel card appear" aria-label="Texto seleccionado">
      <div class="sel-head"><span class="n">{selIndex + 1}</span><strong>Texto {selIndex + 1}</strong></div>
      <div class="grid">
        <label class="small muted" for="t-kind">Tipo</label>
        <select id="t-kind" class="input" value={TEXT_KINDS.some((k) => k.id === sel.kind) ? sel.kind : 'other'}
          onchange={(e) => { const v = e.currentTarget.value; ed.editRegion(sel.id, 'cambiar el tipo', (t) => (t.kind = v)); }}>
          {#each TEXT_KINDS as k (k.id)}<option value={k.id}>{k.label}</option>{/each}
        </select>
        <label class="small muted" for="t-panel">Viñeta</label>
        <select id="t-panel" class="input" value={sel.panel ?? ''}
          onchange={(e) => { const v = e.currentTarget.value; ed.editRegion(sel.id, 'cambiar la viñeta', (t) => { if (v) t.panel = v; else delete t.panel; }); }}>
          <option value="">Ninguna</option>
          {#each ed.panels as v, i (v.id)}<option value={v.id}>Viñeta {i + 1}</option>{/each}
        </select>
        <span class="small muted">Fondo</span>
        <div class="bgs">
          {#each BACKGROUNDS as b (b.v)}
            <button class="chip" aria-pressed={(sel.style?.background ?? '#FFFFFF').toUpperCase() === b.v.toUpperCase()}
              onclick={() => ed.editRegion(sel.id, 'cambiar el fondo', (t) => { if (b.v === '#FFFFFF') { if (t.style) delete t.style.background; } else t.style = { ...(t.style ?? {}), background: b.v }; if (t.style && !Object.keys(t.style).length) delete t.style; })}>{b.label}</button>
          {/each}
          <input type="color" aria-label="Otro color de fondo" title="Otro color de fondo" value={/^#[0-9a-f]{6}$/i.test(sel.style?.background ?? '') ? sel.style!.background : '#ffffff'}
            onchange={(e) => { const v = e.currentTarget.value.toUpperCase(); ed.editRegion(sel.id, 'cambiar el fondo', (t) => (t.style = { ...(t.style ?? {}), background: v })); }} />
        </div>
        <label class="small muted" for="t-color">Texto</label>
        <input id="t-color" type="color" value={sel.style?.color ?? '#000000'}
          onchange={(e) => { const v = e.currentTarget.value.toUpperCase(); ed.editRegion(sel.id, 'cambiar el color', (t) => { if (v === '#000000') { if (t.style) delete t.style.color; } else t.style = { ...(t.style ?? {}), color: v }; if (t.style && !Object.keys(t.style).length) delete t.style; }); }} />
      </div>
      <p class="small muted hint">«Sin fondo» deja ver el dibujo: para onomatopeyas y texto sobre la imagen.</p>
      <ShapeControls {ed} noun="región" />
    </div>
  {/if}

  {#if ed.texts.length}
    <p class="small muted">El orden de la lista es el orden de lectura. Arrastra para cambiarlo.</p>
    <ol>
      {#each ed.texts as t, i (t.id)}
        {@const ref = original ? ed.textOf(t.id, original.id) : ''}
        <li class:selected={t.id === ed.selected} class:dragging={t.id === dragId}
          ondragover={(e) => e.preventDefault()}
          ondrop={(e) => { e.preventDefault(); if (dragId) ed.move(dragId, i); dragId = undefined; }}>
          <div class="row-head">
            <button class="n" draggable="true" title="Arrastra para cambiar el orden" aria-label="Texto {i + 1}: seleccionar"
              ondragstart={(e) => { dragId = t.id; e.dataTransfer?.setData('text/plain', t.id); }} ondragend={() => (dragId = undefined)}
              onclick={() => (ed.selected = t.id)}>{i + 1}</button>
            <span class="kind small">{kindName(t.kind)}</span>
            {#if ed.review[t.id]}<span class="review small" title="El OCR no está seguro de este texto: revísalo">Revisar</span>{/if}
            <span class="actions">
              <button class="mini" aria-label="Leer el texto de la imagen" title="Leer el texto de la imagen (OCR)" disabled={busy} onclick={() => onocr('region', t.id)}>🔤</button>
              <button class="mini" aria-label="Antes" title="Antes ([)" disabled={i === 0} onclick={() => ed.move(t.id, i - 1)}>↑</button>
              <button class="mini" aria-label="Después" title="Después (])" disabled={i === ed.texts.length - 1} onclick={() => ed.move(t.id, i + 1)}>↓</button>
              <button class="mini danger" aria-label="Borrar" title="Borrar (Supr)" onclick={() => { ed.selected = t.id; ed.remove(t.id); }}>✕</button>
            </span>
          </div>
          {#if ref}<p class="ref small" lang={original?.lang}>{ref}</p>{/if}
          <textarea use:area={t.id} class="input" rows="2" lang={active?.lang} dir="auto"
            placeholder={active ? (active.lettering === 'image' ? 'Lo que pone en la imagen…' : 'Lo que dice en esta traducción…') : 'Añade un idioma para escribir'}
            disabled={!active} value={ed.textOf(t.id)}
            onfocus={() => (ed.selected = t.id)}
            oninput={(e) => ed.setText(t.id, e.currentTarget.value)}></textarea>
        </li>
      {/each}
    </ol>
  {:else}
    <div class="empty">
      <p><strong>Esta página no tiene textos.</strong></p>
      <p class="small muted">Detecta los bocadillos y cartelas, o dibújalos con <kbd>R</kbd>, <kbd>E</kbd> o <kbd>P</kbd> (también las onomatopeyas). Se enlazan solos a su viñeta.</p>
      <button class="btn small primary text" disabled={busy} onclick={ondetect}>✨ Detectar bocadillos</button>
    </div>
  {/if}

  {#if empty > 0 || unreadAll > 0}
    <footer>
      {#if empty > 0}
        <button class="btn small" disabled={busy} onclick={ondetectall}>Detectar bocadillos en {empty === 1 ? 'la página sin textos' : `${empty} páginas sin textos`}</button>
      {/if}
      {#if unreadAll > 0}
        <button class="btn small" disabled={busy} onclick={() => onocr('all')}>Leer el texto de {unreadAll === 1 ? 'la región sin leer' : `las ${unreadAll} regiones sin leer`}</button>
      {/if}
    </footer>
  {/if}
</section>

<style>
  .list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; align-content: start; }
  header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }
  header .tools { display: flex; gap: 2px; }
  header .btn { white-space: nowrap; padding: 0 8px; }
  .lang-label { margin-bottom: -6px; }
  header .btn[aria-pressed="true"] { background: var(--info-soft); color: var(--info); }
  h3 { display: flex; gap: 8px; align-items: center; }
  .count { min-width: 22px; padding: 0 7px; border-radius: 999px; background: var(--surface-2); font-size: 12px; text-align: center; }
  .lang { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 6px; }
  .lang select { min-width: 0; }
  .hint { margin: 0; line-height: 1.4; }
  .sel { padding: 12px; display: grid; gap: 10px; box-shadow: none; border-color: var(--info); }
  .sel-head { display: flex; align-items: center; gap: 8px; }
  .sel-head .n { cursor: default; }
  .grid { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px 10px; align-items: center; }
  .grid select { min-width: 0; width: 100%; }
  .bgs { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
  .bgs .chip { padding: 0 10px; white-space: nowrap; }
  input[type="color"] { width: 34px; height: 28px; padding: 0 2px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); cursor: pointer; }
  ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  li { display: grid; gap: 4px; padding: 6px; border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--surface); }
  li.selected { border-color: var(--info); box-shadow: 0 0 0 1px var(--info); }
  li.dragging { opacity: 0.4; }
  .row-head { display: flex; align-items: center; gap: 8px; }
  .n { width: 26px; height: 22px; display: grid; place-items: center; border: 0; border-radius: 6px; background: var(--info); color: #fff; font: 700 12px var(--font); cursor: grab; flex: none; }
  .kind { flex: 1; color: var(--ink-2); font-weight: 600; }
  .actions { display: flex; gap: 2px; opacity: 0.5; transition: opacity var(--t); }
  li:hover .actions, li.selected .actions, li:focus-within .actions { opacity: 1; }
  .mini { width: 26px; height: 24px; border: 0; border-radius: 6px; background: none; color: var(--ink-2); cursor: pointer; font: inherit; }
  .mini:hover:not(:disabled) { background: var(--surface-2); color: var(--ink); }
  .mini:disabled { opacity: 0.3; }
  .mini.danger:hover { color: var(--accent); }
  .ref { margin: 0 2px; padding: 4px 8px; border-left: 3px solid var(--line); color: var(--ink-2); white-space: pre-wrap; }
  textarea { width: 100%; min-height: 52px; resize: vertical; field-sizing: content; font: inherit; font-size: 14px; line-height: 1.4; }
  .empty { display: grid; gap: 8px; padding: 14px; border: 1px dashed var(--line); border-radius: var(--r); }
  .empty p { margin: 0; }
  .empty .btn { justify-self: start; }
  .btn.text { background: var(--info); }
  footer { padding-top: 6px; border-top: 1px solid var(--line); display: grid; gap: 6px; justify-items: start; }
  .ocr { justify-self: stretch; }
  .review { padding: 0 8px; border-radius: 999px; background: color-mix(in srgb, #d08a12 18%, transparent); color: #9a6408; font-weight: 700; }
  kbd { padding: 0 5px; border: 1px solid var(--line); border-radius: 4px; font: 600 12px var(--font); background: var(--surface); }
</style>
