<script lang="ts">
  import type { Draft } from '../../lib/draft.ts';
  import type { Opened } from '../../lib/open.ts';
  import { langName } from '../../lib/labels.ts';

  let { opened, d }: { opened: Opened; d: Draft } = $props();
  const m = $derived(opened.manifest);
  const found = $derived([
    { ok: true, text: `${m.pages.length} páginas${m.pages.some((p) => p.spread) ? `, ${m.pages.filter((p) => p.spread).length} de ellas dobles` : ''}` },
    { ok: !!opened.comicInfo, text: opened.comicInfo ? 'Ficha ComicInfo.xml con datos de la obra' : 'Sin ficha ComicInfo.xml: completaremos los datos contigo' },
    { ok: !!d.series.value, text: d.series.value ? `Obra: «${d.series.value}»${d.number.value ? `, nº ${d.number.value}` : ''}` : 'No sabemos aún el nombre de la obra' },
    { ok: d.chapters.value.length > 0, text: d.chapters.value.length ? `${d.chapters.value.length} capítulos en el índice` : 'Sin índice de capítulos' },
    { ok: !!d.lang.value, text: d.lang.value ? `Texto en ${langName(d.lang.value).toLowerCase()}` : 'Idioma del texto sin indicar' },
    { ok: d.layout.value === 'scrolled', text: 'Parece una tira vertical (webtoon)', hide: d.layout.value !== 'scrolled' },
    { ok: opened.isKoma, text: 'Ya es un archivo Koma: puedes revisar sus datos', hide: !opened.isKoma },
  ].filter((f) => !f.hide));
</script>

<h2 tabindex="-1">Hemos leído tu cómic</h2>
<p class="lead muted">Vamos a confirmar unos pocos datos para que se lea perfecto. Te llevará un minuto, y todo se puede cambiar después.</p>

<ul class="found">
  {#each found as f}
    <li class:ok={f.ok}><span class="icon" aria-hidden="true">{f.ok ? '✓' : '·'}</span>{f.text}</li>
  {/each}
</ul>

{#if opened.warnings.length}
  <details class="warnings">
    <summary>{opened.warnings.length} {opened.warnings.length === 1 ? 'detalle técnico' : 'detalles técnicos'} de la importación</summary>
    <ul>{#each opened.warnings as w}<li class="small">{w}</li>{/each}</ul>
  </details>
{/if}

<style>
  .lead { margin: 10px 0 24px; font-size: 16px; max-width: 60ch; }
  .found { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
  .found li { display: flex; gap: 12px; align-items: center; padding: 12px 16px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); color: var(--ink-2); }
  .found li.ok { color: var(--ink); }
  .icon { width: 24px; height: 24px; display: grid; place-items: center; border-radius: 50%; background: var(--surface-2); font-weight: 700; flex: none; }
  .ok .icon { background: var(--ok-soft); color: var(--ok); }
  .warnings { margin-top: 20px; color: var(--ink-2); }
  .warnings summary { cursor: pointer; font-size: 14px; }
  .warnings ul { margin: 8px 0 0; padding-left: 20px; display: grid; gap: 4px; }
</style>
