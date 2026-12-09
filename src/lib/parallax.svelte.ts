// Movimiento del paralaje al leer (extensión depth, spec §10.1): una sola "postura" (-1…1 en cada eje)
// que comparten todas las páginas, y que sale del puntero, de la inclinación del móvil, de la cara de
// quien lee (por la cámara) o de un vaivén automático. Se suaviza con el tiempo para que el dibujo no tiemble.

import { startFace } from './face/track.svelte.ts';

export type ParallaxMode = 'off' | 'pointer' | 'tilt' | 'face' | 'auto';

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

function load(): ParallaxMode {
  try {
    const v = localStorage.getItem('koma.read.parallax');
    if (v === 'off' || v === 'pointer' || v === 'tilt' || v === 'face' || v === 'auto') return v;
  } catch { /* sin almacenamiento */ }
  // Si el sistema pide reducir el movimiento, empieza desactivado (spec §10.1).
  return reduceMotion() ? 'off' : touch() ? 'auto' : 'pointer';
}

/** Niveles de intensidad: cuánto se desplaza el dibujo (1 es lo normal). */
export const STRENGTHS = [
  { id: 'subtle', label: 'Sutil', value: 0.5 },
  { id: 'normal', label: 'Normal', value: 1 },
  { id: 'marked', label: 'Marcada', value: 1.6 },
  { id: 'strong', label: 'Intensa', value: 2.3 },
] as const;
/** Velocidades del modo automático (1 es la media: un vaivén cada 9 s más o menos). */
export const SPEEDS = [
  { id: 'slow', label: 'Lenta', value: 0.5 },
  { id: 'medium', label: 'Media', value: 1 },
  { id: 'fast', label: 'Rápida', value: 1.8 },
] as const;
export type StrengthId = (typeof STRENGTHS)[number]['id'];
export type SpeedId = (typeof SPEEDS)[number]['id'];

function pref<T extends string>(key: string, allowed: readonly { id: T }[], d: T): T {
  try { const v = localStorage.getItem(`koma.read.${key}`); return allowed.some((a) => a.id === v) ? (v as T) : d; } catch { return d; }
}

export const parallax = $state({
  mode: load(),
  /** Intensidad elegida. */
  strengthId: pref<StrengthId>('parallaxStrength', STRENGTHS, 'normal'),
  /** Velocidad del modo automático. */
  speedId: pref<SpeedId>('parallaxSpeed', SPEEDS, 'medium'),

  /** Por qué no funciona el giroscopio, si no funciona. */
  tiltError: undefined as string | undefined,
  /** Sube para volver a intentar la cámara (tras instalar el modelo o dar permiso). */
  faceAttempt: 0,
});

/** Postura actual, ya suavizada (no es reactiva: la leen las capas en cada fotograma). */
export const pose = { x: 0, y: 0, t: 0 };
const target = { x: 0, y: 0 };

/** Multiplicador de la intensidad elegida (lo leen las capas en cada fotograma). */
export const strengthValue = () => STRENGTHS.find((s) => s.id === parallax.strengthId)!.value;

export function setStrength(id: StrengthId) {
  parallax.strengthId = id;
  try { localStorage.setItem('koma.read.parallaxStrength', id); } catch { /* sin almacenamiento */ }
}
export function setSpeed(id: SpeedId) {
  parallax.speedId = id;
  try { localStorage.setItem('koma.read.parallaxSpeed', id); } catch { /* sin almacenamiento */ }
}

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
  let raf = 0, last = performance.now(), phase = 0;
  // La cámara solo está encendida mientras se usa el modo cámara.
  let camera: Promise<() => void> | undefined, attempt = parallax.faceAttempt;
  const cameraOff = () => { camera?.then((stop) => stop(), () => {}); camera = undefined; };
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
      // La fase avanza con la velocidad elegida (cambiarla no da saltos).
      phase += dt * SPEEDS.find((s) => s.id === parallax.speedId)!.value;
      target.x = Math.sin(phase * 0.7);
      target.y = Math.sin(phase * 0.45) * 0.6;
    } else if (parallax.mode === 'off') { target.x = 0; target.y = 0; }
    if (parallax.mode === 'face' && camera && attempt !== parallax.faceAttempt) cameraOff();
    if (parallax.mode === 'face' && !camera) {
      attempt = parallax.faceAttempt;
      camera = startFace((x, y) => { if (parallax.mode === 'face') { target.x = x; target.y = y; } });
      camera.catch(() => {}); // el motivo queda en faceState
    } else if (parallax.mode !== 'face' && camera) { cameraOff(); target.x = 0; target.y = 0; }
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
    cameraOff();
    removeEventListener('pointermove', onPointer);
    removeEventListener('deviceorientation', onTilt);
    neutral = undefined;
  };
}
