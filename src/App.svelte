<script lang="ts">
  import Home from './components/Home.svelte';
  import Wizard from './components/wizard/Wizard.svelte';
  import Editor from './components/Editor.svelte';
  import { openAny, readDrop, OpenError, type Opened } from './lib/open.ts';
  import { applyDraft, buildDraft, type Draft } from './lib/draft.ts';
  import { releaseImages } from './lib/images.ts';
  import { dropRecovery, loadImagesRecovery, loadPackRecovery, loadRecovery, recoveryKey, type Recovery } from './lib/recovery.ts';
  import { restoreImages } from './lib/recut.ts';
  import { Session } from './lib/session.svelte.ts';
  import { extrasOf, fingerprint, loadDocument } from './lib/editor.svelte.ts';
  import { applyUpdate, onLaunchFiles, pwa } from './lib/pwa.svelte.ts';
  import SettingsDialog from './components/settings/SettingsDialog.svelte';
  import SetupDialog from './components/SetupDialog.svelte';
  import ModeChooser from './components/ModeChooser.svelte';
  import ReaderHome from './components/ReaderHome.svelte';
  import Reader from './components/reader/Reader.svelte';
  import { appMode, chooseMode, lastPage, remember, type Recent } from './lib/mode.svelte.ts';
  import { reopenHandles, saveHandles } from './lib/handles.ts';
  import type { TranslationFile } from 'koma-js';
  import { loadSetup, pendingGroups, setup } from './lib/setup.svelte.ts';
  import type { Manifest } from 'koma-js';

  type Screen = 'home' | 'opening' | 'recover' | 'wizard' | 'editor' | 'reading';
  let screen = $state<Screen>('home');
  // Lo abierto no cambia: sin reactividad profunda (es grande: páginas y ficheros).
  let opened = $state.raw<Opened>();
  let draft = $state.raw<Draft>();
  // Lo que se edita (datos del asistente + viñetas del editor); se sustituye entero, nunca se muta.
  let manifest = $state.raw<Manifest>();
  /** Ficheros de traducción que acompañan al manifiesto (nombre dentro del CBZ y contenido). */
  let extra = $state.raw<{ name: string; data: unknown }[]>([]);
  let session = $state.raw<Session>();
  let recovery = $state.raw<Recovery>();
  let error = $state<string>();
  let openingName = $state('');
  let dragging = $state(false);
  let settingsOpen = $state(false);
  /** Sección de los Ajustes a la que ir al abrirlos (p. ej. la traducción automática). */
  let settingsSection = $state<string>();
  /**
   * Asistente de complementos (OCR, detección, profundidad: herramientas del editor): al entrar en el
   * editor, si falta algo y no se pidió no volver a preguntar. Una vez por sesión.
   */
  let setupOpen = $state(false);
  let setupAsked = false;
  loadSetup().catch(() => {});
  $effect(() => {
    if (appMode.mode !== 'editor' || !setup.ready || setupAsked || screen !== 'home') return;
    setupAsked = true;
    if (!setup.never && pendingGroups().length) setupOpen = true;
  });

  // --- Lector: abrir y leer directamente, por donde ibas ---------------------------------------------
  let reading = $state.raw<{ opened: Opened; doc: Manifest; files: Record<string, TranslationFile>; key: string; start: number }>();
  async function openForReading(files: File[], folders: { name: string; entries: { path: string; file: File }[] }[], handles?: FileSystemFileHandle[]) {
    error = undefined;
    openingName = folders[0]?.name ?? files[0]?.name ?? '';
    screen = 'opening';
    try {
      await releaseImages();
      const o = await openAny(files, folders);
      const { doc, files: tr } = loadDocument(o.manifest, o.extra);
      const key = recoveryKey(o);
      const start = Math.max(0, Math.min(lastPage(key) ?? 0, doc.pages.length - 1));
      // Con acceso guardado (Chrome y Edge), se reabre desde «Leídos hace poco» con un clic.
      const handle = !folders.length && !!handles?.length && (await saveHandles(key, handles));
      remember({ key, name: o.name, page: start, pages: doc.pages.length, folder: folders.length > 0, ...(handles?.length ? { handle } : {}) });
      reading = { opened: o, doc, files: tr, key, start };
      screen = 'reading';
    } catch (e) {
      error = e instanceof OpenError ? e.message : `No se ha podido abrir: ${(e as Error).message}`;
      screen = 'home';
    }
  }
  /** Un cómic de «Leídos hace poco» con su acceso guardado; `false` si hay que elegirlo otra vez. */
  async function reopen(r: Recent) {
    const got = await reopenHandles(r.key);
    if (!got) { remember({ key: r.key, name: r.name, page: r.page, pages: r.pages, handle: false }); return false; }
    await openForReading(got.files, [], got.handles);
    return true;
  }
  /** Del lector al editor, con el mismo cómic. */
  function editFromReader() {
    const o = reading!.opened;
    chooseMode('editor', appMode.remembered);
    setupAsked = true;
    reading = undefined;
    startEditing(o);
  }
  const openAnyMode = (files: File[], folders: { name: string; entries: { path: string; file: File }[] }[], handles?: FileSystemFileHandle[]) => (appMode.mode === 'reader' ? openForReading(files, folders, handles) : open(files, folders));

  async function open(files: File[], folders: { name: string; entries: { path: string; file: File }[] }[]) {
    error = undefined;
    openingName = folders[0]?.name ?? files[0]?.name ?? '';
    screen = 'opening';
    try {
      await releaseImages();
      await startEditing(await openAny(files, folders));
    } catch (e) {
      error = e instanceof OpenError ? e.message : `No se ha podido abrir: ${(e as Error).message}`;
      screen = 'home';
    }
  }

  /** Lo abierto, al editor: la copia local si hay trabajo sin guardar y, si no, el asistente. */
  async function startEditing(o: Opened) {
    screen = 'opening';
    openingName = o.name;
    try {
      opened = o;
      manifest = o.manifest;
      extra = o.extra;
      draft = buildDraft(o);
      // Lo que ya hay en el disco: el koma.json del archivo, si era Koma.
      const key = recoveryKey(o);
      const loaded = loadDocument(o.manifest, o.extra);
      const base = fingerprint(loaded.doc, extrasOf(loaded.doc, loaded.files));
      session = new Session(key, o.isKoma ? base : undefined);
      const rec = await loadRecovery(key);
      if (rec && fingerprint(rec.manifest, rec.extra ?? o.extra) !== base) { recovery = rec; screen = 'recover'; }
      else screen = 'wizard';
    } catch (e) {
      error = e instanceof OpenError ? e.message : `No se ha podido abrir: ${(e as Error).message}`;
      screen = 'home';
    }
  }

  /** Al terminar el asistente por su último paso, el editor ofrece preparar las páginas automáticamente. */
  let prepare = $state(false);
  function finishWizard(d: Draft, last = false) {
    manifest = applyDraft(manifest ?? opened!.manifest, d);
    draft = d;
    prepare = last;
    screen = 'editor';
  }

  /** Seguir con lo que quedó en la copia local: directamente al editor, con sus datos en el asistente. */
  async function recover() {
    // Los mapas de profundidad de la copia local sustituyen a los del archivo.
    const pack = await loadPackRecovery(session!.key);
    if (pack) { for (const k of Object.keys(opened!.pack)) delete opened!.pack[k]; Object.assign(opened!.pack, pack); }
    // Si se volvió a cortar la tira: los tramos nuevos vienen de la copia local, y los originales que
    // ya no son páginas salen de la lista (no se guardarían en el CBZ).
    const images = await loadImagesRecovery(session!.key);
    if (images) restoreImages(opened!.files, opened!.manifest.pages, recovery!.manifest, images);
    manifest = recovery!.manifest;
    extra = recovery!.extra ?? opened!.extra;
    draft = buildDraft({ ...opened!, manifest: recovery!.manifest, isKoma: true });
    recovery = undefined;
    screen = 'editor';
  }
  async function discard() {
    await dropRecovery(session!.key);
    recovery = undefined;
    screen = 'wizard';
  }
  const when = (t: number) => new Date(t).toLocaleString('es', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const panelCount = (m: Manifest) => m.pages.reduce((n, p) => n + (p.panels?.length ?? 0), 0);

  // Con la aplicación instalada, los cómics que se abren desde el sistema llegan aquí.
  onLaunchFiles((files, handles) => {
    if (screen !== 'home' && screen !== 'opening' && !confirm('¿Cerrar el cómic actual y abrir este?')) return;
    // Un cómic abierto desde el sistema sin haber elegido aún: a leerlo.
    if (!appMode.mode) chooseMode('reader', false);
    openAnyMode(files, [], handles);
  });

  async function onDrop(ev: DragEvent) {
    ev.preventDefault();
    dragging = false;
    if (!ev.dataTransfer || screen === 'opening') return;
    // El acceso a los archivos (para reabrirlos luego) se pide durante el evento: después ya no vale.
    const asked = [...ev.dataTransfer.items].map((i) => (i.kind === 'file' ? (i as DataTransferItem & { getAsFileSystemHandle?(): Promise<FileSystemHandle | null> }).getAsFileSystemHandle?.() : undefined));
    const { files, folders } = await readDrop(ev.dataTransfer.items);
    const got = await Promise.all(asked.map((p) => p?.catch(() => null)));
    const handles = got.filter((h): h is FileSystemFileHandle => h?.kind === 'file');
    if (screen !== 'home' && !confirm('¿Cerrar el cómic actual y abrir este?')) return;
    if (!appMode.mode) chooseMode('reader', false);
    openAnyMode(files, folders, handles.length === files.length ? handles : undefined);
  }
</script>

<svelte:window
  ondragover={(e) => { e.preventDefault(); dragging = true; }}
  ondragleave={(e) => { if (!e.relatedTarget) dragging = false; }}
  ondrop={onDrop}
/>

{#if screen === 'home' && !appMode.mode}
  <ModeChooser />
{:else if screen === 'home' && appMode.mode === 'reader'}
  <ReaderHome {error} onopen={openForReading} onreopen={reopen} />
{:else if screen === 'home'}
  <Home {error} onopen={open} onsettings={() => (settingsOpen = true)} onsetup={() => (setupOpen = true)} />
{:else if screen === 'reading' && reading}
  {@const r = reading}
  <Reader doc={r.doc} files={r.files} start={{ page: r.start }}
    fileOf={(i) => r.opened.files.find((f) => f.name === r.doc.pages[i]?.image)}
    depthOf={(i) => { const path = r.doc.pages[i]?.depth; return path ? r.opened.pack[path] : undefined; }}
    closeLabel="Cerrar" closeTitle="Cerrar el cómic (Esc)" editLabel="Preparar en el editor"
    onprogress={(page) => remember({ key: r.key, name: r.opened.name, page, pages: r.doc.pages.length })}
    cacheKey={r.key} onsettings={(section) => { settingsSection = section; settingsOpen = true; }}
    onclose={() => { reading = undefined; screen = 'home'; }}
    onedit={() => editFromReader()} />
{:else if screen === 'opening'}
  <main class="opening" aria-live="polite">
    <div class="spinner" aria-hidden="true"></div>
    <h2>Leyendo «{openingName}»</h2>
    <p class="muted">Buscamos páginas, capítulos y metadatos. Nada sale de tu equipo.</p>
  </main>
{:else if screen === 'recover' && opened && recovery}
  <main class="recover">
    <div class="card appear">
      <h2>Tienes trabajo sin guardar</h2>
      <p>De «{opened.name}», del {when(recovery.savedAt)}: {panelCount(recovery.manifest)} viñetas y los datos que confirmaste. Se quedó como copia en este navegador.</p>
      <div class="actions">
        <button class="btn ghost" onclick={discard}>Empezar de cero</button>
        <button class="btn primary" onclick={recover}>Recuperar y seguir</button>
      </div>
    </div>
  </main>
{:else if screen === 'wizard' && opened && draft}
  <Wizard {opened} {draft} onfinish={finishWizard} oncancel={() => { screen = 'home'; }} />
{:else if screen === 'editor' && opened && manifest && draft && session}
  <Editor {opened} {manifest} {session} {extra} {prepare} onprepared={() => (prepare = false)} onsettings={(section) => { settingsSection = section; settingsOpen = true; }} onclose={() => { screen = 'home'; }} />
{/if}

{#if setupOpen && setup.ready}
  <SetupDialog onclose={() => (setupOpen = false)} />
{/if}

{#if settingsOpen}
  <!-- Encima del lector, si se abren desde él. -->
  <div class="over">
    <SettingsDialog section={settingsSection} onclose={() => { settingsOpen = false; settingsSection = undefined; }} />
  </div>
{/if}

{#if pwa.update}
  <div class="update appear" role="status">
    <span>Hay una versión nueva de Koma Studio.</span>
    <button class="btn small primary" onclick={applyUpdate}>Actualizar</button>
    <button class="btn small ghost" onclick={() => (pwa.update = false)}>Luego</button>
  </div>
{/if}

{#if dragging}
  <div class="drop-overlay" aria-hidden="true"><div>Suelta aquí tu cómic</div></div>
{/if}

<style>
  .over { position: relative; z-index: 90; }
  .recover { min-height: 100vh; display: grid; place-items: center; padding: 24px; }
  .recover .card { max-width: 520px; padding: 28px; display: grid; gap: 12px; }
  .recover h2, .recover p { margin: 0; }
  .recover .actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }
  .opening { min-height: 100vh; display: grid; place-content: center; justify-items: center; gap: 12px; text-align: center; padding: 24px; }
  .spinner { width: 44px; height: 44px; border-radius: 50%; border: 4px solid var(--line); border-top-color: var(--accent); animation: spin 0.9s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .update { position: fixed; right: 16px; bottom: 16px; z-index: 90; display: flex; align-items: center; gap: 10px; padding: 10px 10px 10px 16px; border-radius: 14px; background: var(--surface); border: 1px solid var(--line); box-shadow: var(--shadow-lg); font-size: 14px; }
  .drop-overlay { position: fixed; inset: 0; display: grid; place-items: center; background: color-mix(in srgb, var(--bg) 80%, transparent); backdrop-filter: blur(4px); z-index: 100; pointer-events: none; }
  .drop-overlay > div { padding: 28px 40px; border: 3px dashed var(--accent); border-radius: var(--r-lg); font-size: 22px; font-weight: 700; color: var(--accent); background: var(--surface); }
</style>
