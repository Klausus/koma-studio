<script lang="ts">
  // Motor y modelos de OCR: estado, tamaño, instalar y quitar. Lo usan los ajustes y el diálogo de
  // instalación del editor.
  import { MODELS, RUNTIME, packSize, type OcrPack } from '../../lib/ocr/packs.ts';
  import { installPacks, ocr, removePack } from '../../lib/ocr/install.svelte.ts';
  import { mb } from '../../lib/ocr/format.ts';

  let { highlight = [] }: { highlight?: string[] } = $props();

  async function install(p: OcrPack) {
    // Un modelo necesita el motor: se instalan juntos.
    const list = p.id !== RUNTIME.id && !ocr.installed[RUNTIME.id] ? [RUNTIME, p] : [p];
    await installPacks(list).catch(() => {});
  }
  async function remove(p: OcrPack) {
    if (p.id === RUNTIME.id && MODELS.some((m) => ocr.installed[m.id]) && !confirm('Sin el motor, los idiomas instalados no funcionan. ¿Quitarlo?')) return;
    await removePack(p);
  }
</script>

<ul class="packs">
  {#each [RUNTIME, ...MODELS] as p (p.id)}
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
  <li class="soon">
    <div class="info">
      <strong>Manga japonés en vertical (manga-ocr)</strong>
      <span class="small muted">Lee el japonés vertical y el furigana del manga. Será una descarga voluntaria en la aplicación de escritorio.</span>
    </div>
    <span class="small muted">Próximamente</span>
  </li>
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
