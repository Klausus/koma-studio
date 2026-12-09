// Aplicación instalable: registro del service worker (solo en la versión compilada), aviso cuando hay
// una versión nueva, botón de instalar y archivos abiertos desde el sistema («Abrir con»).

export const pwa = $state({
  /** Hay una versión nueva descargada, esperando a que se pulse «Actualizar». */
  update: false,
  /** El navegador ofrece instalarla. */
  installable: false,
  /** Ya se está usando como aplicación instalada. */
  standalone: false,
});

let waiting: ServiceWorker | null = null;
let deferred: (Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }) | null = null;

export function registerPwa() {
  pwa.standalone = matchMedia('(display-mode: standalone)').matches;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as typeof deferred;
    pwa.installable = true;
  });
  addEventListener('appinstalled', () => { deferred = null; pwa.installable = false; pwa.standalone = true; });

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const ready = (w: ServiceWorker | null) => {
      // Una versión nueva lista y otra en uso: se avisa (la primera instalación no necesita aviso).
      if (w && navigator.serviceWorker.controller) { waiting = w; pwa.update = true; }
    };
    if (reg.waiting) ready(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed') ready(w); });
    });
    // Mirar si hay versión nueva de vez en cuando (y al volver a la pestaña).
    setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => { /* sin service worker: funciona igual, pero no sin conexión */ });

  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !waiting) return;
    reloading = true;
    location.reload();
  });
}

/** Pasa a la versión nueva (recarga la página; si hay cambios sin guardar, el navegador avisa). */
export function applyUpdate() { waiting?.postMessage('skipWaiting'); }

export async function install() {
  if (!deferred) return;
  await deferred.prompt();
  await deferred.userChoice.catch(() => undefined);
  deferred = null;
  pwa.installable = false;
}

/** Archivos que llegan del sistema («Abrir con Koma Studio» o doble clic, con la app instalada). */
export function onLaunchFiles(open: (files: File[], handles: FileSystemFileHandle[]) => void) {
  const queue = (window as unknown as { launchQueue?: { setConsumer(fn: (p: { files: FileSystemFileHandle[] }) => void): void } }).launchQueue;
  queue?.setConsumer(async (params) => {
    if (!params.files?.length) return;
    const files = await Promise.all(params.files.map((h) => h.getFile()));
    open(files, params.files);
  });
}
