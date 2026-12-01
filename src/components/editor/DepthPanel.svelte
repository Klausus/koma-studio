<script lang="ts">
  // Profundidad de la página (extensión depth, spec §10.1): si tiene mapa y si sigue al día con sus
  // viñetas y textos, calcularlo (esta página o todas las que falten), verlo sobre la página o quitarlo.
  import type { EditorState } from '../../lib/editor.svelte.ts';

  let { ed, busy, oncompute }: { ed: EditorState; busy: boolean; oncompute: (scope: 'page' | 'all') => void } = $props();

  const state = $derived(ed.depthState());
  const pending = $derived.by(() => {
    void ed.version; void ed.depthTick;
    return ed.doc.pages.reduce((n, _, i) => n + (ed.depthState(i) === 'ok' ? 0 : 1), 0);
  });
</script>

<section class="depth" aria-label="Profundidad">
  <header>
    <h3>Profundidad</h3>
    {#if state === 'ok'}<span class="tag ok">Al día</span>
    {:else if state === 'stale'}<span class="tag stale">Desactualizado</span>{/if}
  </header>
  <p class="small muted">
    {#if state === 'none'}Calcula la profundidad para el efecto de paralaje al leer: el dibujo de cada viñeta se mueve un poco y los textos quedan quietos. Hazlo cuando las viñetas y los textos estén bien.
    {:else if state === 'stale'}Las viñetas o los textos han cambiado desde que se calculó el mapa: recalcúlalo.
    {:else}La página tiene mapa de profundidad. Pruébalo en la vista de lectura.{/if}
  </p>
  <div class="row">
    <button class="btn small" class:primary={state !== 'ok'} disabled={busy} onclick={() => oncompute('page')}>{state === 'none' ? 'Calcular esta página' : 'Recalcular'}</button>
    {#if state !== 'none'}
      <label class="check small"><input type="checkbox" bind:checked={ed.showDepth} /> Ver el mapa</label>
      <button class="btn small ghost" disabled={busy} onclick={() => ed.clearDepth(ed.current)} title="Quitar el mapa de esta página">Quitar</button>
    {/if}
  </div>
  {#if pending > 0 && (pending > 1 || state === 'ok')}
    <button class="btn small all" disabled={busy} onclick={() => oncompute('all')}>
      {ed.depthCount ? `Calcular las ${pending} páginas que faltan o han cambiado` : `Calcular todo el cómic (${pending} páginas)`}
    </button>
  {/if}
</section>

<style>
  .depth { display: grid; gap: 8px; padding-top: 12px; border-top: 1px solid var(--line); }
  header { display: flex; align-items: center; gap: 8px; }
  h3 { margin: 0; }
  p { margin: 0; }
  .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .all { justify-self: start; }
  .tag { padding: 1px 8px; border-radius: 999px; font-size: 12px; font-weight: 700; }
  .tag.ok { background: var(--ok-soft); color: var(--ok); }
  .tag.stale { background: var(--warn-soft); color: var(--warn); }
  .check { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
</style>
