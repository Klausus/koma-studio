<script lang="ts">
  // Lo que falta para leer el texto en un idioma o para calcular la profundidad (el motor y su modelo),
  // con su tamaño: se instala y se sigue con lo que se estaba haciendo.
  import { installPacks, ocr } from '../../lib/ocr/install.svelte.ts';
  import { packSize, type OcrPack } from '../../lib/ocr/packs.ts';
  import { mb } from '../../lib/ocr/format.ts';
  import { langName } from '../../lib/labels.ts';

  let { packs, lang, title, intro = 'Para reconocer el texto hace falta instalar, una sola vez:', action = 'Instalar y leer', onclose, ondone }: {
    packs: OcrPack[]; lang?: string; title?: string; intro?: string; action?: string; onclose: () => void; ondone: () => void;
  } = $props();
  const total = $derived(packs.reduce((n, p) => n + packSize(p), 0));
  async function go() {
    try { await installPacks(packs); ondone(); } catch { /* el error se ve en el diálogo */ }
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && !ocr.busy) { e.preventDefault(); e.stopPropagation(); onclose(); }
  }
</script>

<svelte:window {onkeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="bg" onclick={() => { if (!ocr.busy) onclose(); }}>
  <div class="dialog card appear" role="dialog" aria-modal="true" aria-labelledby="ocri-title" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <h2 id="ocri-title">{title ?? `Leer el texto en ${langName(lang ?? '').toLowerCase()}`}</h2>
    <p class="small muted">{intro}</p>
    <ul>
      {#each packs as p (p.id)}<li><span>{p.label}</span><span class="muted">{mb(packSize(p))}</span></li>{/each}
    </ul>
    <p class="small muted">Se descarga de la propia aplicación ({mb(total)} en total), funciona en tu equipo y, después, sin conexión. Lo puedes quitar en Ajustes.</p>
    {#if ocr.busy}
      <div class="progress" role="status">
        <span class="small">Instalando… {mb(ocr.busy.done)} de {mb(ocr.busy.total)}</span>
        <div class="track"><div class="fill" style:width="{(ocr.busy.done / ocr.busy.total) * 100}%"></div></div>
      </div>
    {:else}
      {#if ocr.error}<p class="small err" role="alert">{ocr.error}</p>{/if}
      <footer>
        <button class="btn ghost" onclick={onclose}>Ahora no</button>
        <button class="btn primary" onclick={go}>{action}</button>
      </footer>
    {/if}
  </div>
</div>

<style>
  .bg { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; background: rgb(0 0 0 / 0.38); padding: 16px; }
  .dialog { width: min(460px, 100%); padding: 20px 22px; display: grid; gap: 12px; }
  h2, p { margin: 0; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  li { display: flex; justify-content: space-between; padding: 8px 12px; border-radius: var(--r-sm); background: var(--surface-2); font-weight: 600; }
  footer { display: flex; justify-content: flex-end; gap: 8px; }
  .progress { display: grid; gap: 6px; }
  .track { height: 8px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .fill { height: 100%; background: var(--accent); transition: width var(--t); }
  .err { color: var(--accent); font-weight: 600; }
</style>
