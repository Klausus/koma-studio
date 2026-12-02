<script lang="ts">
  // Índice del cómic (capítulos, episodios, portada…) editable en el propio editor: cada entrada con
  // su tipo, número y título, de qué página a qué página va, y su título en la traducción que se
  // está editando. Los capítulos se empiezan o se mueven desde la página que se está viendo.
  import type { InputFile } from 'koma-js';
  import type { EditorState } from '../../lib/editor.svelte.ts';
  import { CONTENT_TYPES, langName } from '../../lib/labels.ts';
  import PageImage from '../ui/PageImage.svelte';

  let { ed, fileOf, scrolled }: { ed: EditorState; fileOf: (i: number) => InputFile | undefined; scrolled: boolean } = $props();

  const list = $derived(ed.chapters);
  const here = $derived(ed.chapterAt(ed.current));
  const startsHere = $derived(list.some((x) => x.start === ed.current));
  // «la página» / «el tramo».
  const w = $derived(scrolled
    ? { n: 'tramo', ns: 'tramos', la: 'el tramo', first: 'su primer tramo', that: 'ese tramo', this: 'este tramo', from: 'desde el tramo', at: 'en el tramo' }
    : { n: 'página', ns: 'páginas', la: 'la página', first: 'su primera página', that: 'esa página', this: 'esta página', from: 'desde la página', at: 'en la página' });
  /** Traducción de texto en la que se escribe: se traduce también el título. */
  const tr = $derived(ed.activeRef?.lettering === 'text' ? ed.activeRef : undefined);
  const nextType = $derived(list.filter((x) => x.start < ed.current && (x.c.type === 'chapter' || x.c.type === 'episode')).at(-1)?.c.type ?? (scrolled ? 'episode' : 'chapter'));
  const firstTitle = (t?: Record<string, string>) => (t ? Object.values(t)[0] ?? '' : '');

  function add() {
    const id = ed.addChapter(ed.current);
    if (id) {
      ed.toast = { text: `${nextType === 'episode' ? 'Episodio nuevo' : 'Capítulo nuevo'} ${w.from} ${ed.current + 1}`, undo: true };
      queueMicrotask(() => document.querySelector<HTMLInputElement>(`[data-entry="${id}"] input.title`)?.focus());
    }
  }
  function startHere(id: string) {
    if (!ed.setChapterStart(id, ed.current)) ed.toast = { text: `Solo puede empezar entre el inicio del anterior y el del siguiente` };
  }
</script>

<div class="contents">
  <p class="small muted intro">
    {#if list.length}
      Cada entrada va desde {w.first} hasta justo antes de la siguiente. Para cambiar dónde empieza una, ve a {w.that} y pulsa «Empieza aquí».
    {:else}
      Este cómic no tiene índice. Ve a {w.la} donde empieza el primer capítulo y añádelo.
    {/if}
  </p>

  <ol class="list">
    {#each list as x (x.c.id)}
      {@const isHere = here?.id === x.c.id}
      <li class="entry" class:here={isHere} data-entry={x.c.id}>
        <button class="thumb" onclick={() => ed.goTo(x.start)} title="Ir a {w.la} {x.start + 1}" aria-label="Ir a {w.la} {x.start + 1}">
          <PageImage file={fileOf(x.start)} alt="" fit={scrolled ? 'cover' : 'contain'} />
        </button>
        <div class="fields">
          <div class="line top">
            <select class="select type" value={x.c.type} onchange={(e) => ed.updateChapter(x.c.id, { type: (e.target as HTMLSelectElement).value })} aria-label="Tipo">
              {#each CONTENT_TYPES as t}<option value={t.id}>{t.label}</option>{/each}
              {#if !CONTENT_TYPES.some((t) => t.id === x.c.type)}<option value={x.c.type}>{x.c.type}</option>{/if}
            </select>
            {#if x.c.type === 'chapter' || x.c.type === 'episode' || x.c.number}
              <input class="input num" value={x.c.number ?? ''} oninput={(e) => ed.updateChapter(x.c.id, { number: (e.target as HTMLInputElement).value })} aria-label="Número" placeholder="Nº" inputmode="decimal" />
            {/if}
            <button class="btn small ghost remove" onclick={() => { ed.removeChapter(x.c.id); ed.toast = { text: 'Entrada quitada del índice', undo: true }; }} aria-label="Quitar del índice" title="Quitar del índice">✕</button>
          </div>
          <input class="input title" value={firstTitle(x.c.title)} oninput={(e) => ed.updateChapter(x.c.id, { title: (e.target as HTMLInputElement).value })} aria-label="Título" placeholder="Título (opcional)" />
          {#if tr}
            <span class="trlabel">{langName(tr.lang)}{tr.label ? ` · ${tr.label}` : ''}</span>
            <input class="input title tr" value={ed.chapterTitleIn(x.c.id, tr.id)} oninput={(e) => ed.setChapterTitleIn(x.c.id, (e.target as HTMLInputElement).value, tr.id)}
              aria-label="Título en {langName(tr.lang)}" placeholder="Título en {langName(tr.lang).toLowerCase()}{tr.label ? ` (${tr.label})` : ''}" />
          {/if}
          <div class="line meta small">
            <button class="link" onclick={() => ed.goTo(x.start)}>{x.start === x.end ? `${w.n} ${x.start + 1}` : `${w.ns} ${x.start + 1}–${x.end + 1}`}</button>
            {#if x.start !== ed.current && !startsHere}
              <button class="link" onclick={() => startHere(x.c.id)} title="Que empiece {w.at} que estás viendo ({ed.current + 1})">Empieza aquí</button>
            {/if}
          </div>
        </div>
      </li>
    {/each}
  </ol>

  <button class="btn small add" disabled={startsHere} onclick={add}
    title={startsHere ? `Ya empieza una entrada en ${w.this}` : undefined}>
    ＋ {nextType === 'episode' ? 'Episodio' : 'Capítulo'} {w.from} {ed.current + 1}
  </button>
</div>

<style>
  .contents { display: grid; gap: 12px; }
  .intro { margin: 0; }
  .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .entry { display: grid; grid-template-columns: 36px 1fr; gap: 8px; padding: 8px; border: 1px solid var(--line); border-radius: var(--r-sm, 10px); background: var(--surface); }
  .entry.here { border-color: var(--accent); box-shadow: inset 3px 0 0 var(--accent); }
  .thumb { width: 36px; aspect-ratio: 2 / 3; padding: 0; border: 0; border-radius: 5px; overflow: hidden; background: var(--surface-2); cursor: pointer; align-self: start; }
  .fields { display: grid; gap: 6px; min-width: 0; }
  .line { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  .entry .input, .entry .select { min-height: 32px; height: 32px; padding: 4px 8px; font-size: 14px; }
  .line.top { flex-wrap: nowrap; }
  .type { flex: 1; min-width: 0; }
  .num { width: 52px; flex: none; }
  .title { width: 100%; min-width: 0; }
  .title.tr { border-style: dashed; }
  .trlabel { margin: 2px 0 -4px; font-size: 11px; font-weight: 700; color: var(--info); text-transform: uppercase; letter-spacing: 0.03em; }
  .meta { gap: 12px; color: var(--ink-2); }
  .link { border: 0; background: none; padding: 0; color: inherit; font: inherit; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
  .remove { flex: none; padding: 2px 6px; }
  .add { justify-self: start; }
</style>
