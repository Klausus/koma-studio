<script lang="ts">
  // Cuántas páginas se procesan a la vez en la CPU (un worker cada una). Lo comparten el OCR y la
  // profundidad en la CPU (D31, D32). Por defecto depende de los núcleos y la memoria del equipo.
  import { onMount } from 'svelte';
  import { depthSettings, detect, setWorkers, workersFor } from '../../lib/depth/device.svelte.ts';

  let { note = '' }: { note?: string } = $props();
  onMount(() => { detect(); });
  const info = $derived(depthSettings.info);
  const workers = $derived.by(() => { void depthSettings.workers; return info ? workersFor(info) : 1; });
</script>

{#if info}
  <label class="row small">
    Páginas a la vez en la CPU
    <input type="number" min="1" max={info.cores} value={workers} onchange={(e) => setWorkers(Number(e.currentTarget.value) || undefined)} />
    {#if depthSettings.workers}<button class="link" onclick={() => setWorkers(undefined)}>Automático</button>{:else}<span class="muted">(automático, {info.cores} núcleos)</span>{/if}
  </label>
  {#if note}<p class="small muted">{note}</p>{/if}
{/if}

<style>
  .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .row input { width: 64px; }
  .link { border: 0; background: none; color: var(--accent); font: inherit; cursor: pointer; padding: 0; text-decoration: underline; }
  p { margin: 0; }
</style>
