<script lang="ts">
  // Pinta el texto de una región como lo haría un lector Koma (spec §6.3): rellena la forma con
  // style.background (salvo "none") y escribe el texto dentro, con el mayor tamaño que quepa.
  // Tipografía y ajuste los decide el lector a partir de kind y writingMode; aquí, unas pistas sobrias.
  import type { Shape, TextRegion } from 'koma-js';
  import { bbox } from '../../lib/geometry.ts';

  let { region, text, lang, width, height, writingMode = 'horizontal-tb', top = 0 }: {
    region: TextRegion; text: string; lang?: string;
    /** Tamaño en píxeles de la página donde se pinta, y desde dónde empieza (tira vertical). */
    width: number; height: number; top?: number;
    writingMode?: 'horizontal-tb' | 'vertical-rl';
  } = $props();

  const s = $derived(region.shape);
  const b = $derived(bbox(s));
  const box = $derived({ x: b.x0 * width, y: top + b.y0 * height, w: (b.x1 - b.x0) * width, h: (b.y1 - b.y0) * height });
  /** La forma, relativa a su caja, para recortar el relleno. */
  function clipOf(sh: Shape): string {
    const w = b.x1 - b.x0 || 1, h = b.y1 - b.y0 || 1;
    if (sh.type === 'ellipse') return 'ellipse(50% 50% at 50% 50%)';
    if (sh.type === 'polygon') return `polygon(${sh.points.map(([x, y]) => `${(((x - b.x0) / w) * 100).toFixed(2)}% ${(((y - b.y0) / h) * 100).toFixed(2)}%`).join(', ')})`;
    return 'none';
  }
  // Margen interior: en una elipse, el texto va en el rectángulo inscrito.
  const inset = $derived(s.type === 'ellipse' ? '15%' : s.type === 'polygon' ? '10%' : '6%');
  const bg = $derived(region.style?.background ?? '#FFFFFF');
  const color = $derived(region.style?.color ?? '#000000');
  /** Halo del color contrario al del texto, para leerlo sobre el dibujo. */
  const halo = $derived.by(() => {
    const m = /^#?([0-9a-f]{6})$/i.exec(color);
    if (!m) return '#fff';
    const n = parseInt(m[1], 16);
    return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) > 140 ? '#000' : '#fff';
  });

  let inner = $state<HTMLDivElement>();
  let size = $state(12);
  // El mayor tamaño de letra con el que el texto cabe (búsqueda binaria midiendo de verdad).
  $effect(() => {
    void text; void box.w; void box.h; void writingMode; void region.kind;
    const el = inner;
    if (!el) return;
    let lo = 3, hi = Math.max(4, Math.min(box.h, box.w) * 0.6);
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      el.style.fontSize = `${mid}px`;
      if (el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1) lo = mid; else hi = mid;
    }
    el.style.fontSize = `${lo}px`;
    size = lo;
  });
</script>

<div class="region" style:left="{box.x}px" style:top="{box.y}px" style:width="{box.w}px" style:height="{box.h}px"
  style:transform={region.rotation ? `rotate(${region.rotation}deg)` : undefined}>
  {#if bg !== 'none'}<div class="fill" style:background={bg} style:clip-path={clipOf(s)}></div>{/if}
  <div class="text {region.kind}" class:halo={bg === 'none'} style:--halo={halo} bind:this={inner} {lang}
    style:padding={inset} style:color={color} style:writing-mode={writingMode} style:font-size="{size}px">{text}</div>
</div>

<style>
  .region { position: absolute; pointer-events: none; }
  .fill { position: absolute; inset: 0; }
  .text {
    position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; overflow: hidden;
    text-align: center; line-height: 1.12; white-space: pre-wrap; overflow-wrap: break-word; hyphens: auto;
    font-family: 'Comic Neue', 'Comic Sans MS', 'Chalkboard SE', 'Marker Felt', system-ui, sans-serif; font-weight: 700;
  }
  .text.caption, .text.narration, .text.sign { font-family: system-ui, 'Segoe UI', Roboto, sans-serif; font-weight: 600; }
  .text.thought, .text.whisper { font-style: italic; font-weight: 600; }
  .text.shout { font-weight: 900; text-transform: uppercase; }
  .text.sfx { font-family: Impact, 'Arial Black', system-ui, sans-serif; font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: 0.02em; }
  .halo { text-shadow: 0 0 2px var(--halo), 0 0 2px var(--halo), 0 0 3px var(--halo), 0 0 4px var(--halo); }
</style>
