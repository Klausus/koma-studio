<script lang="ts">
  import { onMount } from 'svelte';
  import OcrPacks from './OcrPacks.svelte';
  import DepthSettings from './DepthSettings.svelte';
  import CpuWorkers from './CpuWorkers.svelte';
  import DictSettings from './DictSettings.svelte';
  import { install, pwa } from '../../lib/pwa.svelte.ts';
  import { ocr, refreshOcr } from '../../lib/ocr/install.svelte.ts';
  import { mb } from '../../lib/ocr/format.ts';

  let { onclose }: { onclose: () => void } = $props();
  let used = $state<number>();
  async function measure() {
    try { used = (await navigator.storage?.estimate?.())?.usage; } catch { used = undefined; }
  }
  onMount(() => { refreshOcr(); measure(); });
  $effect(() => { void ocr.installed; void ocr.busy; measure(); });

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && !ocr.busy) { e.preventDefault(); e.stopPropagation(); onclose(); }
  }
</script>

<svelte:window {onkeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="bg" onclick={() => { if (!ocr.busy) onclose(); }}>
  <div class="dialog card appear" role="dialog" aria-modal="true" aria-labelledby="settings-title" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <header>
      <h2 id="settings-title">Ajustes</h2>
      <button class="btn small ghost" disabled={!!ocr.busy} onclick={onclose}>Cerrar</button>
    </header>

    <section>
      <h3>Reconocimiento de texto (OCR)</h3>
      <p class="small muted">Lee el texto de los bocadillos para transcribirlo. Funciona en tu equipo con <b>PaddleOCR</b> (PP-OCRv5): instala el motor y los idiomas que vayas a usar. Se descargan una vez desde la propia aplicación y después funcionan sin conexión.</p>
      <OcrPacks />
      <DictSettings />
      <CpuWorkers note="Al leer varias páginas, se leen tantas a la vez. Es el mismo ajuste que el de la profundidad en la CPU." />
    </section>

    <section>
      <h3>Profundidad (paralaje)</h3>
      <p class="small muted">Calcula la profundidad de cada viñeta para que, al leer, el dibujo se mueva un poco al inclinar el móvil o mover el ratón, mientras los textos quedan quietos. Usa <b>Depth Anything V2 Small</b>, en la tarjeta gráfica si la hay y si no en el procesador. Solo hace falta para calcular: para leer con el efecto no se necesita nada.</p>
      <DepthSettings />
    </section>

    <section>
      <h3>Aplicación</h3>
      <div class="row">
        <span class="small">{pwa.standalone ? 'Koma Studio está instalado como aplicación.' : pwa.installable ? 'Puedes instalar Koma Studio como aplicación: ventana propia, sin conexión y abrir los CBZ con doble clic.' : 'Para instalar Koma Studio como aplicación, usa Chrome o Edge (menú «Instalar»).'}</span>
        {#if pwa.installable}<button class="btn small primary" onclick={install}>Instalar</button>{/if}
      </div>
      {#if used !== undefined}<p class="small muted">Espacio usado en este navegador (aplicación, modelos y copias locales): {mb(used)}.</p>{/if}
    </section>
  </div>
</div>

<style>
  .bg { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; background: rgb(0 0 0 / 0.38); padding: 16px; }
  .dialog { width: min(680px, 100%); max-height: 90vh; overflow: auto; padding: 20px 22px; display: grid; gap: 20px; }
  header { display: flex; justify-content: space-between; align-items: center; }
  h2, h3, p { margin: 0; }
  section { display: grid; gap: 10px; }
  .row { display: flex; align-items: center; gap: 12px; justify-content: space-between; }
</style>
