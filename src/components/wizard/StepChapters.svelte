<script lang="ts">
  import { newKey, type ChapterDraft, type Draft } from '../../lib/draft.ts';
  import type { Opened } from '../../lib/open.ts';
  import SourceBadge from '../ui/SourceBadge.svelte';
  import PageImage from '../ui/PageImage.svelte';

  let { opened, d = $bindable() }: { opened: Opened; d: Draft } = $props();
  const pages = $derived(opened.manifest.pages);
  const total = $derived(pages.length);
  const TYPES = [
    { id: 'chapter', label: 'Capítulo' }, { id: 'episode', label: 'Episodio' }, { id: 'cover', label: 'Portada' },
    { id: 'preface', label: 'Prefacio' }, { id: 'extra', label: 'Extra' }, { id: 'afterword', label: 'Epílogo' }, { id: 'other', label: 'Otro' },
  ];
  const fileOf = (i: number) => opened.files.find((f) => f.name === pages[i]?.image);
  const sorted = $derived([...d.chapters.value].sort((a, b) => a.startPage - b.startPage));
  const endOf = (c: ChapterDraft) => {
    const next = sorted.find((x) => x.startPage > c.startPage);
    return next ? next.startPage : total;
  };

  const touch = () => { d.chapters.edited = true; };
  // El tipo que se añade sigue al de los que ya hay (capítulos o episodios).
  const addType = $derived(sorted.findLast((c) => c.type === 'chapter' || c.type === 'episode')?.type ?? (d.layout.value === 'scrolled' ? 'episode' : 'chapter'));
  function add() {
    const last = sorted.at(-1);
    const start = last ? Math.min(total - 1, last.startPage + 1) : 0;
    const n = sorted.filter((c) => c.type === 'chapter').length + (Number(d.chapterRange?.from ?? 1) || 1);
    d.chapters.value.push({ key: newKey(), title: '', number: String(n), type: addType, startPage: start });
    touch();
  }
  function remove(key: string) {
    d.chapters.value = d.chapters.value.filter((c) => c.key !== key);
    touch();
  }
  function setPage(c: ChapterDraft, v: number) {
    c.startPage = Math.max(0, Math.min(total - 1, v));
    touch();
  }
</script>

<h2 tabindex="-1">Capítulos</h2>
<p class="lead muted">
  {#if d.chapters.value.length}
    Revisa dónde empieza cada uno. Cada capítulo llega hasta la página anterior al siguiente.
  {:else}
    No hemos encontrado un índice. Puedes marcar dónde empieza cada capítulo ahora o más tarde en el editor.
  {/if}
  <SourceBadge source={d.chapters.source} edited={d.chapters.edited} />
</p>

{#if d.chapterRange && !d.chapters.value.length}
  <p class="tip">💡 El nombre del archivo indica los capítulos {d.chapterRange.from}–{d.chapterRange.to}.</p>
{/if}

<ol class="list">
  {#each sorted as c (c.key)}
    <li class="item card">
      <div class="thumb"><PageImage file={fileOf(c.startPage)} alt="Página {c.startPage + 1}" /></div>
      <div class="fields">
        <div class="line">
          <select class="select type" bind:value={c.type} onchange={touch} aria-label="Tipo">
            {#each TYPES as t}<option value={t.id}>{t.label}</option>{/each}
          </select>
          {#if c.type === 'chapter' || c.type === 'episode'}
            <input class="input num" bind:value={c.number} oninput={touch} aria-label="Número" placeholder="Nº" inputmode="decimal" />
          {/if}
          <input class="input" bind:value={c.title} oninput={touch} aria-label="Título" placeholder="Título (opcional)" />
        </div>
        <div class="line pages">
          <span class="small muted">Empieza en la página</span>
          <button class="btn small ghost" aria-label="Página anterior" onclick={() => setPage(c, c.startPage - 1)}>‹</button>
          <input class="input pg" type="number" min="1" max={total} value={c.startPage + 1} onchange={(e) => setPage(c, Number((e.target as HTMLInputElement).value) - 1)} aria-label="Página inicial" />
          <button class="btn small ghost" aria-label="Página siguiente" onclick={() => setPage(c, c.startPage + 1)}>›</button>
          <span class="small muted">hasta la {endOf(c)} · {endOf(c) - c.startPage} pág.</span>
        </div>
      </div>
      <button class="btn small ghost remove" onclick={() => remove(c.key)} aria-label="Quitar">✕</button>
    </li>
  {/each}
</ol>

<button class="btn" onclick={add}>＋ Añadir {addType === 'episode' ? 'episodio' : 'capítulo'}</button>

<style>
  .lead { margin: 10px 0 20px; font-size: 16px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .tip { padding: 12px 16px; border-radius: var(--r); background: var(--info-soft); margin-bottom: 16px; }
  .list { list-style: none; margin: 0 0 16px; padding: 0; display: grid; gap: 10px; }
  .item { display: flex; gap: 14px; padding: 10px; align-items: center; box-shadow: none; border-radius: var(--r); }
  .thumb { width: 54px; aspect-ratio: 2 / 3; border-radius: 6px; overflow: hidden; background: var(--surface-2); flex: none; }
  .fields { flex: 1; display: grid; gap: 8px; min-width: 0; }
  .line { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .type { width: 140px; flex: none; }
  .num { width: 76px; flex: none; }
  .line > .input:last-child { flex: 1; min-width: 160px; }
  .pg { width: 84px; min-height: 34px; padding: 4px 10px; }
  .remove { align-self: flex-start; }
</style>
