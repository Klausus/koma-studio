<script lang="ts">
  // Pinta el texto de una región como lo haría un lector Koma (spec §6.3): rellena la forma con
  // style.background (salvo "none") y escribe el texto dentro, con el mayor tamaño con el que todas
  // sus líneas quedan dentro de la forma (elipse, polígono o rectángulo), dejando un margen por si la
  // forma no se ajusta del todo al bocadillo. Tipografía y mayúsculas, las elegidas al leer.
  import type { Shape, TextRegion } from 'koma-js';
  import { bbox } from '../../lib/geometry.ts';
  import { fitText, fontFor, lettering } from '../../lib/lettering.svelte.ts';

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
  const bg = $derived(region.style?.background ?? '#FFFFFF');
  const color = $derived(region.style?.color ?? '#000000');
  /** Halo del color contrario al del texto, para leerlo sobre el dibujo. */
  const halo = $derived.by(() => {
    const m = /^#?([0-9a-f]{6})$/i.exec(color);
    if (!m) return '#fff';
    const n = parseInt(m[1], 16);
    return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) > 140 ? '#000' : '#fff';
  });

  const font = $derived(fontFor(region.kind));
  const upper = $derived(lettering.upper || region.kind === 'shout' || region.kind === 'sfx');
  const vertical = $derived(writingMode === 'vertical-rl');
  const className = $derived(`lt ${region.kind ?? ''}`);
  /** Tamaño máximo: el de un rotulado normal en esa página (no gigante en un bocadillo grande). */
  const maxSize = $derived(Math.max(6, Math.min(box.h * 0.45, box.w * 0.4, Math.sqrt(width * height) * 0.032)));

  let fit = $state<{ size: number; width: number }>();
  $effect(() => {
    const o = { text, shape: $state.snapshot(s) as Shape, box: b, w: box.w, h: box.h, className, font, upper, lang, vertical, maxSize };
    if (!text || o.w < 4 || o.h < 4) { fit = undefined; return; }
    let alive = true;
    // Se mide con la tipografía ya cargada (si no, el tamaño sería el de la de repuesto).
    document.fonts.load(`${font.weight} 20px ${font.family}`, text).catch(() => {}).then(() => {
      if (alive) fit = fitText(o);
    });
    return () => { alive = false; };
  });
</script>

<div class="region" style:left="{box.x}px" style:top="{box.y}px" style:width="{box.w}px" style:height="{box.h}px"
  style:transform={region.rotation ? `rotate(${region.rotation}deg)` : undefined}>
  {#if bg !== 'none'}<div class="fill" style:background={bg} style:clip-path={clipOf(s)}></div>{/if}
  {#if fit}
    <div class="frame">
      <div class={className} class:halo={bg === 'none'} style:--halo={halo} {lang}
        style:color={color} style:writing-mode={writingMode} style:font-size="{fit.size}px"
        style:font-family={font.family} style:font-weight={font.weight} style:text-transform={upper ? 'uppercase' : undefined}
        style:width={vertical ? undefined : `${fit.width * box.w}px`} style:height={vertical ? `${fit.width * box.h}px` : undefined}>{text}</div>
    </div>
  {/if}
</div>

<style>
  .region { position: absolute; pointer-events: none; }
  .fill { position: absolute; inset: 0; }
  .frame { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
  .frame > div { flex: none; }
  .halo { text-shadow: 0 0 2px var(--halo), 0 0 2px var(--halo), 0 0 3px var(--halo), 0 0 4px var(--halo); }
</style>
