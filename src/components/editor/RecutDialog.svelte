<script lang="ts">
  // Confirmar el nuevo corte de la tira: cuántos tramos quedan, cuántas imágenes se hacen nuevas y
  // en qué formato, y lo que conviene saber antes (desbordamientos, mapas de profundidad, guardado).
  import type { Manifest, RecutPlan } from 'koma-js';
  import type { RecutFormat } from '../../lib/recut.ts';

  let { doc, plan, cbz, onapply, onclose }: {
    doc: Manifest; plan: RecutPlan; cbz: boolean; onapply: (format: RecutFormat) => void; onclose: () => void;
  } = $props();

  const fresh = $derived(plan.tramos.filter((t) => t.keep === undefined));
  const kept = $derived(plan.tramos.length - fresh.length);
  /** ¿Alguno de los tramos nuevos sale de originales que no son PNG? Solo entonces hay que elegir formato. */
  const lossy = $derived(fresh.some((t) => t.pieces.some((p) => !/\.png$/i.test(doc.pages[p.page].image))));
  const lossyName = $derived(fresh.some((t) => t.pieces.some((p) => /\.webp$/i.test(doc.pages[p.page].image))) ? 'JPEG o WebP' : 'JPEG');
  const depthLost = $derived(new Set(fresh.flatMap((t) => t.pieces.map((p) => p.page)).filter((k) => doc.pages[k].depth)).size);
  let format = $state<RecutFormat>('same');

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onclose(); }
  }
</script>

<svelte:window {onkeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="bg" onclick={onclose}>
  <div class="dialog card appear" role="dialog" aria-modal="true" aria-labelledby="recut-title" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <h2 id="recut-title">Volver a cortar la tira</h2>
    <p>
      De {doc.pages.length} tramos a <strong>{plan.tramos.length}</strong>:
      {fresh.length} {fresh.length === 1 ? 'imagen nueva' : 'imágenes nuevas'}{kept ? `, y ${kept} tramo${kept === 1 ? '' : 's'} que no cambia${kept === 1 ? '' : 'n'} y se conserva${kept === 1 ? '' : 'n'} tal cual` : ''}.
    </p>

    {#if lossy}
      <div class="options" role="radiogroup" aria-label="Formato de las imágenes nuevas">
        <button class="option" role="radio" aria-checked={format === 'same'} onclick={() => (format = 'same')}>
          <span class="dot" aria-hidden="true"></span>
          <span class="text">
            <strong>{lossyName === 'JPEG' ? 'Como las originales (JPEG, con su misma calidad)' : 'Como las originales (JPEG con su misma calidad, WebP al 90 %)'}</strong>
            <span class="small muted">Ocupan casi lo mismo. Al comprimir de nuevo se pierde algo de calidad, muy poco.</span>
          </span>
        </button>
        <button class="option" role="radio" aria-checked={format === 'png'} onclick={() => (format = 'png')}>
          <span class="dot" aria-hidden="true"></span>
          <span class="text">
            <strong>PNG</strong>
            <span class="small muted">Sin ninguna pérdida, pero ocupan bastante más (varias veces lo que el original).</span>
          </span>
        </button>
      </div>
    {:else}
      <p class="small muted">Las imágenes son PNG: las nuevas también, sin ninguna pérdida.</p>
    {/if}

    <ul class="small notes">
      {#if plan.crossing}<li>{plan.crossing} viñeta{plan.crossing === 1 ? '' : 's'} o texto{plan.crossing === 1 ? '' : 's'} sigue{plan.crossing === 1 ? '' : 'n'} cruzando un corte: continuará{plan.crossing === 1 ? '' : 'n'} en el tramo siguiente (desbordamiento).</li>{/if}
      {#if plan.unlinked.length}<li>{plan.unlinked.length} texto{plan.unlinked.length === 1 ? '' : 's'} deja{plan.unlinked.length === 1 ? '' : 'n'} de estar unido{plan.unlinked.length === 1 ? '' : 's'} a su viñeta, porque ahora empieza{plan.unlinked.length === 1 ? '' : 'n'} en otro tramo.</li>{/if}
      {#if depthLost}<li>Los mapas de profundidad de los tramos que cambian se quitan: habrá que calcularlos de nuevo.</li>{/if}
      {#if cbz}<li>Como cambian las imágenes, habrá que guardar el cómic completo: los datos sueltos junto al CBZ original ya no sirven.</li>{/if}
      <li>Las viñetas, los textos y las traducciones se mantienen. Se puede deshacer (Ctrl+Z).</li>
    </ul>

    <footer>
      <button class="btn ghost" onclick={onclose}>Cancelar</button>
      <button class="btn primary" onclick={() => onapply(format)}>Cortar</button>
    </footer>
  </div>
</div>

<style>
  .bg { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: rgb(0 0 0 / 0.38); padding: 16px; }
  .dialog { width: min(540px, 100%); max-height: 90vh; overflow: auto; padding: 22px 24px; display: grid; gap: 14px; }
  h2, p { margin: 0; }
  .options { display: grid; gap: 8px; }
  .option { display: flex; gap: 12px; align-items: flex-start; padding: 14px; border: 1.5px solid var(--line); border-radius: var(--r); background: var(--surface); color: inherit; font: inherit; text-align: left; cursor: pointer; transition: border-color var(--t), background var(--t); }
  .option:hover { border-color: var(--ink-2); }
  .option[aria-checked="true"] { border-color: var(--accent); background: var(--accent-soft); }
  .dot { width: 18px; height: 18px; flex: none; margin-top: 2px; border-radius: 50%; border: 2px solid var(--line); background: var(--surface); }
  .option[aria-checked="true"] .dot { border: 5px solid var(--accent); }
  .text { display: grid; gap: 4px; }
  .notes { margin: 0; padding-left: 18px; display: grid; gap: 4px; color: var(--ink-2); }
  footer { display: flex; justify-content: flex-end; gap: 8px; }
</style>
