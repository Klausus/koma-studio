<script lang="ts">
  // Ajustes de la detección de texto con el modelo: el paquete, dónde detectar (automático: lo más rápido
  // de este equipo, medido la primera vez; o la GPU o la CPU) y lo medido, con «Volver a medir».
  import { onMount } from 'svelte';
  import OcrPacks from './OcrPacks.svelte';
  import { ocr } from '../../lib/ocr/install.svelte.ts';
  import { RUNTIME_GPU, TEXT_DET } from '../../lib/ocr/packs.ts';
  import { chosenDet, detInstalled, detSettings, measure, setDetMode, webgpu, type DetMode } from '../../lib/textdet/engine.svelte.ts';

  let gpu = $state<string | undefined>();
  let checked = $state(false);
  let busy = $state(false);
  let now = $state<{ backend: 'gpu' | 'cpu'; why: string }>();
  onMount(async () => { gpu = await webgpu(); checked = true; });
  const gpuReady = $derived(!!gpu && !!ocr.installed[RUNTIME_GPU.id]);
  const m = $derived(detSettings.measured);
  async function remeasure() {
    busy = true;
    try { await measure(); now = await chosenDet(); } finally { busy = false; }
  }
  $effect(() => { void detSettings.mode; void detSettings.measured; if (detInstalled() && m) chosenDet().then((c) => (now = c)); });
  const opts: { id: DetMode; label: string }[] = [{ id: 'auto', label: 'Automático' }, { id: 'gpu', label: 'GPU (WebGPU)' }, { id: 'cpu', label: 'CPU' }];
</script>

<OcrPacks items={[TEXT_DET]} soon={false} />
{#if checked}
  <fieldset class="small">
    <legend>Dónde detectar</legend>
    {#each opts as o (o.id)}
      <label class="opt" class:off={o.id === 'gpu' && !gpuReady}>
        <input type="radio" name="det-mode" disabled={o.id === 'gpu' && !gpuReady} checked={detSettings.mode === o.id} onchange={() => setDetMode(o.id)} />
        <span>
          <b>{o.label}</b>
          {#if o.id === 'auto'}<span class="muted"> (recomendado): lo más rápido en este equipo{now && detSettings.mode === 'auto' ? `, ahora la ${now.backend === 'gpu' ? 'GPU' : 'CPU'}` : ''}</span>{/if}
          {#if o.id === 'gpu' && !gpu}<span class="muted"> · este navegador no tiene WebGPU</span>{:else if o.id === 'gpu' && !gpuReady}<span class="muted"> · instala el motor para la GPU (en Profundidad)</span>{/if}
        </span>
      </label>
    {/each}
    <p class="muted">
      {#if m}Medido: GPU {m.gpu ?? '—'} ms, CPU {m.cpu ?? '—'} ms por página.{:else}Se mide la primera vez que se detecta en automático.{/if}
      {#if detInstalled()}<button class="link" disabled={busy} onclick={remeasure}>{busy ? 'Midiendo…' : 'Volver a medir'}</button>{/if}
    </p>
  </fieldset>
{/if}

<style>
  fieldset { border: 1px solid var(--line); border-radius: var(--r-sm); padding: 8px 12px; display: grid; gap: 6px; margin: 8px 0 0; }
  legend { padding: 0 4px; font-weight: 700; }
  .opt { display: flex; gap: 8px; align-items: baseline; cursor: pointer; }
  .opt.off { opacity: 0.55; cursor: default; }
  .link { border: 0; background: none; color: var(--accent); font: inherit; cursor: pointer; padding: 0; text-decoration: underline; }
  p { margin: 0; }
</style>
