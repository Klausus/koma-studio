<script lang="ts">
  import type { Source } from '../../lib/draft.ts';
  import { SOURCE_LABEL } from '../../lib/labels.ts';

  let { source, edited = false }: { source?: Source; edited?: boolean } = $props();
</script>

{#if edited}
  <span class="badge user">Cambiado por ti</span>
{:else if source}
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
