<script lang="ts">
  // La ficha del cómic, editable desde el editor: tipo y lectura, la obra, y créditos y sinopsis. Usa
  // los mismos pasos que el asistente; al guardar, cambia los metadatos de una vez (se deshace con
  // Ctrl+Z) sin perder los títulos que haya en otros idiomas.
  import { setContext, untrack } from 'svelte';
  import type { Manifest } from 'koma-js';
  import { applyMetadata, draftFromDoc, type Draft } from '../../lib/draft.ts';
  import type { Opened } from '../../lib/open.ts';
  import StepKind from '../wizard/StepKind.svelte';
  import StepWork from '../wizard/StepWork.svelte';
  import StepCredits from '../wizard/StepCredits.svelte';

  let { opened, doc, onsave, onclose, onlangs }: {
    opened: Opened; doc: Manifest; onsave: (md: Manifest['metadata']) => void; onclose: () => void; onlangs: () => void;
  } = $props();
  setContext('koma:hide-sources', true);

  // svelte-ignore state_referenced_locally
  const view = { ...opened, manifest: doc };
  let d = $state<Draft>(untrack(() => draftFromDoc(opened, doc)));
  const initial = untrack(() => JSON.stringify(applyMetadata(doc, $state.snapshot(d) as Draft)));
  const changed = $derived(JSON.stringify(applyMetadata(doc, $state.snapshot(d) as Draft)) !== initial);

  const TABS = [{ id: 'work', label: 'La obra' }, { id: 'kind', label: 'Tipo y lectura' }, { id: 'credits', label: 'Créditos y sinopsis' }] as const;
  let tab = $state<(typeof TABS)[number]['id']>('work');

  function close() {
    if (changed && !confirm('Hay cambios en la ficha sin guardar. ¿Descartarlos?')) return;
    onclose();
  }
  function save() { onsave(applyMetadata(doc, $state.snapshot(d) as Draft)); }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); e.stopPropagation(); if (changed) save(); }
  }
</script>

<svelte:window {onkeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="bg" onclick={close}>
  <div class="dialog card appear" role="dialog" aria-modal="true" aria-labelledby="ficha-title" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <header>
      <h2 id="ficha-title">Ficha</h2>
      <div class="tabs" role="tablist">
        {#each TABS as t (t.id)}
          <button role="tab" aria-selected={tab === t.id} onclick={() => (tab = t.id)}>{t.label}</button>
        {/each}
      </div>
    </header>
    <div class="body">
      {#if tab === 'work'}
        <StepWork bind:d />
        <p class="small muted note">El idioma de las imágenes y las traducciones se cambian en <button class="link" onclick={onlangs}>Idiomas</button>; los capítulos, en la pestaña Índice del editor.</p>
      {:else if tab === 'kind'}
        <StepKind opened={view} bind:d />
      {:else}
        <StepCredits bind:d />
      {/if}
    </div>
    <footer>
      <button class="btn ghost" onclick={close}>Cancelar</button>
      <button class="btn primary" disabled={!changed} onclick={save}>Guardar cambios</button>
    </footer>
  </div>
</div>

<style>
  .bg { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: rgb(0 0 0 / 0.38); padding: 16px; }
  .dialog { width: min(820px, 100%); height: min(860px, 92vh); display: grid; grid-template-rows: auto 1fr auto; padding: 0; overflow: hidden; }
  header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 18px 24px 14px; border-bottom: 1px solid var(--line); }
  h2 { margin: 0; }
  .tabs { display: flex; gap: 2px; padding: 2px; border-radius: 10px; background: var(--surface-2); }
  .tabs button { padding: 7px 12px; border: 0; border-radius: 8px; background: none; color: var(--ink-2); font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
  .tabs button[aria-selected="true"] { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgb(0 0 0 / 0.12); }
  .body { overflow-y: auto; padding: 20px 24px; }
  .body :global(h2) { font-size: 20px; }
  .note { margin: 0; }
  .link { border: 0; background: none; padding: 0; color: inherit; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
  footer { display: flex; justify-content: flex-end; gap: 8px; padding: 14px 24px; border-top: 1px solid var(--line); }
</style>
