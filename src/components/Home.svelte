<script lang="ts">
  import { install, pwa } from '../lib/pwa.svelte.ts';
  import { ocr } from '../lib/ocr/install.svelte.ts';
  import { mb } from '../lib/ocr/format.ts';
  import { pendingGroups, pendingSize, setup } from '../lib/setup.svelte.ts';
  import { switchMode } from '../lib/mode.svelte.ts';
  let { error, onopen, onsettings, onsetup }: {
    error?: string;
    onsettings: () => void;
    onsetup: () => void;
    onopen: (files: File[], folders: { name: string; entries: { path: string; file: File }[] }[]) => void;
  } = $props();

  // Lo que falta por instalar (OCR, alfabetos, detección de texto, diccionarios, profundidad): abre el
  // asistente de complementos. Se ve siempre que falte algo, aunque se pidiera no preguntar al cargar.
  const left = $derived(setup.ready ? pendingGroups() : []);

  let fileInput: HTMLInputElement;
  let folderInput: HTMLInputElement;

  function pickedFiles(e: Event) {
    const files = [...((e.target as HTMLInputElement).files ?? [])];
    (e.target as HTMLInputElement).value = '';
    if (files.length) onopen(files, []);
  }
  function pickedFolder(e: Event) {
    const files = [...((e.target as HTMLInputElement).files ?? [])];
    (e.target as HTMLInputElement).value = '';
    if (!files.length) return;
    const name = files[0].webkitRelativePath.split('/')[0];
    onopen([], [{ name, entries: files.map((f) => ({ path: f.webkitRelativePath, file: f })) }]);
  }
</script>

<main class="home">
  <header class="brand appear">
    <div class="logo" aria-hidden="true">コ</div>
    <div class="grow">
      <h1>Koma Studio</h1>
      <p class="muted">Prepara tus cómics, mangas y webtoons para leerlos viñeta a viñeta, en tu idioma.</p>
    </div>
    <button class="btn ghost small gear" onclick={() => switchMode('reader')} title="Pasar al lector, para leer cómics">📖 Leer cómics</button>
    <button class="btn ghost small gear" onclick={onsettings} title="Ajustes: OCR e instalación" aria-label="Ajustes">⚙ Ajustes</button>
  </header>

  {#if error}
    <div class="error appear" role="alert"><strong>No se ha podido abrir.</strong> {error}</div>
  {/if}

  <section class="drop card appear" aria-label="Abrir un cómic">
    <svg class="art" viewBox="0 0 120 90" aria-hidden="true">
      <rect x="8" y="8" width="48" height="74" rx="4" fill="none" stroke="currentColor" stroke-width="3" />
      <rect x="64" y="8" width="48" height="74" rx="4" fill="none" stroke="currentColor" stroke-width="3" />
      <rect x="14" y="14" width="36" height="28" rx="2" fill="currentColor" opacity=".18" />
      <rect x="14" y="48" width="16" height="28" rx="2" fill="currentColor" opacity=".18" />
      <rect x="34" y="48" width="16" height="28" rx="2" fill="currentColor" opacity=".18" />
      <rect x="70" y="14" width="36" height="62" rx="2" fill="currentColor" opacity=".18" />
    </svg>
    <h2>Arrastra aquí tu cómic</h2>
    <p class="muted">o elige dónde está</p>
    <div class="actions">
      <button class="btn primary" onclick={() => fileInput.click()}>Abrir archivo</button>
      <button class="btn" onclick={() => folderInput.click()}>Abrir carpeta de imágenes</button>
    </div>
    <p class="formats small muted">CBZ · EPUB · PDF · ACBF · Divina · Mokuro · PanelReader · carpetas de imágenes</p>
    <p class="formats small muted">¿Tienes sus datos Koma aparte (<code>.koma.json</code>)? Elígelos junto con el CBZ.</p>
    <input bind:this={fileInput} type="file" multiple accept=".cbz,.zip,.epub,.kepub,.pdf,.acbf,.divina,.mokuro,.json,.pack,.cbr,.rar" onchange={pickedFiles} hidden />
    <input bind:this={folderInput} type="file" webkitdirectory onchange={pickedFolder} hidden />
  </section>

  {#if left.length || ocr.busy}
    <div class="offer card appear">
      <div class="grow">
        <strong>Complementos sin instalar</strong>
        <p class="small muted">
          Falta: {left.map((g) => g.name.replace(/ \(.*\)$/, '').toLowerCase()).join(', ')} ({mb(pendingSize())}). Funcionan en tu equipo y sin conexión.
        </p>
        {#if ocr.busy}
          <div class="track" role="status" aria-label="Instalando"><div class="fill" style:width="{(ocr.busy.done / ocr.busy.total) * 100}%"></div></div>
        {/if}
      </div>
      <div class="offer-actions">
        <button class="btn small primary" disabled={!!ocr.busy} onclick={onsetup}>{ocr.busy ? `${mb(ocr.busy.done)}…` : 'Ver e instalar…'}</button>
      </div>
    </div>
  {/if}

  {#if pwa.installable}
    <div class="install card appear">
      <img src="./icon.svg" alt="" width="40" height="40" />
      <div>
        <strong>Instala Koma Studio</strong>
        <p class="small muted">Se abre en su propia ventana, funciona sin conexión y, en Chrome y Edge, abre los CBZ con doble clic.</p>
      </div>
      <button class="btn small primary" onclick={install}>Instalar</button>
    </div>
  {/if}

  <p class="privacy small muted appear">
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3Zm0 2.2 6 2.2V11c0 3.9-2.5 7.7-6 8.9-3.5-1.2-6-5-6-8.9V6.4l6-2.2Z"/></svg>
    Todo ocurre en tu equipo: tus cómics no se suben a ningún sitio.
  </p>
</main>

<style>
  .home { max-width: 760px; margin: 0 auto; padding: 56px 24px; display: grid; gap: 24px; }
  .brand { display: flex; align-items: center; gap: 16px; }
  .logo { width: 56px; height: 56px; border-radius: 16px; display: grid; place-items: center; font-size: 30px; font-weight: 800; background: var(--accent); color: var(--accent-ink); box-shadow: var(--shadow); font-family: var(--font-cjk); }
  .drop { padding: 48px 24px; display: grid; justify-items: center; gap: 10px; text-align: center; border-style: dashed; border-width: 2px; }
  .art { width: 120px; color: var(--ink-3); margin-bottom: 8px; }
  .actions { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; margin-top: 12px; }
  .formats { margin-top: 8px; letter-spacing: 0.02em; }
  .grow { flex: 1; min-width: 0; }
  .gear { align-self: flex-start; }
  .offer { display: flex; align-items: center; gap: 14px; padding: 14px 16px; box-shadow: none; border-color: var(--info); }
  .offer p { margin: 2px 0 0; }
  .offer-actions { display: flex; flex-direction: column; gap: 4px; }
  .track { height: 6px; margin-top: 8px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .fill { height: 100%; background: var(--info); transition: width var(--t); }
  .install { display: flex; align-items: center; gap: 14px; padding: 14px 16px; box-shadow: none; }
  .install img { border-radius: 10px; flex: none; }
  .install div { flex: 1; }
  .install p { margin: 2px 0 0; }
  .privacy { display: flex; align-items: center; justify-content: center; gap: 8px; }
  .error { padding: 14px 18px; border-radius: var(--r); background: var(--warn-soft); color: var(--ink); border: 1px solid color-mix(in srgb, var(--warn) 40%, transparent); }
</style>
