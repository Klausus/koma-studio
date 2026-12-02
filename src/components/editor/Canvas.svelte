<script lang="ts">
  import { untrack } from 'svelte';
  import type { InputFile, Shape } from 'koma-js';
  import type { EditorState } from '../../lib/editor.svelte.ts';
  import { area, bbox, contains, dragHandle, ellipseFrom, handles, insertOnEdge, insertVertex, isTiny, midpoints, r4, rectFrom, translate, type Pt } from '../../lib/geometry.ts';
  import PageImage from '../ui/PageImage.svelte';
  import TextPaint from '../ui/TextPaint.svelte';

  /** `frame`: zona (normalizada) que encuadrar, por ejemplo la viñeta del bocadillo que se traduce. */
  let { ed, file, frame }: { ed: EditorState; file?: InputFile; frame?: { x0: number; y0: number; x1: number; y1: number } } = $props();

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
  // Después de encajar la página (mismo orden de efectos): encuadra la zona pedida.
  $effect(() => {
    const f = frame;
    if (!f || !cw || !ch) return;
    void pw; void ph;
    untrack(() => frameBox(f));
  });

  /** Encuadra una zona (con margen), sin acercar más de 4 veces ni alejar más de la página entera. */
  export function frameBox(b: { x0: number; y0: number; x1: number; y1: number }) {
    const m = 0.04;
    const bw = Math.max(0.02, b.x1 - b.x0 + 2 * m), bh = Math.max(0.02, b.y1 - b.y0 + 2 * m * (pw / ph));
    const z = Math.min(4, Math.max(Math.min(1, (ch - 24) / (ph * fit)), Math.min((cw - 24) / (bw * pw * fit), (ch - 24) / (bh * ph * fit))));
    zoom = z;
    const nsw = pw * fit * z, nsh = ph * fit * z;
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    ox = cw / 2 - cx * nsw - (cw - nsw) / 2;
    oy = ch / 2 - cy * nsh - (ch - nsh) / 2;
  }

  // Mapa de profundidad sobre la página (casilla «Ver el mapa»).
  let depthUrl = $state<string>();
  $effect(() => {
    const png = ed.showDepth ? ed.depthOf() : undefined;
    if (!png) { depthUrl = undefined; return; }
    const url = URL.createObjectURL(new Blob([png as BlobPart], { type: 'image/png' }));
    depthUrl = url;
    return () => URL.revokeObjectURL(url);
  });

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
    return [...ed.items].filter((v) => contains(v.shape, p)).sort((a, b) => area(a.shape) - area(b.shape))[0];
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
    const target = e.target as Element;
    const h = target.closest('[data-handle]')?.getAttribute('data-handle');
    const mid = target.closest('[data-mid]')?.getAttribute('data-mid');
    const sel = ed.selectedItem;
    if (mid != null && sel?.shape.type === 'polygon') {
      // Tirar del punto medio de un lado crea ahí un vértice nuevo y lo arrastra.
      const edge = Number(mid);
      const shape = insertOnEdge($state.snapshot(sel.shape) as Extract<Shape, { type: 'polygon' }>, edge);
      ed.begin('añadir vértice');
      ed.setShape(sel.id, shape);
      ed.vertex = edge + 1;
      drag = { kind: 'handle', id: sel.id, handle: `v${edge + 1}`, orig: structuredClone(shape) };
      return;
    }
    if (h && sel) {
      if (sel.shape.type === 'polygon') {
        const i = Number(h.slice(1));
        if (e.altKey) { ed.removeVertex(i); return; }
        ed.vertex = i;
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
      if (!isTiny(shape, ed.layer === 'texts' ? 0.006 : 0.01)) ed.addItem(shape);
    } else if (d.kind === 'move' || d.kind === 'handle') ed.commit();
  }

  function finishPolygon() {
    if (poly.length >= 3) ed.addItem({ type: 'polygon', points: poly });
    poly = [];
  }

  function dbl(e: MouseEvent) {
    if (ed.tool === 'polygon') { finishPolygon(); return; }
    const sel = ed.selectedItem;
    if (ed.tool === 'select' && sel?.shape.type === 'polygon') {
      const s = $state.snapshot(sel.shape) as Extract<Shape, { type: 'polygon' }>;
      const next = insertVertex(s, norm(e)) as Extract<Shape, { type: 'polygon' }>;
      ed.change('añadir vértice', () => ed.setShape(sel.id, next));
      ed.vertex = next.points.findIndex((p, i) => p !== s.points[i]);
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
  /** Número de las regiones de texto: arriba, centrado (no tapa el texto de los lados). */
  function textBadgeAt(s: Shape): Pt { const b = bbox(s); return [((b.x0 + b.x1) / 2) * sw, b.y0 * sh]; }
  /** Vista previa del rotulado: la traducción activa pintada encima (solo si es de texto). */
  const paint = $derived(ed.preview && ed.layer === 'texts' && ed.activeRef?.lettering === 'text');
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
    {#if depthUrl}<img class="depth" src={depthUrl} alt="" aria-hidden="true" draggable="false" />{/if}
    {#if paint}
      <div class="paint" aria-hidden="true">
        {#each ed.texts as t (t.id)}
          {@const txt = ed.textOf(t.id)}
          {#if txt}<TextPaint region={t} text={txt} lang={ed.activeRef?.lang} width={sw} height={sh} writingMode={ed.files[ed.active ?? '']?.writingMode} />{/if}
        {/each}
      </div>
    {/if}
    <svg width={sw} height={sh} viewBox="0 0 {sw} {sh}" aria-label="Viñetas de la página">
      <!-- La otra capa, atenuada y sin interacción: sirve de referencia. -->
      {#each ed.layer === 'texts' ? ed.panels : ed.texts as v (v.id)}
        {@const s = v.shape}
        <g class="ghost" class:text-ghost={ed.layer === 'panels'}>
          {#if s.type === 'rect'}<rect x={s.x * sw} y={s.y * sh} width={s.w * sw} height={s.h * sh} />
          {:else if s.type === 'ellipse'}<ellipse cx={s.cx * sw} cy={s.cy * sh} rx={s.rx * sw} ry={s.ry * sh} />
          {:else}<polygon points={points(s.points)} />{/if}
        </g>
      {/each}

      {#each ed.items as v, i (v.id)}
        {@const s = v.shape}
        {@const [bx, by] = ed.layer === 'texts' ? textBadgeAt(s) : badgeAt(s)}
        <g class="panel" class:text={ed.layer === 'texts'} class:painted={paint} class:selected={v.id === ed.selected} class:hover={v.id === hover} data-panel={v.id}>
          {#if s.type === 'rect'}
            <rect x={s.x * sw} y={s.y * sh} width={s.w * sw} height={s.h * sh} />
          {:else if s.type === 'ellipse'}
            <ellipse cx={s.cx * sw} cy={s.cy * sh} rx={s.rx * sw} ry={s.ry * sh} />
          {:else}
            <polygon points={points(s.points)} />
          {/if}
          {#if ed.layer === 'texts'}
            <rect class="badge" x={bx - 11} y={by - 9} width="22" height="18" rx="5" />
          {:else}
            <circle class="badge" cx={bx} cy={by} r="13" />
          {/if}
          <text class="badge-n" x={bx} y={by}>{i + 1}</text>
        </g>
      {/each}

      {#if ed.selectedItem}
        {@const sel = ed.selectedItem.shape}
        {#if sel.type === 'polygon' && !drag}
          <!-- Puntos medios: tirar de uno añade un vértice. Solo en lados con sitio para ellos. -->
          {#each midpoints(sel) as m, i}
            {@const a = toPx(sel.points[i])}
            {@const b = toPx(sel.points[(i + 1) % sel.points.length])}
            {#if Math.hypot(b[0] - a[0], b[1] - a[1]) > 40}
              {@const [mx, my] = toPx(m)}
              <g class="mid" data-mid={i}>
                <circle cx={mx} cy={my} r="9" class="mid-hit" />
                <circle cx={mx} cy={my} r="5" />
                <path d="M{mx - 2.5} {my}h5M{mx} {my - 2.5}v5" />
                <title>Arrastra para añadir un vértice</title>
              </g>
            {/if}
          {/each}
        {/if}
        {#each handles(sel) as hd, i (hd.id)}
          {@const [hx, hy] = toPx(hd.p)}
          {#if sel.type === 'polygon'}
            <circle class="handle vertex-h" class:on={ed.vertex === i} data-handle={hd.id} cx={hx} cy={hy} r={ed.vertex === i ? 8 : 7}>
              <title>Arrastra para mover · Alt+clic o Supr para quitarlo</title>
            </circle>
          {:else}
            <rect class="handle" data-handle={hd.id} x={hx - 6} y={hy - 6} width="12" height="12" rx="3"
              style:cursor={['n', 's'].includes(hd.id) ? 'ns-resize' : ['e', 'w'].includes(hd.id) ? 'ew-resize' : ['nw', 'se'].includes(hd.id) ? 'nwse-resize' : 'nesw-resize'} />
          {/if}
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
    <div class="tip">{poly.length < 3 ? `Pulsa en cada esquina ${ed.layer === 'texts' ? 'del bocadillo' : 'de la viñeta'}` : 'Pulsa en el primer punto (o Intro) para cerrarla'} · Retroceso quita el último · Esc cancela</div>
  {:else if ed.tool !== 'select'}
    <div class="tip">Arrastra para dibujar {ed.layer === 'texts' ? 'el bocadillo o el texto' : ed.tool === 'rect' ? 'un rectángulo' : 'una elipse'}</div>
  {/if}
</div>

<style>
  .viewport { position: relative; width: 100%; height: 100%; overflow: hidden; touch-action: none; user-select: none; background: var(--surface-2); }
  .sheet { position: absolute; box-shadow: var(--shadow-lg); background: var(--surface); }
  .sheet :global(img) { position: absolute; inset: 0; }
  .depth { width: 100%; height: 100%; opacity: 0.85; pointer-events: none; }
  svg { position: absolute; inset: 0; overflow: visible; }
  .panel rect, .panel ellipse, .panel polygon { fill: color-mix(in srgb, var(--accent) 10%, transparent); stroke: var(--accent); stroke-width: 2.5; vector-effect: non-scaling-stroke; transition: fill var(--t); }
  .panel.hover rect, .panel.hover ellipse, .panel.hover polygon { fill: color-mix(in srgb, var(--accent) 20%, transparent); }
  .panel.selected rect, .panel.selected ellipse, .panel.selected polygon { fill: color-mix(in srgb, var(--accent) 24%, transparent); stroke-width: 3.5; }
  .badge { fill: var(--accent); stroke: #fff; stroke-width: 2; }
  .badge-n { fill: #fff; font: 700 13px var(--font); text-anchor: middle; dominant-baseline: central; pointer-events: none; }
  .handle { fill: #fff; stroke: var(--accent); stroke-width: 2; }
  .paint { position: absolute; inset: 0; pointer-events: none; }
  .ghost rect, .ghost ellipse, .ghost polygon { fill: none; stroke: var(--accent); stroke-width: 1.5; stroke-dasharray: 5 4; opacity: 0.55; pointer-events: none; vector-effect: non-scaling-stroke; }
  .ghost.text-ghost rect, .ghost.text-ghost ellipse, .ghost.text-ghost polygon { stroke: var(--info); }
  .panel.text rect, .panel.text ellipse, .panel.text polygon { fill: color-mix(in srgb, var(--info) 12%, transparent); stroke: var(--info); stroke-width: 2; }
  .panel.text.hover rect, .panel.text.hover ellipse, .panel.text.hover polygon { fill: color-mix(in srgb, var(--info) 22%, transparent); }
  .panel.text.selected rect, .panel.text.selected ellipse, .panel.text.selected polygon { fill: color-mix(in srgb, var(--info) 26%, transparent); stroke-width: 3; }
  .panel.text.painted rect, .panel.text.painted ellipse, .panel.text.painted polygon { fill: transparent; stroke-dasharray: 4 3; }
  .panel.text .badge { fill: var(--info); }
  .panel.text .badge-n { font-size: 11px; }
  .vertex-h { cursor: move; }
  .vertex-h.on { fill: var(--accent); stroke: #fff; stroke-width: 2.5; }
  .mid { cursor: copy; }
  .mid circle:not(.mid-hit) { fill: color-mix(in srgb, #fff 85%, transparent); stroke: var(--accent); stroke-width: 1.5; }
  .mid-hit { fill: transparent; }
  .mid path { stroke: var(--accent); stroke-width: 1.5; stroke-linecap: round; pointer-events: none; }
  .mid:hover circle:not(.mid-hit) { fill: var(--accent); }
  .mid:hover path { stroke: #fff; }
  .draft { fill: color-mix(in srgb, var(--info) 14%, transparent); stroke: var(--info); stroke-width: 2; stroke-dasharray: 6 4; }
  polyline.draft { fill: none; }
  .vertex { fill: var(--info); stroke: #fff; stroke-width: 2; }
  .vertex.first { fill: #fff; stroke: var(--info); stroke-width: 3; }
  .tip { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); padding: 6px 14px; border-radius: 999px; background: var(--ink); color: var(--bg); font-size: 13px; pointer-events: none; white-space: nowrap; }
</style>
