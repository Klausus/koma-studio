<script lang="ts">
  import { untrack } from 'svelte';
  import type { InputFile, Shape } from 'koma-js';
  import type { EditorState } from '../../lib/editor.svelte.ts';
  import { area, bbox, contains, dragHandle, ellipseFrom, handles, insertVertex, isTiny, r4, rectFrom, translate, type Pt } from '../../lib/geometry.ts';
  import PageImage from '../ui/PageImage.svelte';

  let { ed, file }: { ed: EditorState; file?: InputFile } = $props();

  // --- Encaje, zoom y desplazamiento ----------------------------------------------------------
  let cw = $state(0), ch = $state(0);
  let zoom = $state(1), ox = $state(0), oy = $state(0);
  const pw = $derived(ed.page?.width || 1), ph = $derived(ed.page?.height || 1);
  // Los tramos de webtoon (muy altos) se encajan por anchura y se recorren con la rueda.
  const tall = $derived(ph / pw > 2.2);
  const fit = $derived(Math.max(0.01, tall ? Math.min((cw - 48) / pw, 720 / pw) : Math.min((cw - 48) / pw, (ch - 48) / ph)));
  const scale = $derived(fit * zoom);
  const sw = $derived(pw * scale), sh = $derived(ph * scale);
  const left = $derived((cw - sw) / 2 + ox), top = $derived((ch - sh) / 2 + oy);

  $effect(() => { void ed.current; untrack(() => { fitPage(); poly = []; }); });

  export function zoomBy(f: number, at?: { x: number; y: number }) {
    const z = Math.min(8, Math.max(0.25, zoom * f));
    const ax = at?.x ?? cw / 2, ay = at?.y ?? ch / 2;
    // Mantiene fijo el punto bajo el cursor.
    const nx = (ax - left) / sw, ny = (ay - top) / sh;
    zoom = z;
    const nsw = pw * fit * z, nsh = ph * fit * z;
    ox = ax - nx * nsw - (cw - nsw) / 2;
    oy = ay - ny * nsh - (ch - nsh) / 2;
  }
  export function fitPage() {
    zoom = 1; ox = 0;
    // Si la página no cabe en alto, se empieza por arriba.
    const h = ph * fit;
    oy = h > ch ? (h - ch) / 2 + 24 : 0;
  }
  /** ¿Hay un polígono a medio dibujar o un arrastre en curso? (Las teclas son entonces suyas.) */
  export function isDrafting() { return poly.length > 0 || drag !== undefined; }

  let viewport: HTMLDivElement;
  $effect(() => {
    const onWheel = (e: WheelEvent) => {
      const r = viewport.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0025), { x: e.clientX - r.left, y: e.clientY - r.top }); }
      else if (zoom > 1 || sh > ch) { e.preventDefault(); ox -= e.deltaX; oy -= e.deltaY; }
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', onWheel);
  });

  // --- Puntero ---------------------------------------------------------------------------------
  type Drag =
    | { kind: 'pan'; x: number; y: number; ox: number; oy: number }
    | { kind: 'create'; a: Pt; b: Pt }
    | { kind: 'move'; id: string; start: Pt; orig: Shape; moved: boolean }
    | { kind: 'handle'; id: string; handle: string; orig: Shape };
  let drag = $state<Drag>();
  let poly = $state<Pt[]>([]);
  let cursor = $state<Pt>();
  let hover = $state<string>();
  let space = $state(false);

  const toPx = (p: Pt) => [p[0] * sw, p[1] * sh];
  function norm(e: PointerEvent | MouseEvent): Pt {
    const r = viewport.getBoundingClientRect();
    return [(e.clientX - r.left - left) / sw, (e.clientY - r.top - top) / sh];
  }
  /** Viñeta bajo el puntero (la más pequeña si hay varias). */
  function panelAt(p: Pt) {
    return [...ed.panels].filter((v) => contains(v.shape, p)).sort((a, b) => area(a.shape) - area(b.shape))[0];
  }

  function down(e: PointerEvent) {
    if (e.button === 2) return;
    viewport.setPointerCapture(e.pointerId);
    const p = norm(e);
    if (e.button === 1 || space) { drag = { kind: 'pan', x: e.clientX, y: e.clientY, ox, oy }; return; }
    if (ed.tool === 'rect' || ed.tool === 'ellipse') { drag = { kind: 'create', a: p, b: p }; return; }
    if (ed.tool === 'polygon') {
      const first = poly[0];
      if (poly.length >= 3 && first && Math.hypot((p[0] - first[0]) * sw, (p[1] - first[1]) * sh) < 12) finishPolygon();
      else poly = [...poly, [r4(Math.min(1, Math.max(0, p[0]))), r4(Math.min(1, Math.max(0, p[1])))]];
      return;
    }
    // Seleccionar: tirador, viñeta o fondo.
    const h = (e.target as Element).closest('[data-handle]')?.getAttribute('data-handle');
    const sel = ed.selectedPanel;
    if (h && sel) {
      if (e.altKey && sel.shape.type === 'polygon' && sel.shape.points.length > 3) {
        const i = Number(h.slice(1));
        ed.change('quitar vértice', () => ed.setShape(sel.id, { ...sel.shape, points: (sel.shape as Extract<Shape, { type: 'polygon' }>).points.filter((_, k) => k !== i) } as Shape));
        return;
      }
      ed.begin('ajustar viñeta');
      drag = { kind: 'handle', id: sel.id, handle: h, orig: structuredClone($state.snapshot(sel.shape)) as Shape };
      return;
    }
    const hit = panelAt(p);
    if (hit) {
      ed.selected = hit.id;
      ed.begin('mover viñeta');
      drag = { kind: 'move', id: hit.id, start: p, orig: structuredClone($state.snapshot(hit.shape)) as Shape, moved: false };
      return;
    }
    ed.selected = undefined;
    drag = { kind: 'pan', x: e.clientX, y: e.clientY, ox, oy };
  }

  function move(e: PointerEvent) {
    const p = norm(e);
    cursor = p;
    if (!drag) { hover = ed.tool === 'select' ? panelAt(p)?.id : undefined; return; }
    if (drag.kind === 'pan') { ox = drag.ox + (e.clientX - drag.x); oy = drag.oy + (e.clientY - drag.y); }
    else if (drag.kind === 'create') drag.b = p;
    else if (drag.kind === 'move') { drag.moved = true; ed.setShape(drag.id, translate(drag.orig, p[0] - drag.start[0], p[1] - drag.start[1])); }
    else if (drag.kind === 'handle') ed.setShape(drag.id, dragHandle(drag.orig, drag.handle, p));
  }

  function up() {
    const d = drag;
    drag = undefined;
    if (!d) return;
    if (d.kind === 'create') {
      const shape = ed.tool === 'ellipse' ? ellipseFrom(d.a, d.b) : rectFrom(d.a, d.b);
      if (!isTiny(shape)) ed.addPanel(shape);
    } else if (d.kind === 'move' || d.kind === 'handle') ed.commit();
  }

  function finishPolygon() {
    if (poly.length >= 3) ed.addPanel({ type: 'polygon', points: poly });
    poly = [];
  }

  function dbl(e: MouseEvent) {
    if (ed.tool === 'polygon') { finishPolygon(); return; }
    const sel = ed.selectedPanel;
    if (ed.tool === 'select' && sel?.shape.type === 'polygon') {
      ed.change('añadir vértice', () => ed.setShape(sel.id, insertVertex(sel.shape as Extract<Shape, { type: 'polygon' }>, norm(e))));
    }
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.code === 'Space' && !(e.target as HTMLElement).closest('input, textarea, select, button')) { space = true; e.preventDefault(); }
    if (ed.tool === 'polygon' && poly.length) {
      if (e.key === 'Escape') { poly = []; e.preventDefault(); e.stopImmediatePropagation(); }
      if (e.key === 'Enter') { finishPolygon(); e.preventDefault(); e.stopImmediatePropagation(); }
      if (e.key === 'Backspace') { poly = poly.slice(0, -1); e.preventDefault(); e.stopImmediatePropagation(); }
    }
  }

  // --- Dibujo ----------------------------------------------------------------------------------
  const preview = $derived(drag?.kind === 'create' ? (ed.tool === 'ellipse' ? ellipseFrom(drag.a, drag.b) : rectFrom(drag.a, drag.b)) : undefined);
  const cursorStyle = $derived(drag?.kind === 'pan' || space ? 'grabbing' : ed.tool === 'select' ? (hover ? 'move' : 'grab') : 'crosshair');
  /** Marca de orden en la esquina donde empieza la lectura. */
  function badgeAt(s: Shape): Pt {
    const b = bbox(s);
    const corner: Pt = [ed.rtl ? b.x1 : b.x0, b.y0];
    let at: Pt;
    if (s.type === 'rect') at = corner;
    else if (s.type === 'ellipse') at = [s.cx + (ed.rtl ? 0.7 : -0.7) * s.rx, s.cy - 0.7 * s.ry];
    // Polígono: el vértice más cercano a la esquina donde empieza la lectura.
    else at = s.points.reduce((best, p) => (Math.hypot(p[0] - corner[0], p[1] - corner[1]) < Math.hypot(best[0] - corner[0], best[1] - corner[1]) ? p : best));
    // Hacia dentro de la viñeta, en píxeles de pantalla.
    const [cx, cy] = [((b.x0 + b.x1) / 2) * sw, ((b.y0 + b.y1) / 2) * sh];
    const [ax, ay] = toPx(at);
    if (s.type === 'rect') return [ax + (ed.rtl ? -16 : 16), ay + 16];
    const d = Math.hypot(cx - ax, cy - ay) || 1, k = Math.min(22, d / 2);
    return [ax + ((cx - ax) / d) * k, ay + ((cy - ay) / d) * k];
  }
  const points = (pts: Pt[]) => pts.map((p) => toPx(p).join(',')).join(' ');
</script>

<svelte:window {onkeydown} onkeyup={(e) => { if (e.code === 'Space') space = false; }} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="viewport"
  bind:this={viewport}
  bind:clientWidth={cw}
  bind:clientHeight={ch}
  style:cursor={cursorStyle}
  onpointerdown={down}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={up}
  ondblclick={dbl}
  onpointerleave={() => { hover = undefined; cursor = undefined; }}
>
  <div class="sheet" style:left="{left}px" style:top="{top}px" style:width="{sw}px" style:height="{sh}px">
    <PageImage {file} alt="Página {ed.current + 1}" />
    <svg width={sw} height={sh} viewBox="0 0 {sw} {sh}" aria-label="Viñetas de la página">
      {#each ed.panels as v, i (v.id)}
        {@const s = v.shape}
        {@const [bx, by] = badgeAt(s)}
        <g class="panel" class:selected={v.id === ed.selected} class:hover={v.id === hover} data-panel={v.id}>
          {#if s.type === 'rect'}
            <rect x={s.x * sw} y={s.y * sh} width={s.w * sw} height={s.h * sh} />
          {:else if s.type === 'ellipse'}
            <ellipse cx={s.cx * sw} cy={s.cy * sh} rx={s.rx * sw} ry={s.ry * sh} />
          {:else}
            <polygon points={points(s.points)} />
          {/if}
          <circle class="badge" cx={bx} cy={by} r="13" />
          <text class="badge-n" x={bx} y={by}>{i + 1}</text>
        </g>
      {/each}

      {#if ed.selectedPanel}
        {#each handles(ed.selectedPanel.shape) as hd (hd.id)}
          {@const [hx, hy] = toPx(hd.p)}
          <rect class="handle" data-handle={hd.id} x={hx - 6} y={hy - 6} width="12" height="12" rx="3"
            style:cursor={hd.id.startsWith('v') ? 'pointer' : ['n', 's'].includes(hd.id) ? 'ns-resize' : ['e', 'w'].includes(hd.id) ? 'ew-resize' : ['nw', 'se'].includes(hd.id) ? 'nwse-resize' : 'nesw-resize'} />
        {/each}
      {/if}

      {#if preview}
        {#if preview.type === 'rect'}<rect class="draft" x={preview.x * sw} y={preview.y * sh} width={preview.w * sw} height={preview.h * sh} />
        {:else if preview.type === 'ellipse'}<ellipse class="draft" cx={preview.cx * sw} cy={preview.cy * sh} rx={preview.rx * sw} ry={preview.ry * sh} />{/if}
      {/if}
      {#if poly.length}
        <polyline class="draft" points={points(cursor ? [...poly, cursor] : poly)} />
        {#each poly as p, i}<circle class="vertex" class:first={i === 0} cx={p[0] * sw} cy={p[1] * sh} r={i === 0 ? 7 : 4} />{/each}
      {/if}
    </svg>
  </div>

  {#if ed.tool === 'polygon'}
    <div class="tip">{poly.length < 3 ? 'Pulsa en cada esquina de la viñeta' : 'Pulsa en el primer punto (o Intro) para cerrarla'} · Retroceso quita el último · Esc cancela</div>
  {:else if ed.tool !== 'select'}
    <div class="tip">Arrastra para dibujar {ed.tool === 'rect' ? 'un rectángulo' : 'una elipse'}</div>
  {/if}
</div>

<style>
  .viewport { position: relative; width: 100%; height: 100%; overflow: hidden; touch-action: none; user-select: none; background: var(--surface-2); }
  .sheet { position: absolute; box-shadow: var(--shadow-lg); background: var(--surface); }
  .sheet :global(img) { position: absolute; inset: 0; }
  svg { position: absolute; inset: 0; overflow: visible; }
  .panel rect, .panel ellipse, .panel polygon { fill: color-mix(in srgb, var(--accent) 10%, transparent); stroke: var(--accent); stroke-width: 2.5; vector-effect: non-scaling-stroke; transition: fill var(--t); }
  .panel.hover rect, .panel.hover ellipse, .panel.hover polygon { fill: color-mix(in srgb, var(--accent) 20%, transparent); }
  .panel.selected rect, .panel.selected ellipse, .panel.selected polygon { fill: color-mix(in srgb, var(--accent) 24%, transparent); stroke-width: 3.5; }
  .badge { fill: var(--accent); stroke: #fff; stroke-width: 2; }
  .badge-n { fill: #fff; font: 700 13px var(--font); text-anchor: middle; dominant-baseline: central; pointer-events: none; }
  .handle { fill: #fff; stroke: var(--accent); stroke-width: 2; }
  .draft { fill: color-mix(in srgb, var(--info) 14%, transparent); stroke: var(--info); stroke-width: 2; stroke-dasharray: 6 4; }
  polyline.draft { fill: none; }
  .vertex { fill: var(--info); stroke: #fff; stroke-width: 2; }
  .vertex.first { fill: #fff; stroke: var(--info); stroke-width: 3; }
  .tip { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); padding: 6px 14px; border-radius: 999px; background: var(--ink); color: var(--bg); font-size: 13px; pointer-events: none; white-space: nowrap; }
</style>
