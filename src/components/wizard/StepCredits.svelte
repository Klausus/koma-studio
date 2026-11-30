<script lang="ts">
  import { canonicalLang } from 'koma-js';
  import type { Draft } from '../../lib/draft.ts';
  import { GENRES, ROLES, genreLabel, langName, roleLabel } from '../../lib/labels.ts';
  import SourceBadge from '../ui/SourceBadge.svelte';

  let { d = $bindable() }: { d: Draft } = $props();
  const roleIds = Object.keys(ROLES);
  const MAIN_ROLES = ['story-and-art', 'story', 'art', 'colors', 'letters', 'cover', 'assistant', 'editor', 'original-work'];
  const genreIds = Object.keys(GENRES).filter((g) => g !== 'other');
  const nameOf = (c: { name: Record<string, string> }) => Object.values(c.name)[0] ?? '';

  function addPerson() {
    d.creators.value.push({ name: { und: '' }, roles: d.creators.value.length ? [] : ['story-and-art'] });
    d.creators.edited = true;
  }
  function setName(i: number, v: string) {
    const c = d.creators.value[i];
    const key = Object.keys(c.name)[0] ?? 'und';
    c.name = { ...c.name, [key]: v };
    d.creators.edited = true;
  }
  function toggleRole(i: number, r: string) {
    const c = d.creators.value[i];
    c.roles = c.roles.includes(r) ? c.roles.filter((x) => x !== r) : [...c.roles, r];
    d.creators.edited = true;
  }
  function toggleGenre(g: string) {
    const on = d.genres.value.includes(g);
    d.genres = { value: on ? d.genres.value.filter((x) => x !== g) : [...d.genres.value, g], edited: true };
  }
</script>

<h2 tabindex="-1">Créditos y ficha <span class="optional">opcional</span></h2>
<p class="lead muted">Quién la hizo, de qué va y cómo encontrarla. Puedes dejarlo para más tarde.</p>

<section class="block">
  <h3>Autoría <SourceBadge source={d.creators.source} edited={d.creators.edited} /></h3>
  {#each d.creators.value as c, i}
    <div class="person card">
      <input class="input" value={nameOf(c)} oninput={(e) => setName(i, (e.target as HTMLInputElement).value)} placeholder="Nombre" aria-label="Nombre" />
      <div class="chips">
        {#each MAIN_ROLES.filter((r) => roleIds.includes(r)) as r}
          <button class="chip" aria-pressed={c.roles.includes(r)} onclick={() => toggleRole(i, r)}>{roleLabel(r)}</button>
        {/each}
        {#each c.roles.filter((r) => !MAIN_ROLES.includes(r)) as r}
          <button class="chip" aria-pressed="true" onclick={() => toggleRole(i, r)}>{roleLabel(r)}</button>
        {/each}
      </div>
      <button class="btn small ghost remove" aria-label="Quitar" onclick={() => { d.creators.value.splice(i, 1); d.creators.edited = true; }}>✕</button>
    </div>
  {/each}
  <button class="btn small" onclick={addPerson}>＋ Añadir persona</button>
</section>

<section class="block">
  <h3>Géneros <SourceBadge source={d.genres.source} edited={d.genres.edited} /></h3>
  <div class="chips">
    {#each genreIds as g}
      <button class="chip" aria-pressed={d.genres.value.includes(g)} onclick={() => toggleGenre(g)}>{genreLabel(g)}</button>
    {/each}
    {#each d.genres.value.filter((g) => !genreIds.includes(g)) as g}
      <button class="chip" aria-pressed="true" onclick={() => toggleGenre(g)}>{genreLabel(g)}</button>
    {/each}
  </div>
  <label class="field tags">
    <span class="label">Otras etiquetas <span class="hint">subgéneros, temas… separados por comas</span> <SourceBadge source={d.tags.source} edited={d.tags.edited} /></span>
    <input class="input" bind:value={d.tags.value} oninput={() => (d.tags.edited = true)} placeholder="isekai, vida escolar, gatos" />
  </label>
</section>

<section class="block">
  <h3>Sinopsis</h3>
  <label class="field">
    <span class="label">De este tomo o capítulo <SourceBadge source={d.synopsis.source} edited={d.synopsis.edited} /></span>
    <textarea class="textarea" bind:value={d.synopsis.value} oninput={() => (d.synopsis.edited = true)} placeholder="El texto de la contraportada…"></textarea>
  </label>
  <details open={!!d.seriesSynopsis.value}>
    <summary>Sinopsis de la obra completa</summary>
    <label class="field">
      <span class="label sr-only">Sinopsis de la obra</span>
      <textarea class="textarea" bind:value={d.seriesSynopsis.value} oninput={() => (d.seriesSynopsis.edited = true)} placeholder="De qué trata la serie…"></textarea>
    </label>
  </details>
  <label class="field lang">
    <span class="label">Idioma en que escribes estos textos</span>
    <input class="input" bind:value={d.textLang.value} onchange={() => (d.textLang.value = canonicalLang(d.textLang.value || 'und'))} />
    <span class="hint">{langName(d.textLang.value)}</span>
  </label>
</section>

<style>
  .lead { margin: 10px 0 20px; font-size: 16px; }
  .optional { font-size: 13px; font-weight: 600; color: var(--ink-3); border: 1px solid var(--line); border-radius: 999px; padding: 2px 8px; vertical-align: middle; }
  .block { margin-bottom: 28px; display: grid; gap: 12px; justify-items: stretch; }
  .block > .btn { justify-self: start; }
  .block h3 { display: flex; gap: 8px; align-items: center; }
  .person { display: grid; grid-template-columns: minmax(180px, 260px) 1fr auto; gap: 12px; align-items: start; padding: 12px; box-shadow: none; border-radius: var(--r); }
  .tags { margin-top: 4px; }
  details summary { cursor: pointer; color: var(--ink-2); margin-bottom: 8px; }
  .lang { max-width: 260px; }
  @media (max-width: 820px) { .person { grid-template-columns: 1fr auto; } .person .chips { grid-column: 1 / -1; } }
</style>
