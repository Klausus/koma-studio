<script lang="ts">
  // Paralaje de una página (extensión depth, spec §10.1), con WebGL2: el dibujo de cada viñeta se
  // desplaza según su mapa de profundidad y la postura compartida (puntero, giroscopio o automático).
  // Los bordes, las calles y los textos quedan quietos (máscara de movimiento de koma-js), y un píxel
  // nunca toma el color de otra viñeta. Sin WebGL2, o hasta que todo está cargado, no pinta nada y se
  // ve la imagen normal que hay debajo.
  import { onDestroy } from 'svelte';
  import { bbox, motionMask, type InputFile, type Shape } from 'koma-js';
  import { imageUrl } from '../../lib/images.ts';
  import { parallax, pose, strengthValue } from '../../lib/parallax.svelte.ts';

  let { file, png, panels, texts }: { file?: InputFile; png: Uint8Array; panels: Shape[]; texts: Shape[] } = $props();

  let canvas = $state<HTMLCanvasElement>();
  let ready = $state(false);
  // Las formas llegan como arrays nuevos en cada repintado del lector: solo cuenta si cambian de verdad.
  const shapesJson = $derived(JSON.stringify($state.snapshot([panels, texts])));

  const VS = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
  // Un punto s con cercanía n se ve en u = s + o·(n − foco)·peso. Para cada píxel u se prueban capas de
  // cerca a lejos y se toma la primera que cuadra; después se afina entre las dos últimas.
  const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform sampler2D img, dep, mask;
uniform vec2 offset; uniform float focus;
float near(vec2 s) { return texture(dep, s).r; }
float owner(vec2 s) { ivec2 n = textureSize(mask, 0); return texelFetch(mask, clamp(ivec2(s * vec2(n)), ivec2(0), n - 1), 0).g; }
void main() {
  vec4 m = texture(mask, uv);
  vec2 o = offset * m.b * m.r;
  vec2 s = uv;
  if (m.r > 0.002) {
    const int STEPS = 32;
    float prev = 1.;
    s = uv - o * (0. - focus);
    for (int i = 0; i <= STEPS; i++) {
      float L = 1. - float(i) / float(STEPS);
      if (near(uv - o * (L - focus)) >= L) {
        float a = prev, b = L;
        for (int k = 0; k < 5; k++) { float h = (a + b) * .5; if (near(uv - o * (h - focus)) >= h) b = h; else a = h; }
        s = uv - o * (b - focus);
        break;
      }
      prev = L;
    }
    if (abs(owner(s) - owner(uv)) > .001) s = uv;
  }
  color = vec4(texture(img, clamp(s, vec2(0.), vec2(1.))).rgb, 1.);
}`;

  $effect(() => {
    const el = canvas;
    if (!el || !file) return;
    let alive = true, raf = 0;
    const gl = el.getContext('webgl2', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) return;
    const [sp, st] = JSON.parse(shapesJson) as [Shape[], Shape[]];
    const shapes = { panels: sp, texts: st };
    const bytes = png;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    const texture = (unit: number, upload: () => void, filter = gl.LINEAR) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      upload();
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };

    (async () => {
      const url = await imageUrl(file);
      if (!alive || !url) return;
      const image = new Image();
      image.src = url;
      await image.decode();
      const depth = await createImageBitmap(new Blob([bytes as BlobPart], { type: 'image/png' }));
      if (!alive) { depth.close(); return; }
      const W = depth.width, H = depth.height;
      // Máscara: R cuánto se mueve, G a qué viñeta pertenece, B escala de la viñeta (las pequeñas se
      // mueven menos que una a página completa, en proporción a su tamaño).
      const { weight, owner } = motionMask(shapes.panels, shapes.texts, W, H);
      const scale = new Uint8Array(256).fill(255);
      shapes.panels.slice(0, 255).forEach((sh, k) => { const b = bbox(sh); scale[k + 1] = Math.round(255 * Math.max(0.35, Math.min(1, Math.sqrt(b.w * b.h)))); });
      const mask = new Uint8Array(W * H * 4);
      for (let i = 0; i < W * H; i++) { mask[i * 4] = weight[i]; mask[i * 4 + 1] = owner[i]; mask[i * 4 + 2] = scale[owner[i]]; mask[i * 4 + 3] = 255; }

      const prog = gl.createProgram()!;
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'programa');
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      texture(0, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image));
      texture(1, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, depth));
      texture(2, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, mask));
      depth.close();
      gl.uniform1i(gl.getUniformLocation(prog, 'img'), 0);
      gl.uniform1i(gl.getUniformLocation(prog, 'dep'), 1);
      gl.uniform1i(gl.getUniformLocation(prog, 'mask'), 2);
      const uOffset = gl.getUniformLocation(prog, 'offset'), uFocus = gl.getUniformLocation(prog, 'focus');
      gl.uniform1f(uFocus, 0.5);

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
        const k = parallax.mode === 'off' ? 0 : 0.022 * strengthValue();
        const x = pose.x * k, y = pose.y * k;
        if (w === drawn.w && h === drawn.h && Math.abs(x - drawn.x) < 1e-5 && Math.abs(y - drawn.y) < 1e-5) return;
        if (el.width !== w || el.height !== h) { el.width = w; el.height = h; gl.viewport(0, 0, w, h); }
        gl.uniform2f(uOffset, -x, -y * aspect);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        drawn = { x, y, w, h };
        if (!ready) ready = true;
      };
      raf = requestAnimationFrame(frame);
    })().catch((e) => { ready = false; console.warn("[profundidad] no se puede pintar el paralaje:", e); });

    const lost = (e: Event) => { e.preventDefault(); ready = false; cancelAnimationFrame(raf); };
    el.addEventListener('webglcontextlost', lost);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      el.removeEventListener('webglcontextlost', lost);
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
