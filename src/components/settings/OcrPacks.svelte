<script lang="ts">
  // Motor y modelos (OCR y profundidad): estado, tamaño, instalar y quitar. Lo usan los ajustes.
  import { DEPTH, DEPTH_F16, DEPTH_F32, MODELS, RUNTIME, RUNTIME_GPU, packSize, type OcrPack } from '../../lib/ocr/packs.ts';
  import { installPacks, ocr, removePack } from '../../lib/ocr/install.svelte.ts';
  import { mb } from '../../lib/ocr/format.ts';
  import { BERGAMOT_RUNTIME, MT_PACKS } from '../../lib/mt/bergamot-packs.ts';

  let { highlight = [], items = [RUNTIME, ...MODELS], soon = true }: { highlight?: string[]; items?: OcrPack[]; soon?: boolean } = $props();

  async function install(p: OcrPack) {
    // Un modelo necesita su motor (el de la GPU o el de la CPU): se instalan juntos.
    const engine = p === DEPTH_F16 || p === DEPTH_F32 ? RUNTIME_GPU : p.id.startsWith('mt-') ? BERGAMOT_RUNTIME
      : p === RUNTIME || p === RUNTIME_GPU || p === BERGAMOT_RUNTIME || p.id.startsWith('dict-') ? undefined : RUNTIME;
    const list = engine && !ocr.installed[engine.id] ? [engine, p] : [p];
    await installPacks(list).catch(() => {});
  }
  async function remove(p: OcrPack) {
    if (p.id === RUNTIME.id && [...MODELS, DEPTH].some((m) => ocr.installed[m.id]) && !confirm('Sin el motor, los modelos instalados (idiomas y profundidad en la CPU) no funcionan. ¿Quitarlo?')) return;
    if (p.id === RUNTIME_GPU.id && [DEPTH_F16, DEPTH_F32].some((m) => ocr.installed[m.id]) && !confirm('Sin el motor de la GPU, la profundidad en la GPU no funciona. ¿Quitarlo?')) return;
    if (p.id === BERGAMOT_RUNTIME.id && MT_PACKS.some((m) => ocr.installed[m.id]) && !confirm('Sin el motor, los idiomas de traducción instalados no funcionan. ¿Quitarlo?')) return;
    await removePack(p);
  }
</script>

<ul class="packs">
  {#each items as p (p.id)}
    <li class:hl={highlight.includes(p.id)}>
      <div class="info">
        <strong>{p.label}</strong>
        <span class="small muted">{p.hint}</span>
      </div>
      <span class="size small muted">{mb(packSize(p))}</span>
      {#if ocr.installed[p.id]}
        <span class="ok small">✓ Instalado</span>
        <button class="btn small ghost" disabled={!!ocr.busy} onclick={() => remove(p)}>Quitar</button>
      {:else}
        <button class="btn small" disabled={!!ocr.busy} onclick={() => install(p)}>Instalar</button>
      {/if}
    </li>
  {/each}
  {#if soon}
  <li class="soon">
    <div class="info">
      <strong>Manga japonés en vertical (manga-ocr)</strong>
      <span class="small muted">Lee el japonés vertical y el furigana del manga. Será una descarga voluntaria en la aplicación de escritorio.</span>
    </div>
    <span class="small muted">Próximamente</span>
  </li>
  {/if}
</ul>
{#if ocr.busy}
  <div class="progress" role="status">
    <span class="small">Instalando {ocr.busy.label}… {mb(ocr.busy.done)} de {mb(ocr.busy.total)}</span>
    <div class="track"><div class="fill" style:width="{(ocr.busy.done / ocr.busy.total) * 100}%"></div></div>
  </div>
{/if}
{#if ocr.error}<p class="small err" role="alert">{ocr.error}</p>{/if}

<style>
  .packs { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  li { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid var(--line); border-radius: var(--r-sm); }
  li.hl { border-color: var(--info); box-shadow: 0 0 0 1px var(--info); }
  li.soon { opacity: 0.6; border-style: dashed; }
  .info { flex: 1; display: grid; gap: 2px; min-width: 0; }
  .size { white-space: nowrap; }
  .ok { color: #1d7a45; font-weight: 700; white-space: nowrap; }
  .progress { display: grid; gap: 6px; margin-top: 8px; }
  .track { height: 8px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .fill { height: 100%; background: var(--accent); transition: width var(--t); }
  .err { color: var(--accent); font-weight: 600; margin: 6px 0 0; }
</style>
