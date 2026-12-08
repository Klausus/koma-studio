<script lang="ts">
  // Ajustes por categorías: a la izquierda, de qué se trata (OCR, traducción automática,
  // profundidad, aplicación); a la derecha, sus opciones. En pantallas estrechas, pestañas arriba.
  import { onMount } from 'svelte';
  import OcrPacks from './OcrPacks.svelte';
  import DepthSettings from './DepthSettings.svelte';
  import TextDetSettings from './TextDetSettings.svelte';
  import CpuWorkers from './CpuWorkers.svelte';
  import DictSettings from './DictSettings.svelte';
  import MtSettings from './MtSettings.svelte';
  import { install, pwa } from '../../lib/pwa.svelte.ts';
  import { ocr, refreshOcr } from '../../lib/ocr/install.svelte.ts';
  import { mb } from '../../lib/ocr/format.ts';
  import { MODELS } from '../../lib/ocr/packs.ts';
  import { ENGINE_INFO } from '../../lib/mt/engines.ts';
  import { mtSettings } from '../../lib/mt/settings.svelte.ts';
  import { BACKEND_LABEL, chosen, detect, type DeviceInfo } from '../../lib/depth/device.svelte.ts';

  let { onclose, section }: { onclose: () => void; section?: string } = $props();

  type Cat = 'ocr' | 'mt' | 'depth' | 'app';
  const CATS: { id: Cat; icon: string; label: string }[] = [
    { id: 'ocr', icon: '🔤', label: 'Reconocimiento de texto' },
    { id: 'mt', icon: '🌐', label: 'Traducción automática' },
    { id: 'depth', icon: '🌄', label: 'Profundidad' },
    { id: 'app', icon: '💻', label: 'Aplicación' },
  ];
  // svelte-ignore state_referenced_locally
  let cat = $state<Cat>(CATS.some((c) => c.id === section) ? (section as Cat) : 'ocr');

  let device = $state<DeviceInfo>();
  // Cada categoría se abre por arriba.
  let panel = $state<HTMLElement>();
  $effect(() => { void cat; if (panel) panel.scrollTop = 0; });
  /** Lo que hay ahora en cada categoría, en una línea. */
  const summary = $derived.by((): Record<Cat, string> => {
    const langs = MODELS.filter((m) => ocr.installed[m.id]).length;
    return {
      ocr: langs ? `${langs} idioma${langs === 1 ? '' : 's'} instalado${langs === 1 ? '' : 's'}` : 'Sin instalar',
      mt: mtSettings.enabled ? ENGINE_INFO.find((e) => e.id === mtSettings.engine)?.name ?? '' : 'Sin sugerencias',
      depth: device ? BACKEND_LABEL[chosen(device)] : 'Dónde se calcula',
      app: pwa.standalone ? 'Instalada' : 'Instalar y espacio usado',
    };
  });

  let used = $state<number>();
  async function measure() {
    try { used = (await navigator.storage?.estimate?.())?.usage; } catch { used = undefined; }
  }
  onMount(() => { refreshOcr(); measure(); detect().then((d) => (device = d), () => {}); });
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

    <div class="body">
      <div class="cats" role="tablist" aria-label="Categorías" aria-orientation="vertical">
        {#each CATS as c (c.id)}
          <button role="tab" aria-selected={cat === c.id} onclick={() => (cat = c.id)}>
            <span class="icon" aria-hidden="true">{c.icon}</span>
            <span class="text"><span class="name">{c.label}</span><span class="sum">{summary[c.id]}</span></span>
          </button>
        {/each}
      </div>

      <div class="panel" role="tabpanel" bind:this={panel}>
        {#if cat === 'ocr'}
          <h3>Reconocimiento de texto (OCR)</h3>
          <p class="intro small muted">Lee el texto de los bocadillos para transcribirlo. Funciona en tu equipo con <b>PaddleOCR</b> (PP-OCRv5): instala el motor y los idiomas que vayas a usar. Se descargan una vez desde la propia aplicación y después funcionan sin conexión.</p>
          <OcrPacks />
          <h4>Detección de texto</h4>
          <TextDetSettings />
          <h4>Revisión con diccionario</h4>
          <DictSettings />
          <h4>Rendimiento</h4>
          <CpuWorkers note="Al leer varias páginas, se leen tantas a la vez. Es el mismo ajuste que el de la profundidad en la CPU." />
        {:else if cat === 'mt'}
          <h3>Traducción automática</h3>
          <p class="intro small muted">Sugerencias al traducir, con el motor que elijas: el traductor del navegador, una IA en tu equipo o un servicio en la nube.</p>
          <MtSettings />
        {:else if cat === 'depth'}
          <h3>Profundidad (paralaje)</h3>
          <p class="intro small muted">Calcula la profundidad de cada viñeta para que, al leer, el dibujo se mueva un poco al inclinar el móvil o mover el ratón, mientras los textos quedan quietos. Usa <b>Depth Anything V2 Small</b>, en la tarjeta gráfica si la hay y si no en el procesador. Solo hace falta para calcular: para leer con el efecto no se necesita nada.</p>
          <DepthSettings />
        {:else}
          <h3>Aplicación</h3>
          <div class="row">
            <span class="small">{pwa.standalone ? 'Koma Studio está instalado como aplicación.' : pwa.installable ? 'Puedes instalar Koma Studio como aplicación: ventana propia, sin conexión y abrir los CBZ con doble clic.' : 'Para instalar Koma Studio como aplicación, usa Chrome o Edge (menú «Instalar»).'}</span>
            {#if pwa.installable}<button class="btn small primary" onclick={install}>Instalar</button>{/if}
          </div>
          {#if used !== undefined}<p class="small muted">Espacio usado en este navegador (aplicación, modelos y copias locales): {mb(used)}.</p>{/if}
        {/if}
      </div>
    </div>
  </div>
</div>

<style>
  .bg { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; background: rgb(0 0 0 / 0.38); padding: 16px; }
  .dialog { width: min(1000px, 100%); height: min(780px, 92vh); display: grid; grid-template-rows: auto 1fr; padding: 0; overflow: hidden; }
  header { display: flex; justify-content: space-between; align-items: center; padding: 16px 22px; border-bottom: 1px solid var(--line); }
  h2, h3, h4, p { margin: 0; }
  .body { display: grid; grid-template-columns: 250px minmax(0, 1fr); min-height: 0; }
  .cats { display: grid; align-content: start; gap: 4px; padding: 14px 10px; border-right: 1px solid var(--line); background: var(--surface-2); overflow-y: auto; }
  .cats button { display: flex; gap: 10px; align-items: center; padding: 10px 12px; border: 0; border-radius: 10px; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
  .cats button:hover { background: color-mix(in srgb, var(--ink) 6%, transparent); }
  .cats button[aria-selected="true"] { background: var(--surface); box-shadow: 0 1px 3px rgb(0 0 0 / 0.12); }
  .icon { font-size: 20px; width: 28px; text-align: center; flex: none; }
  .text { display: grid; min-width: 0; }
  .name { font-size: 14px; font-weight: 700; }
  .sum { font-size: 12px; color: var(--ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .panel { overflow-y: auto; padding: 20px 26px 28px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; align-content: start; }
  .panel h3 { font-size: 20px; }
  .panel h4 { margin-top: 8px; font-size: 15px; }
  .intro { margin-top: -6px; }
  .row { display: flex; align-items: center; gap: 12px; justify-content: space-between; }
  @media (max-width: 720px) {
    .body { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
    .cats { display: flex; overflow-x: auto; border-right: 0; border-bottom: 1px solid var(--line); padding: 8px; }
    .cats button { flex: none; }
    .sum { display: none; }
  }
</style>
