// Movimiento del paralaje al leer (extensión depth, spec §10.1): una sola "postura" (-1…1 en cada eje)
// que comparten todas las páginas, y que sale del puntero, de la inclinación del móvil o de un vaivén
// automático. Se suaviza con el tiempo para que el dibujo no tiemble.

export type ParallaxMode = 'off' | 'pointer' | 'tilt' | 'auto';

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

function load(): ParallaxMode {
  try {
    const v = localStorage.getItem('koma.read.parallax');
    if (v === 'off' || v === 'pointer' || v === 'tilt' || v === 'auto') return v;
  } catch { /* sin almacenamiento */ }
  // Si el sistema pide reducir el movimiento, empieza desactivado (spec §10.1).
  return reduceMotion() ? 'off' : touch() ? 'auto' : 'pointer';
}

export const parallax = $state({
  mode: load(),
  /** Intensidad: 1 es lo normal. */
  strength: 1,
  /** Por qué no funciona el giroscopio, si no funciona. */
  tiltError: undefined as string | undefined,
});

/** Postura actual, ya suavizada (no es reactiva: la leen las capas en cada fotograma). */
export const pose = { x: 0, y: 0, t: 0 };
const target = { x: 0, y: 0 };

export function setMode(m: ParallaxMode) {
  parallax.mode = m;
  try { localStorage.setItem('koma.read.parallax', m); } catch { /* sin almacenamiento */ }
}

/**
 * Pide permiso para el giroscopio. En iOS solo se puede desde un gesto del usuario (un clic), así que
 * hay que llamarla directamente en el manejador del clic, antes de ningún await.
 */
export async function enableTilt(): Promise<boolean> {
  parallax.tiltError = undefined;
  const DOE = (globalThis as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
  if (!DOE) { parallax.tiltError = 'Este dispositivo no tiene giroscopio'; return false; }
  if (typeof DOE.requestPermission === 'function') {
    try {
      if ((await DOE.requestPermission()) !== 'granted') { parallax.tiltError = 'Sin permiso para usar el giroscopio'; return false; }
    } catch { parallax.tiltError = 'Sin permiso para usar el giroscopio'; return false; }
  }
  return true;
}

let neutral: { beta: number; gamma: number } | undefined;
/** Vuelve a tomar como centro la postura actual del móvil. */
export function recenter() { neutral = undefined; }

/** Arranca la fuente de movimiento elegida. Devuelve cómo pararla. */
export function startParallax(): () => void {
  let raf = 0, last = performance.now();
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const onPointer = (e: PointerEvent) => {
    if (parallax.mode !== 'pointer') return;
    target.x = clamp((e.clientX / innerWidth) * 2 - 1);
    target.y = clamp((e.clientY / innerHeight) * 2 - 1);
  };
  const onTilt = (e: DeviceOrientationEvent) => {
    if (parallax.mode !== 'tilt' || e.beta === null || e.gamma === null) return;
    // Ejes de la pantalla según el giro del dispositivo.
    const angle = (screen.orientation?.angle ?? 0) % 360;
    let bx = e.gamma, by = e.beta;
    if (angle === 90) { bx = e.beta; by = -e.gamma; } else if (angle === 180) { bx = -e.gamma; by = -e.beta; } else if (angle === 270) { bx = -e.beta; by = e.gamma; }
    neutral ??= { beta: by, gamma: bx };
    const RANGE = 18, DEAD = 0.25;
    const dx = bx - neutral.gamma, dy = by - neutral.beta;
    target.x = clamp(Math.abs(dx) < DEAD ? 0 : dx / RANGE);
    target.y = clamp(Math.abs(dy) < DEAD ? 0 : dy / RANGE);
  };
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (parallax.mode === 'auto') {
      const t = now / 1000;
      target.x = Math.sin(t * 0.7);
      target.y = Math.sin(t * 0.45) * 0.6;
    } else if (parallax.mode === 'off') { target.x = 0; target.y = 0; }
    // Suavizado exponencial por tiempo (igual a 30 o a 120 fotogramas por segundo).
    const k = 1 - Math.exp(-dt * 8);
    pose.x += (target.x - pose.x) * k;
    pose.y += (target.y - pose.y) * k;
    pose.t = now;
    raf = requestAnimationFrame(frame);
  };
  addEventListener('pointermove', onPointer);
  addEventListener('deviceorientation', onTilt);
  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    removeEventListener('pointermove', onPointer);
    removeEventListener('deviceorientation', onTilt);
    neutral = undefined;
  };
}
