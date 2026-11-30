<script lang="ts">
  import type { Draft } from '../../lib/draft.ts';
  import { UNIT_TYPES } from '../../lib/labels.ts';
  import SourceBadge from '../ui/SourceBadge.svelte';

  let { d = $bindable() }: { d: Draft } = $props();
  const unit = $derived(UNIT_TYPES.find((u) => u.id === d.unitType.value));
  const numberLabel: Record<string, string> = { volume: 'Número de tomo', chapter: 'Número de capítulo', issue: 'Número', episode: 'Número de episodio', special: 'Número (opcional)' };
</script>

<h2 tabindex="-1">La obra</h2>
<p class="lead muted">Con esto el lector sabrá a qué serie pertenece y en qué orden va.</p>

<label class="field">
  <span class="label">Nombre de la obra <SourceBadge source={d.series.source} edited={d.series.edited} /></span>
  <input class="input big" bind:value={d.series.value} oninput={() => (d.series.edited = true)} placeholder="Por ejemplo: Neon Genesis Evangelion" autocomplete="off" />
</label>

<div class="field">
  <span class="label">Este archivo es… <SourceBadge source={d.unitType.source} edited={d.unitType.edited} /></span>
  <div class="chips" role="radiogroup" aria-label="Tipo de publicación">
    {#each UNIT_TYPES as u (u.id)}
      <button class="chip" role="radio" aria-checked={d.unitType.value === u.id} title={u.hint} onclick={() => (d.unitType = { value: u.id, edited: true })}>{u.label}</button>
    {/each}
  </div>
  {#if unit}<span class="hint">{unit.hint}</span>{/if}
</div>

<div class="row">
  {#if d.unitType.value !== 'oneshot'}
    <label class="field num">
      <span class="label">{numberLabel[d.unitType.value] ?? 'Número'} <SourceBadge source={d.number.source} edited={d.number.edited} /></span>
      <input class="input big" bind:value={d.number.value} oninput={() => (d.number.edited = true)} inputmode="decimal" placeholder="1" />
    </label>
  {/if}
  <label class="field grow">
    <span class="label">Título de este {unit?.label.toLowerCase() ?? 'archivo'} <span class="hint">(opcional)</span> <SourceBadge source={d.title.source} edited={d.title.edited} /></span>
    <input class="input big" bind:value={d.title.value} oninput={() => (d.title.edited = true)} placeholder="Por ejemplo: Piso de Headon" />
  </label>
</div>

{#if d.chapterRange}
  <p class="tip">💡 El nombre del archivo dice que contiene los capítulos <strong>{d.chapterRange.from}–{d.chapterRange.to}</strong>.{d.chapters.value.length ? ` Hemos encontrado ${d.chapters.value.length} en el archivo: los revisarás en el paso de capítulos.` : ' Los marcarás en el paso de capítulos.'}</p>
{/if}

<style>
  .lead { margin: 10px 0 24px; font-size: 16px; }
  .field { margin-bottom: 24px; }
  .row { display: flex; gap: 16px; flex-wrap: wrap; }
  .num { flex: 0 0 230px; }
  .grow { flex: 1 1 280px; }
  .tip { padding: 12px 16px; border-radius: var(--r); background: var(--info-soft); color: var(--ink); }
</style>
