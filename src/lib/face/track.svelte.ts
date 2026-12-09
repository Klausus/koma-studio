// Paralaje con la cámara: se sigue la cara de quien lee y su desplazamiento mueve el dibujo como si se
// mirara por una ventana (cabeza a la derecha = puntero a la derecha). La imagen de la cámara se
// analiza en el equipo, en un worker, unas 20 veces por segundo; no se guarda ni sale del equipo.
import { FACE, RUNTIME, type OcrPack } from '../ocr/packs.ts';
import { ocr, readOcrFile, refreshOcr } from '../ocr/install.svelte.ts';
import { FACE_H, FACE_W, facePose, type Face } from './detect.ts';
import type { FaceRequest, FaceResponse } from './worker.ts';

/** Lo que hace falta instalar: el motor de la CPU y el modelo. */
export const facePacks = (): OcrPack[] => [RUNTIME, FACE];
export async function faceMissing(): Promise<OcrPack[]> {
  if (!ocr.checked) await refreshOcr();
  return facePacks().filter((p) => !ocr.installed[p.id]);
}
export const hasCamera = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

export const faceState = $state({
  status: 'off' as 'off' | 'starting' | 'on' | 'error',
  /** Si se ve una cara ahora mismo. */
  seen: false,
  /** Si hace un rato que no se ve ninguna (para avisar). */
  lost: false,
  error: undefined as string | undefined,
  /** Cuánto tarda cada fotograma en el worker (ms). */
  ms: 0,
});

const FPS = 20;

/**
 * Enciende la cámara y llama a `onpose(x, y)` (−1…1) con cada cara vista. Devuelve cómo pararla.
 * Lanza un error con un mensaje para el usuario si no hay cámara, se deniega el permiso o falta el modelo.
 */
export async function startFace(onpose: (x: number, y: number) => void): Promise<() => void> {
  faceState.status = 'starting';
  faceState.error = undefined;
  let stream: MediaStream | undefined, worker: Worker | undefined, timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    worker?.terminate();
    faceState.status = 'off';
    faceState.seen = false;
    faceState.lost = false;
  };
  try {
    if (!hasCamera()) throw new Error('Este navegador no da acceso a la cámara.');
    if ((await faceMissing()).length) throw new Error('Falta instalar el seguimiento de la cara.');
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    } catch (e) {
      const n = (e as DOMException).name;
      throw new Error(n === 'NotAllowedError' || n === 'SecurityError' ? 'Sin permiso para usar la cámara.' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'No hay ninguna cámara.' : `No se puede usar la cámara: ${(e as Error).message}`);
    }
    if (stopped) { stop(); return stop; }
    const video = document.createElement('video');
    video.muted = true; video.playsInline = true; video.srcObject = stream;
    await video.play();

    const [wasm, model] = await Promise.all([
      readOcrFile(RUNTIME.files.find((f) => f.path.endsWith('.wasm'))!.path).then((r) => r.arrayBuffer()),
      readOcrFile(FACE.files[0].path).then((r) => r.arrayBuffer()),
    ]);
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'koma-face' });
    const w = worker;
    await new Promise<void>((resolve, reject) => {
      w.onmessage = (ev: MessageEvent<FaceResponse>) => { if (ev.data.type === 'ready') resolve(); else if (ev.data.type === 'error') reject(new Error(ev.data.message)); };
      w.onerror = (e) => reject(new Error(e.message || 'el seguimiento de la cara ha fallado'));
      w.postMessage({ type: 'init', wasm, model, wasmPaths: new URL('ocr/ort/', document.baseURI).href } satisfies FaceRequest, [wasm, model]);
    });
    if (stopped) { stop(); return stop; }
    faceState.status = 'on';

    // La posición de reposo: la primera cara vista, que se va ajustando muy despacio (si quien lee se
    // recoloca, el dibujo vuelve al centro poco a poco).
    let neutral: { x: number; y: number } | undefined;
    let lastSeen = performance.now(), id = 0;
    const seen = (f: Face) => {
      const now = performance.now();
      if (!neutral || now - lastSeen > 3000) neutral = { x: f.cx, y: f.cy };
      else { const k = 0.004; neutral.x += (f.cx - neutral.x) * k; neutral.y += (f.cy - neutral.y) * k; }
      lastSeen = now;
      const p = facePose(f, neutral, video.videoHeight / video.videoWidth || FACE_H / FACE_W);
      onpose(p.x, p.y);
    };
    const tick = async () => {
      if (stopped) return;
      const t0 = performance.now();
      try {
        if (video.readyState >= 2 && video.videoWidth) {
          const bitmap = await createImageBitmap(video, { resizeWidth: FACE_W, resizeHeight: FACE_H, resizeQuality: 'low' });
          const r = await new Promise<FaceResponse>((resolve) => {
            const me = ++id;
            w.onmessage = (ev: MessageEvent<FaceResponse>) => { if (!('id' in ev.data) || ev.data.id === me) resolve(ev.data); };
            w.postMessage({ type: 'frame', id: me, bitmap } satisfies FaceRequest, [bitmap]);
          });
          if (r.type === 'frame') {
            faceState.ms = Math.round(r.ms);
            faceState.seen = !!r.face;
            faceState.lost = !r.face && performance.now() - lastSeen > 1500;
            if (r.face) seen(r.face);
            else if (performance.now() - lastSeen > 1200) onpose(0, 0); // sin nadie delante: al centro
          }
        }
      } catch { /* un fotograma perdido no importa */ }
      if (!stopped) timer = setTimeout(tick, Math.max(0, 1000 / FPS - (performance.now() - t0)));
    };
    tick();
    return stop;
  } catch (e) {
    stop();
    faceState.status = 'error';
    faceState.error = (e as Error).message;
    throw e;
  }
}
