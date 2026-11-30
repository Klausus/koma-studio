<script lang="ts">
  import type { Manifest } from 'koma-js';
  import type { Opened } from '../lib/open.ts';
  import { categoryLabel, genreLabel, langName } from '../lib/labels.ts';
  import PageImage from './ui/PageImage.svelte';

  let { opened, manifest, onwizard, onclose }: { opened: Opened; manifest: Manifest; onwizard: () => void; onclose: () => void } = $props();
  let current = $state(0);
  const pages = $derived(manifest.pages);
  const fileOf = (i: number) => opened.files.find((f) => f.name === pages[i]?.image);
  const md = $derived(manifest.metadata ?? {});
  const first = (t?: Record<string, string>) => (t ? Object.values(t)[0] : undefined);
  const chapterAt = (i: number) => manifest.contents?.find((c) => c.start === pages[i]?.id);
  const rtl = $derived(md.readingDirection === 'rtl');

  function onkeydown(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest('input, textarea, select')) return;
    const fwd = rtl ? 'ArrowLeft' : 'ArrowRight', back = rtl ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === fwd || e.key === 'PageDown') { current = Math.min(pages.length - 1, current + 1); e.preventDefault(); }
    if (e.key === back || e.key === 'PageUp') { current = Math.max(0, current - 1); e.preventDefault(); }
  }
</script>

<svelte:window {onkeydown} />

<div class="editor">
  <header class="bar">
    <button class="btn ghost small" onclick={onclose}>← Inicio</button>
    <div class="title">
      <strong>{first(md.series?.title) ?? opened.name}</strong>
      {#if md.unit?.number}<span class="muted">· {md.unit.type === 'volume' ? 'Tomo' : md.unit.type === 'chapter' ? 'Capítulo' : 'Nº'} {md.unit.number}</span>{/if}
    </div>
    <div class="spacer"></div>
    <button class="btn small" onclick={onwizard}>Revisar datos</button>
  </header>

  <nav class="thumbs" aria-label="Páginas">
    {#each pages as p, i (p.id)}
      {#if chapterAt(i)}<div class="chapter small">{first(chapterAt(i)!.title) ?? `${chapterAt(i)!.type} ${chapterAt(i)!.number ?? ''}`}</div>{/if}
      <button class="thumb" class:on={i === current} class:spread={p.spread} onclick={() => (current = i)} aria-label="Página {i + 1}" aria-current={i === current ? 'page' : undefined}>
        <PageImage file={fileOf(i)} alt="" fit={md.layout === 'scrolled' ? 'cover' : 'contain'} />
        <span class="n">{i + 1}</span>
      </button>
    {/each}
  </nav>

  <main class="stage" aria-label="Página {current + 1}">
    <div class="page"><PageImage file={fileOf(current)} alt="Página {current + 1}" /></div>
    <p class="small muted hint">Página {current + 1} de {pages.length} · usa las flechas del teclado ({rtl ? '← avanza' : '→ avanza'})</p>
  </main>

  <aside class="panel">
    <h3>Ficha</h3>
    <dl>
      <dt>Lectura</dt><dd>{rtl ? 'Derecha a izquierda' : 'Izquierda a derecha'} · {md.layout === 'scrolled' ? 'tira vertical' : 'por páginas'}</dd>
      {#if md.categories?.length}<dt>Tipo</dt><dd>{md.categories.map(categoryLabel).join(', ')}</dd>{/if}
      {#if manifest.translations?.length}<dt>Idioma</dt><dd>{manifest.translations.map((t) => langName(t.lang)).join(', ')}</dd>{/if}
      {#if md.genres?.length}<dt>Géneros</dt><dd>{md.genres.map(genreLabel).join(', ')}</dd>{/if}
      <dt>Capítulos</dt><dd>{manifest.contents?.length ?? 0}</dd>
    </dl>
    <div class="soon card">
      <strong>Próximamente aquí</strong>
      <p class="small muted">Viñetas, bocadillos, traducciones y guardar. Es el siguiente paso del editor.</p>
    </div>
  </aside>
</div>

<style>
  .editor { display: grid; grid-template-columns: 132px 1fr 300px; grid-template-rows: auto 1fr; height: 100vh; }
  .bar { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; padding: 10px 16px; border-bottom: 1px solid var(--line); background: var(--surface); }
  .title { display: flex; gap: 6px; align-items: baseline; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .spacer { flex: 1; }
  .thumbs { overflow-y: auto; min-height: 0; padding: 12px; display: flex; flex-direction: column; gap: 10px; border-right: 1px solid var(--line); background: var(--surface); }
  .chapter { margin-top: 6px; font-weight: 700; color: var(--accent); }
  .thumb { position: relative; display: block; flex: none; width: 100%; padding: 0; border: 2px solid transparent; border-radius: 6px; overflow: hidden; aspect-ratio: 2 / 3; background: var(--surface-2); cursor: pointer; }
  .thumb.spread { aspect-ratio: 4 / 3; }
  .thumb.on { border-color: var(--accent); }
  .thumb .n { position: absolute; right: 4px; bottom: 4px; padding: 0 6px; border-radius: 999px; background: rgb(0 0 0 / 0.6); color: #fff; font-size: 11px; font-weight: 700; }
  .stage { display: grid; grid-template-rows: 1fr auto; place-items: center; padding: 20px; min-height: 0; background: var(--surface-2); }
  .page { width: 100%; height: 100%; min-height: 0; }
  .hint { margin-top: 8px; }
  .panel { padding: 16px; border-left: 1px solid var(--line); background: var(--surface); overflow-y: auto; display: grid; gap: 14px; align-content: start; }
  dl { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; font-size: 14px; }
  dt { color: var(--ink-2); font-weight: 600; }
  dd { margin: 0; }
  .soon { padding: 14px; box-shadow: none; border-style: dashed; display: grid; gap: 4px; }
  @media (max-width: 900px) { .editor { grid-template-columns: 96px 1fr; } .panel { display: none; } }
</style>
