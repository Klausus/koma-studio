<script lang="ts">
  import { canonicalLang } from 'koma-js';
  import type { Draft } from '../../lib/draft.ts';
  import { COMMON_LANGS, langName } from '../../lib/labels.ts';
  import SourceBadge from '../ui/SourceBadge.svelte';

  let { d = $bindable() }: { d: Draft } = $props();
  let custom = $state(d.lang.value && !COMMON_LANGS.includes(d.lang.value) ? d.lang.value : '');
  const customName = $derived(custom.trim() ? langName(canonicalLang(custom.trim())) : '');

  function pick(tag: string) {
    d.lang = { value: tag, edited: true };
    custom = '';
  }
  function typed() {
    const t = custom.trim();
    if (t) d.lang = { value: canonicalLang(t), edited: true };
  }
</script>

<h2 tabindex="-1">¿En qué idioma está el texto de las imágenes?</h2>
<p class="lead muted">El de los bocadillos tal y como están dibujados. Sirve para ofrecer traducciones y buscar palabras en el diccionario.</p>

<div class="field">
  <span class="label">Idioma <SourceBadge source={d.lang.source} edited={d.lang.edited} /></span>
  <div class="chips" role="radiogroup" aria-label="Idioma del texto">
    {#each COMMON_LANGS as tag}
      <button class="chip" role="radio" aria-checked={d.lang.value === tag} lang={tag} onclick={() => pick(tag)}>{langName(tag)}</button>
    {/each}
    <button class="chip" role="radio" aria-checked={!d.lang.value} onclick={() => pick('')}>No tiene texto / no lo sé</button>
  </div>
</div>

<label class="field other">
  <span class="label">Otro idioma</span>
  <input class="input" bind:value={custom} oninput={typed} placeholder="Código de idioma, por ejemplo: id, vi, ru, es-MX" autocomplete="off" />
  {#if customName}<span class="hint">{customName}</span>{/if}
</label>

<style>
  .lead { margin: 10px 0 24px; font-size: 16px; max-width: 62ch; }
  .field { margin-bottom: 24px; }
  .other { max-width: 420px; }
</style>
