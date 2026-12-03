<script lang="ts">
  // Paralaje de una página (extensión depth, spec §10.1): lo pinta koma-js (createParallax, WebGL2) con
  // la postura compartida (puntero, giroscopio o automático) y la intensidad elegida. Sin WebGL2, o
  // hasta que todo está cargado, no pinta nada y se ve la imagen normal que hay debajo.
  import { onDestroy } from 'svelte';
  import { createParallax, type InputFile, type ParallaxRenderer, type Shape } from 'koma-js';
  import { imageUrl } from '../../lib/images.ts';
  import { parallax, pose, strengthValue } from '../../lib/parallax.svelte.ts';

  let { file, png, panels, texts }: { file?: InputFile; png: Uint8Array; panels: Shape[]; texts: Shape[] } = $props();

  let canvas = $state<HTMLCanvasElement>();
  let ready = $state(false);
  // Las formas llegan como arrays nuevos en cada repintado del lector: solo cuenta si cambian de verdad.
  const shapesJson = $derived(JSON.stringify($state.snapshot([panels, texts])));

  $effect(() => {
    const el = canvas;
    if (!el || !file) return;
    let alive = true, raf = 0;
    let renderer: ParallaxRenderer | undefined;
    const [sp, st] = JSON.parse(shapesJson) as [Shape[], Shape[]];
    const bytes = png;

    (async () => {
      const url = await imageUrl(file);
      if (!alive || !url) return;
      const image = new Image();
      image.src = url;
      await image.decode();
      const depth = await createImageBitmap(new Blob([bytes as BlobPart], { type: 'image/png' }));
      if (!alive) { depth.close(); return; }
      try { renderer = createParallax(el, { image, depth, panels: sp, texts: st }); } finally { depth.close(); }
      if (!renderer) return;
      const r0 = renderer;
      const aspect = image.naturalWidth / image.naturalHeight;
      let drawn = { x: NaN, y: NaN, w: 0, h: 0 };
      const frame = () => {
        raf = requestAnimationFrame(frame);
        // Resolución del lienzo: lo que ocupa en pantalla (con el zoom de la cámara, que el rectángulo ya
        // incluye), sin pasar de la imagen.
        const r = el.getBoundingClientRect();
        const dpr = devicePixelRatio || 1;
        const w = Math.max(1, Math.round(Math.min(image.naturalWidth, 4096, r.width * dpr)));
        const h = Math.max(1, Math.round(w / aspect));
        const k = parallax.mode === 'off' ? 0 : strengthValue();
        const x = pose.x * k, y = pose.y * k;
        if (w === drawn.w && h === drawn.h && Math.abs(x - drawn.x) < 1e-5 && Math.abs(y - drawn.y) < 1e-5) return;
        if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
        r0.draw(x, y);
        drawn = { x, y, w, h };
        if (!ready) ready = true;
      };
      raf = requestAnimationFrame(frame);
    })().catch((e) => { ready = false; console.warn("[profundidad] no se puede pintar el paralaje:", e); });

    const lost = (e: Event) => { e.preventDefault(); ready = false; cancelAnimationFrame(raf); renderer = undefined; };
    el.addEventListener('webglcontextlost', lost);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      el.removeEventListener('webglcontextlost', lost);
      renderer?.dispose();
      ready = false;
    };
  });
  // El contexto se libera al quitar la página (hay un máximo de contextos por pestaña).
  onDestroy(() => canvas?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext());
</script>

<canvas bind:this={canvas} class:ready aria-hidden="true"></canvas>

<style>
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; pointer-events: none; }
  canvas.ready { opacity: 1; }
</style>
