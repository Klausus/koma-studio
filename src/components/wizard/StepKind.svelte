<script lang="ts">
  import { defaultDirection, followKind, FORMATS, type Draft, type Tradition } from '../../lib/draft.ts';
  import type { Opened } from '../../lib/open.ts';
  import SourceBadge from '../ui/SourceBadge.svelte';
  import PageImage from '../ui/PageImage.svelte';

  let { opened, d = $bindable() }: { opened: Opened; d: Draft } = $props();

  const TRADITIONS: { id: Tradition; label: string; hint: string; flag: string }[] = [
    { id: 'manga', label: 'Manga', hint: 'Japón', flag: '漫' },
    { id: 'manhwa', label: 'Manhwa', hint: 'Corea', flag: '만' },
    { id: 'manhua', label: 'Manhua', hint: 'China', flag: '漫' },
    { id: 'american', label: 'Cómic americano', hint: 'Superhéroes, independiente…', flag: 'US' },
    { id: 'european', label: 'Cómic europeo', hint: 'BD, fumetti, tebeo…', flag: 'EU' },
    { id: 'comic', label: 'Otro cómic', hint: 'De cualquier otro sitio', flag: '◎' },
  ];
  const FORMAT_LABEL: Record<string, string> = {
    webtoon: 'Tira vertical (webtoon)', 'graphic-novel': 'Novela gráfica', '4koma': '4koma (yonkoma)', strip: 'Tira de prensa', webcomic: 'Webcómic', doujinshi: 'Doujinshi',
  };

  function pickTradition(t: Tradition) {
    d.tradition = { value: t, edited: true };
    // El sentido de lectura sigue al tipo de obra, salvo que venga del archivo o lo hayas elegido tú.
    if (!d.readingDirection.edited && !d.readingDirection.source || d.readingDirection.source === 'kind') {
      d.readingDirection = { value: defaultDirection(t), source: 'kind' };
    }
    followKind(d);
  }
  /** Sin formato especial: lo normal, publicado por tomos, números o capítulos (eso lo dice la unidad, en «La obra»). */
  function plainFormat() {
    if (d.formats.value.includes('webtoon') && !d.layout.edited) d.layout = { value: 'paged', source: d.layout.source };
    d.formats = { value: [], edited: true };
    followKind(d);
  }
  function toggleFormat(f: string) {
    const on = d.formats.value.includes(f);
    d.formats = { value: on ? d.formats.value.filter((x) => x !== f) : [...d.formats.value, f], edited: true };
    if (f === 'webtoon' && !d.layout.edited) d.layout = { value: on ? 'paged' : 'scrolled', source: d.layout.source };
    followKind(d);
  }

  // Dos páginas de muestra (las primeras que no son la portada) para ver el sentido de lectura.
  const sample = $derived(opened.manifest.pages.slice(1, 3).map((p) => opened.files.find((f) => f.name === p.image)));
</script>

<h2 tabindex="-1">¿Qué tipo de obra es?</h2>
<p class="lead muted">Nos ayuda a ordenarla y a saber cómo se leen las páginas.</p>

<div class="field">
  <span class="label">Origen <SourceBadge source={d.tradition.source} edited={d.tradition.edited} /></span>
  <div class="cards" role="radiogroup" aria-label="Origen de la obra">
    {#each TRADITIONS as t (t.id)}
      <button class="choice" role="radio" aria-checked={d.tradition.value === t.id} onclick={() => pickTradition(t.id)}>
        <span class="glyph" aria-hidden="true">{t.flag}</span>
        <span class="t">{t.label}</span>
        <span class="h small muted">{t.hint}</span>
      </button>
    {/each}
  </div>
</div>

<div class="field">
  <span class="label">Formato <span class="hint">(si es una forma especial; puedes marcar varias)</span> <SourceBadge source={d.formats.source} edited={d.formats.edited} /></span>
  <div class="chips">
    <button class="chip" aria-pressed={!d.formats.value.length} onclick={plainFormat} title="Lo habitual: una serie o una obra publicada por tomos, números o capítulos (Akira, Spider-Man, Astérix…). El tomo o el número se indica en «La obra».">Normal (tomos, números o capítulos)</button>
    {#each FORMATS as f}
      <button class="chip" aria-pressed={d.formats.value.includes(f)} onclick={() => toggleFormat(f)}>{FORMAT_LABEL[f]}</button>
    {/each}
  </div>
</div>

<div class="row">
  <div class="field">
    <span class="label">¿Cómo se pasan las páginas? <SourceBadge source={d.readingDirection.source} edited={d.readingDirection.edited} /></span>
    <div class="segmented" role="radiogroup" aria-label="Sentido de lectura">
      <button role="radio" aria-checked={d.readingDirection.value === 'rtl'} onclick={() => (d.readingDirection = { value: 'rtl', edited: true })}>
        <svg viewBox="0 0 64 40" aria-hidden="true"><rect x="2" y="4" width="28" height="32" rx="2"/><rect x="34" y="4" width="28" height="32" rx="2"/><text x="16" y="25">2</text><text x="48" y="25">1</text><path d="M44 38 H20 m4 -3 -4 3 4 3"/></svg>
        <span>De derecha a izquierda</span><span class="small muted">Como el manga japonés</span>
      </button>
      <button role="radio" aria-checked={d.readingDirection.value === 'ltr'} onclick={() => (d.readingDirection = { value: 'ltr', edited: true })}>
        <svg viewBox="0 0 64 40" aria-hidden="true"><rect x="2" y="4" width="28" height="32" rx="2"/><rect x="34" y="4" width="28" height="32" rx="2"/><text x="16" y="25">1</text><text x="48" y="25">2</text><path d="M20 38 H44 m-4 -3 4 3 -4 3"/></svg>
        <span>De izquierda a derecha</span><span class="small muted">Como el cómic occidental</span>
      </button>
    </div>
  </div>

  {#if sample.length === 2 && d.layout.value === 'paged'}
    <figure class="preview" aria-label="Vista previa de una doble página">
      <div class="spread" class:rtl={d.readingDirection.value === 'rtl'}>
        <div class="pg"><PageImage file={sample[0]} alt="Página 2" /><span>2</span></div>
        <div class="pg"><PageImage file={sample[1]} alt="Página 3" /><span>3</span></div>
      </div>
      <figcaption class="small muted">Así se verá una doble página. Si los bocadillos se leen en orden, está bien.</figcaption>
    </figure>
  {/if}
</div>

<div class="field">
  <span class="label">¿Cómo se lee? <SourceBadge source={d.layout.source} edited={d.layout.edited} /></span>
  <div class="segmented two" role="radiogroup" aria-label="Disposición">
    <button role="radio" aria-checked={d.layout.value === 'paged'} onclick={() => (d.layout = { value: 'paged', edited: true })}>
      <span>Por páginas</span><span class="small muted">Tomos, números, capítulos</span>
    </button>
    <button role="radio" aria-checked={d.layout.value === 'scrolled'} onclick={() => (d.layout = { value: 'scrolled', edited: true })}>
      <span>Tira vertical continua</span><span class="small muted">Webtoon: se desplaza hacia abajo</span>
    </button>
  </div>
</div>

<style>
  .lead { margin: 10px 0 24px; font-size: 16px; }
  .field { margin-bottom: 28px; }
  /* Tres y tres: arriba los asiáticos (manga, manhwa, manhua) y abajo los occidentales y otros. */
  .cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .choice { display: grid; justify-items: start; gap: 2px; padding: 14px; text-align: left; font: inherit; color: var(--ink); background: var(--surface); border: 2px solid var(--line); border-radius: var(--r); cursor: pointer; transition: all var(--t) var(--ease); }
  .choice:hover { border-color: var(--ink-3); }
  .choice[aria-checked="true"] { border-color: var(--accent); background: var(--accent-soft); }
  .glyph { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 10px; background: var(--surface-2); font-weight: 800; font-family: var(--font-cjk); margin-bottom: 6px; }
  .choice[aria-checked="true"] .glyph { background: var(--accent); color: var(--accent-ink); }
  .t { font-weight: 650; }
  .row { display: flex; gap: 24px; flex-wrap: wrap; align-items: flex-start; }
  .row > .field { flex: 1 1 320px; }
  .segmented { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .segmented button { display: grid; justify-items: start; gap: 2px; padding: 12px 14px; font: inherit; color: var(--ink); text-align: left; background: var(--surface); border: 2px solid var(--line); border-radius: var(--r); cursor: pointer; transition: all var(--t) var(--ease); }
  .segmented button > span:first-of-type { font-weight: 600; }
  .segmented button[aria-checked="true"] { border-color: var(--accent); background: var(--accent-soft); }
  .segmented svg { width: 64px; height: 40px; margin-bottom: 6px; fill: none; stroke: currentColor; stroke-width: 2; }
  .segmented svg text { stroke: none; fill: currentColor; font-size: 13px; font-weight: 700; text-anchor: middle; }
  .preview { margin: 0; flex: 0 1 260px; display: grid; gap: 8px; }
  .spread { display: flex; gap: 2px; padding: 8px; background: var(--surface-2); border-radius: var(--r); }
  .spread.rtl { flex-direction: row-reverse; }
  .pg { position: relative; flex: 1; aspect-ratio: 2 / 3; overflow: hidden; border-radius: 4px; background: var(--surface); }
  .pg span { position: absolute; bottom: 4px; left: 50%; transform: translateX(-50%); padding: 0 8px; border-radius: 999px; background: var(--ink); color: var(--bg); font-size: 12px; font-weight: 700; }
</style>
