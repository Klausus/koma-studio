<script lang="ts">
  // Ajustes de la profundidad (D31): qué tiene este equipo, por dónde calcular (automático o una vía
  // que admita), cuántas páginas a la vez en la CPU, y los modelos que necesita cada vía.
  import { onMount } from 'svelte';
  import OcrPacks from './OcrPacks.svelte';
  import { DEPTH, DEPTH_F16, DEPTH_F32, RUNTIME_GPU } from '../../lib/ocr/packs.ts';
  import {
    available, BACKEND_LABEL, chosen, depthSettings, detect, forgetBadGpu, packsFor, setMode, setWorkers, workersFor,
    type DepthBackend, type DepthMode,
  } from '../../lib/depth/device.svelte.ts';

  onMount(() => { detect(); });
  const info = $derived(depthSettings.info);
  const list = $derived(info ? available(info) : []);
  const auto = $derived(info ? (() => { void depthSettings.badGpu; return available(info)[0]; })() : undefined);
  const using = $derived.by(() => { void depthSettings.mode; void depthSettings.badGpu; return info ? chosen(info) : undefined; });
  const bad = $derived(info?.gpu ? depthSettings.badGpu?.[info.gpu.name] : undefined);
  const ALL: DepthBackend[] = ['gpu-f16', 'gpu-f32', 'cpu'];
  const why = (b: DepthBackend) => !info ? '' : b === 'cpu' ? '' : !info.gpu ? info.gpuWhy ?? 'Sin GPU' : bad ? `La GPU ${bad}` : b === 'gpu-f16' && !info.gpu.f16 ? 'Esta GPU no admite media precisión (shader-f16)' : '';
  const workers = $derived.by(() => { void depthSettings.workers; return info ? workersFor(info) : 1; });
  const needed = $derived(using ? packsFor(using).map((p) => p.id) : []);
</script>

<div class="depth">
  {#if !info}
    <p class="small muted">Mirando qué tiene este equipo…</p>
  {:else}
    <dl class="small">
      <dt>GPU</dt>
      <dd>{#if info.gpu}{info.gpu.name} · {info.gpu.f16 ? 'admite media precisión (fp16)' : 'sin media precisión: se usa fp32'}{:else}<span class="muted">{info.gpuWhy}</span>{/if}</dd>
      <dt>CPU</dt>
      <dd>{info.cores} núcleos{info.memory ? ` · ${info.memory >= 8 ? '8 GB o más' : `${info.memory} GB`} de memoria` : ''}</dd>
    </dl>

    <fieldset>
      <legend class="small">Dónde calcular</legend>
      <label class="opt">
        <input type="radio" name="depth-mode" checked={depthSettings.mode === 'auto'} onchange={() => setMode('auto')} />
        <span><b>Automático</b> <span class="muted">(recomendado): {auto ? BACKEND_LABEL[auto] : ''}</span></span>
      </label>
      {#each ALL as b (b)}
        <label class="opt" class:off={!list.includes(b)}>
          <input type="radio" name="depth-mode" disabled={!list.includes(b)} checked={depthSettings.mode === b} onchange={() => setMode(b as DepthMode)} />
          <span>{BACKEND_LABEL[b]}{#if why(b)} <span class="muted">· {why(b)}</span>{/if}</span>
        </label>
      {/each}
      {#if bad}
        <p class="small muted">La GPU se dejó de usar porque {bad}. <button class="link" onclick={forgetBadGpu}>Volver a probarla</button></p>
      {/if}
    </fieldset>

    {#if using === 'cpu'}
      <label class="row small">
        Páginas a la vez en la CPU
        <input type="number" min="1" max={info.cores} value={workers} onchange={(e) => setWorkers(Number(e.currentTarget.value) || undefined)} />
        {#if depthSettings.workers}<button class="link" onclick={() => setWorkers(undefined)}>Automático</button>{:else}<span class="muted">(automático)</span>{/if}
      </label>
      <p class="small muted">Cada página a la vez ocupa unos 250 MB de memoria.</p>
    {/if}
  {/if}

  <OcrPacks items={[RUNTIME_GPU, DEPTH_F16, DEPTH_F32, DEPTH]} soon={false} highlight={needed} />
  <p class="small muted">Resaltado, lo que usa este equipo. Si falta, se ofrece instalarlo al calcular. El motor para la CPU es el mismo que el del OCR.</p>
</div>

<style>
  .depth { display: grid; gap: 10px; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0; }
  dt { font-weight: 700; }
  dd { margin: 0; overflow-wrap: anywhere; }
  fieldset { border: 1px solid var(--line); border-radius: var(--r-sm); padding: 8px 12px; display: grid; gap: 6px; margin: 0; }
  legend { padding: 0 4px; font-weight: 700; }
  .opt { display: flex; gap: 8px; align-items: baseline; cursor: pointer; }
  .opt.off { opacity: 0.55; cursor: default; }
  .row { display: flex; align-items: center; gap: 8px; }
  .row input { width: 64px; }
  .link { border: 0; background: none; color: var(--accent); font: inherit; cursor: pointer; padding: 0; text-decoration: underline; }
  p { margin: 0; }
</style>
