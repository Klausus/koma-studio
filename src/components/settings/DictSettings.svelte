<script lang="ts">
  // Revisión del OCR con diccionario (español, opcional): activarla y los diccionarios disponibles.
  import OcrPacks from './OcrPacks.svelte';
  import { DICT_COUNTRIES, DICT_FREQ } from '../../lib/ocr/dictionaries.ts';
  import { dictSettings, setDictEnabled } from '../../lib/ocr/lexicon.svelte.ts';
  import { ocr } from '../../lib/ocr/install.svelte.ts';

  const installed = $derived(DICT_COUNTRIES.filter((d) => ocr.installed[d.id]).length);
</script>

<label class="check small">
  <input type="checkbox" checked={dictSettings.enabled} onchange={(e) => setDictEnabled(e.currentTarget.checked)} />
  <span><b>Revisar las palabras con un diccionario</b> (español): corrige las que tienen una corrección clara (un acento, una letra de más o confundida, «¡» o «¿» leídos como letra) y marca para revisar las que no están en el diccionario.</span>
</label>
{#if dictSettings.enabled}
  <OcrPacks items={[DICT_FREQ]} soon={false} />
  <details>
    <summary class="small">Diccionarios por país ({installed} instalado{installed === 1 ? '' : 's'}). Se usa el del país de la transcripción (es-MX → México; «es» → España).</summary>
    <OcrPacks items={DICT_COUNTRIES} soon={false} />
  </details>
  <p class="small muted">Si falta alguno, se ofrece instalarlo al leer. Diccionarios Hunspell de LibreOffice (RLA-ES, MPL 1.1, LGPL 3 o GPL 3) y lista de frecuencias de FrequencyWords (CC BY-SA 4.0).</p>
{/if}

<style>
  .check { display: flex; gap: 8px; align-items: flex-start; cursor: pointer; }
  .check input { margin-top: 3px; }
  details { display: grid; gap: 6px; }
  summary { cursor: pointer; margin-bottom: 6px; }
  p { margin: 0; }
</style>
