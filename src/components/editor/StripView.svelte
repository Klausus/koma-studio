<script lang="ts">
  // Tira completa (webtoon): todos los tramos seguidos, con las viñetas y los textos encima, y los
  // cortes entre tramos como líneas que se pueden mover, añadir y quitar. Los cortes son un borrador
  // hasta que se aplican. Un corte en rojo parte una viñeta o un texto; los de inicio de capítulo no
  // se mueven.
  import { untrack } from 'svelte';
  import { autoCuts, cutCrosses, extent, fitCuts, snapCut, stripCuts, stripGaps, stripLayout, stripSpans, type InputFile, type Manifest, type StripCut } from 'koma-js';
  import type { EditorState } from '../../lib/editor.svelte.ts';
  import PageImage from '../ui/PageImage.svelte';

  let { ed, fileOf, busy, ondetect, onapply, onopen }: {
    ed: EditorState; fileOf: (i: number) => InputFile | undefined; busy: boolean;
    ondetect: () => void; onapply: (cuts: StripCut[]) => void; onopen: (page: number, panel?: string) => void;
  } = $props();

  // Un documento sin estado reactivo, recalculado con cada cambio (viñetas detectadas, tira cortada).
  const doc = $derived.by(() => { void ed.version; return $state.snapshot(ed.doc) as Manifest; });
  const L = $derived(stripLayout(doc.pages));
  const W = $derived(doc.pages[0]?.width ?? 1);
  const gaps = $derived(stripGaps(doc));
  const spans = $derived(stripSpans(doc));
  const shapes = $derived(doc.pages.flatMap((p, k) => [
    ...(p.panels ?? []).map((v) => ({ id: v.id, page: k, shape: v.shape, text: false })),
    ...(p.texts ?? []).map((t) => ({ id: t.id, page: k, shape: t.shape, text: true })),
  ]));
  const hasPanels = $derived(doc.pages.some((p) => p.panels?.length));
  const chapterAt = (y: number) => {
    const k = L.starts.findIndex((s) => Math.abs(s - y) < 0.5);
    const c = doc.contents?.find((x) => x.start === doc.pages[k]?.id);
    return c ? (c.title ? Object.values(c.title)[0] : undefined) ?? `${c.type === 'episode' ? 'Episodio' : 'Capítulo'} ${c.number ?? ''}`.trim() : undefined;
  };

  // --- Borrador de cortes ------------------------------------------------------------------------
  let cuts = $state<StripCut[]>([]);
  const reset = () => { cuts = stripCuts(untrack(() => doc)); };
  $effect(() => { void ed.structureTick; untrack(reset); });
  const current = $derived(stripCuts(doc).map((c) => c.y).join());
  const changed = $derived(cuts.map((c) => Math.round(c.y)).join() !== current);
  const bad = $derived(cuts.filter((c) => cutCrosses(spans, c.y)).length);
  const bounds = $derived([0, ...cuts.map((c) => c.y), L.total]);
  let maxHeight = $state(0);
  $effect(() => { if (!maxHeight && W > 1) maxHeight = Math.round(Math.min(8000, W * 4) / 100) * 100; });

  const sorted = (list: StripCut[]) => [...list].sort((a, b) => a.y - b.y);
  function fit() { cuts = fitCuts(doc, cuts); }
  function recut() { cuts = autoCuts(doc, { maxHeight }); }
  function remove(i: number) { cuts = cuts.filter((_, k) => k !== i); }

  // --- Vista: escala y zona visible --------------------------------------------------------------
  let box = $state<HTMLDivElement>();
  let paper = $state<HTMLDivElement>();
  let vw = $state(0), vh = $state(0), scrollTop = $state(0);
  const shown = $derived(Math.max(200, Math.min(vw - 300, 640)));
  const scale = $derived(shown / W);
  const PAD = 24;
  // Lo que se pinta: lo visible y un margen (la tira puede tener cientos de miles de píxeles).
  const lo = $derived((scrollTop - PAD - 1500) / scale), hi = $derived((scrollTop + vh + 1500) / scale);
  const visible = (top: number, bottom: number) => bottom >= lo && top <= hi;

  // La tira se abre por la página actual, y la sigue al elegir otra en las miniaturas.
  const ready = $derived(vw > 0);
  $effect(() => {
    const i = ed.current;
    if (!box || !ready) return;
    untrack(() => { box!.scrollTop = Math.max(0, (L.starts[i] ?? 0) * scale - 40); });
  });

  // --- Puntero: añadir y mover cortes ---------------------------------------------------------------
  /** Imán: a menos de 40 px de pantalla de un hueco, el corte va al hueco (con Alt, no). */
  const snap = (y: number, alt: boolean, lo = -Infinity, hi = Infinity) => (alt ? Math.round(y) : snapCut(y, gaps, 40 / scale, lo, hi));
  const yAt = (e: PointerEvent | MouseEvent) => (e.clientY - paper!.getBoundingClientRect().top) / scale;
  let ghost = $state<number>();
  let drag = $state<{ i: number; lo: number; hi: number }>();
  const MIN = 50;

  function move(e: PointerEvent) {
    const y = yAt(e);
    if (drag) {
      const v = Math.min(drag.hi - MIN, Math.max(drag.lo + MIN, snap(y, e.altKey, drag.lo + MIN, drag.hi - MIN)));
      cuts[drag.i] = { y: v };
      return;
    }
    const near = cuts.some((c) => Math.abs(c.y - y) * scale < 8);
    ghost = near || (e.target as Element).closest('.handle') ? undefined : snap(y, e.altKey);
  }
  function click(e: MouseEvent) {
    if (drag || (e.target as Element).closest('.handle')) return;
    const y = snap(yAt(e), e.altKey);
    if (y < MIN || y > L.total - MIN || cuts.some((c) => Math.abs(c.y - y) < MIN)) return;
    cuts = sorted([...cuts, { y }]);
  }
  function grab(e: PointerEvent, i: number) {
    if (cuts[i].locked) return;
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag = { i, lo: cuts[i - 1]?.y ?? 0, hi: cuts[i + 1]?.y ?? L.total };
    ghost = undefined;
  }
  function drop() { drag = undefined; }
  function dbl(e: MouseEvent) {
    const y = yAt(e), x = (e.clientX - paper!.getBoundingClientRect().left) / shown;
    const hit = shapes.filter((s) => !s.text).find((s) => {
      const ex = extent(s.shape), top = L.starts[s.page] + ex.y0 * L.heights[s.page], bottom = L.starts[s.page] + ex.y1 * L.heights[s.page];
      return y >= top && y <= bottom && x >= ex.x0 && x <= ex.x1;
    });
    const page = hit?.page ?? Math.max(0, L.starts.findLastIndex((s) => s <= y));
    onopen(page, hit?.id);
  }

  const fmt = (n: number) => Math.round(n).toLocaleString('es');
  /** Rectángulo de una forma en la vista (píxeles de pantalla). */
  function rectOf(s: { page: number; shape: (typeof shapes)[number]['shape'] }) {
    const ex = extent(s.shape);
    const top = (L.starts[s.page] + ex.y0 * L.heights[s.page]) * scale, bottom = (L.starts[s.page] + ex.y1 * L.heights[s.page]) * scale;
    return { x: ex.x0 * shown, y: top, w: (ex.x1 - ex.x0) * shown, h: bottom - top, top: top / scale, bottom: bottom / scale };
  }
</script>

<div class="wrap">
  <div class="bar card" role="toolbar" aria-label="Cortes de la tira">
    <div class="info">
      <strong>{bounds.length - 1} tramo{bounds.length === 2 ? '' : 's'}</strong>
      {#if changed}<span class="muted small">(ahora {doc.pages.length})</span>{/if}
      {#if bad}<span class="tag bad">{bad} corte{bad === 1 ? '' : 's'} parte{bad === 1 ? '' : 'n'} una viñeta o un texto</span>
      {:else if hasPanels}<span class="tag ok">Ningún corte parte una viñeta</span>{/if}
    </div>
    <div class="actions">
      {#if hasPanels}
        <button class="btn small" disabled={busy || !bad} onclick={fit} title="Mueve cada corte que parte una viñeta al hueco más cercano">✨ Llevar los cortes a los huecos</button>
        <span class="sep" aria-hidden="true"></span>
        <label class="small">Alto máximo <input type="number" min="400" max="16000" step="100" bind:value={maxHeight} /> px</label>
        <button class="btn small" disabled={busy || !maxHeight} onclick={recut} title="Corta toda la tira de nuevo por los huecos, en tramos de ese alto como mucho">Cortar de nuevo</button>
      {:else}
        <span class="small muted">Para cortar entre viñetas, primero hay que encontrarlas.</span>
        <button class="btn small primary" disabled={busy} onclick={ondetect}>✨ Detectar en la tira</button>
      {/if}
      <span class="sep" aria-hidden="true"></span>
      <button class="btn small ghost" disabled={!changed || busy} onclick={reset}>Descartar</button>
      <button class="btn small primary" disabled={!changed || busy} onclick={() => onapply($state.snapshot(cuts))}>Aplicar…</button>
    </div>
  </div>

  <div class="strip" bind:this={box} bind:clientWidth={vw} bind:clientHeight={vh} onscroll={() => (scrollTop = box!.scrollTop)}>
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="paper" bind:this={paper} style:width="{shown}px" style:height="{L.total * scale}px" style:margin-top="{PAD}px"
      onpointermove={move} onpointerleave={() => (ghost = undefined)} onpointerup={drop} onclick={click} ondblclick={dbl}>
      {#each doc.pages as _, i (i)}
        {#if visible(L.starts[i], L.starts[i] + L.heights[i])}
          <div class="slice" style:top="{L.starts[i] * scale}px" style:height="{L.heights[i] * scale}px">
            <PageImage file={fileOf(i)} alt="Tramo {i + 1}" fit="cover" />
          </div>
        {/if}
      {/each}
      <svg class="shapes" width={shown} height={L.total * scale} aria-hidden="true">
        {#each shapes as s (s.id)}
          {@const r = rectOf(s)}
          {#if visible(r.top, r.bottom)}
            <rect class:text={s.text} x={r.x} y={r.y} width={r.w} height={r.h} rx={s.text ? 6 : 2} />
          {/if}
        {/each}
      </svg>
      <!-- Cortes de ahora (finos) y los del borrador (los que se mueven). -->
      {#each L.starts.slice(1) as y}
        {#if visible(y, y)}<div class="old" style:top="{y * scale}px"></div>{/if}
      {/each}
      {#each bounds.slice(0, -1) as top, j}
        {#if visible(top, top + 200)}
          <span class="size" style:top="{top * scale}px">{j + 1} · {fmt(bounds[j + 1] - top)} px</span>
        {/if}
      {/each}
      {#if ghost !== undefined && !drag}
        <div class="cut ghost" style:top="{ghost * scale}px"><span class="handle-label">Clic para cortar aquí</span></div>
      {/if}
      {#each cuts as c, i (i)}
        {#if visible(c.y, c.y)}
          {@const crosses = cutCrosses(spans, c.y)}
          <div class="cut" class:bad={crosses} class:locked={c.locked} style:top="{c.y * scale}px">
            <div class="handle" role="slider" tabindex="-1" aria-label="Corte {i + 1}" aria-valuenow={Math.round(c.y)}
              onpointerdown={(e) => grab(e, i)}>
              {#if c.locked}
                <span class="handle-label">🔒 {chapterAt(c.y) ?? 'Inicio de capítulo'}</span>
              {:else}
                <span class="grip" aria-hidden="true">⇕</span>
                <span class="handle-label">{crosses ? 'Parte una viñeta' : 'Corte'}</span>
                <button class="x" title="Quitar el corte (une los dos tramos)" aria-label="Quitar el corte" onpointerdown={(e) => e.stopPropagation()} onclick={(e) => { e.stopPropagation(); remove(i); }}>×</button>
              {/if}
            </div>
          </div>
        {/if}
      {/each}
    </div>
    <p class="hint small muted">Clic para añadir un corte · arrastra un corte para moverlo (Alt: sin imán) · doble clic en una viñeta para editarla</p>
  </div>
</div>

<style>
  .wrap { position: relative; height: 100%; min-height: 0; display: grid; grid-template-rows: auto 1fr; }
  .bar { margin: 12px auto 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 8px 10px 8px 14px; border-radius: 14px; max-width: calc(100% - 24px); }
  .info, .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .actions label { display: inline-flex; align-items: center; gap: 6px; }
  .actions input { width: 76px; padding: 4px 6px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); color: var(--ink); font: inherit; }
  .sep { width: 1px; height: 22px; background: var(--line); }
  .tag { padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 700; }
  .tag.bad { color: var(--accent); background: var(--accent-soft); }
  .tag.ok { color: var(--ok); background: var(--ok-soft); }
  .strip { overflow-y: auto; min-height: 0; padding: 0 0 48px; }
  .paper { position: relative; margin: 0 auto; background: #fff; box-shadow: var(--shadow, 0 2px 8px rgb(0 0 0 / 0.15)); cursor: crosshair; user-select: none; }
  .slice { position: absolute; left: 0; right: 0; overflow: hidden; }
  .shapes { position: absolute; inset: 0; pointer-events: none; overflow: visible; }
  .shapes rect { fill: color-mix(in srgb, var(--accent) 7%, transparent); stroke: var(--accent); stroke-width: 1.5; }
  .shapes rect.text { fill: color-mix(in srgb, var(--info) 10%, transparent); stroke: var(--info); stroke-dasharray: 4 3; }
  .old { position: absolute; left: -10px; right: -10px; height: 0; border-top: 1px dashed color-mix(in srgb, var(--ink) 35%, transparent); pointer-events: none; }
  .size { position: absolute; right: calc(100% + 10px); transform: translateY(4px); white-space: nowrap; font-size: 11px; font-weight: 700; color: var(--ink-2); pointer-events: none; }
  .cut { position: absolute; left: -6px; right: -6px; height: 0; border-top: 3px solid var(--ok); pointer-events: none; }
  .cut.bad { border-color: var(--accent); }
  .cut.locked { border-top-style: double; border-color: var(--ink-2); }
  .cut.ghost { border-top: 2px dashed color-mix(in srgb, var(--ok) 70%, transparent); }
  .handle { position: absolute; left: calc(100% + 2px); top: -15px; display: flex; align-items: center; gap: 4px; height: 28px; padding: 0 4px 0 8px; border-radius: 8px; background: var(--ok); color: #fff; font-size: 12px; font-weight: 700; white-space: nowrap; pointer-events: auto; cursor: ns-resize; touch-action: none; }
  .cut.bad .handle { background: var(--accent); }
  .cut.locked .handle { background: var(--ink-2); cursor: default; padding-right: 8px; }
  .cut.ghost .handle-label { position: absolute; left: calc(100% + 8px); top: -12px; padding: 2px 8px; border-radius: 6px; background: var(--ink); color: var(--bg); font-size: 12px; font-weight: 700; white-space: nowrap; }
  .grip { font-size: 14px; }
  .x { width: 22px; height: 22px; border: 0; border-radius: 6px; background: rgb(255 255 255 / 0.2); color: inherit; font: inherit; font-size: 15px; line-height: 1; cursor: pointer; }
  .x:hover { background: rgb(255 255 255 / 0.35); }
  .hint { text-align: center; margin: 14px 0 0; }
</style>
