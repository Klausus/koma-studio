<script lang="ts">
  import { getContext } from 'svelte';
  import type { Source } from '../../lib/draft.ts';
  import { SOURCE_LABEL } from '../../lib/labels.ts';

  let { source, edited = false }: { source?: Source; edited?: boolean } = $props();
  // En la ficha del editor no se dice de dónde salió cada dato (ya está revisado).
  const hideSource = getContext<boolean>('koma:hide-sources') ?? false;
</script>

{#if edited}
  <span class="badge user">Cambiado por ti</span>
{:else if source && !hideSource}
  <span class="badge" title="Lo hemos encontrado automáticamente. Compruébalo.">{SOURCE_LABEL[source]}</span>
{/if}

<style>
  .badge {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 2px 8px; border-radius: 999px;
    font-size: 12px; font-weight: 600;
    background: var(--info-soft); color: var(--info);
  }
  .badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  .badge.user { background: var(--ok-soft); color: var(--ok); }
</style>
