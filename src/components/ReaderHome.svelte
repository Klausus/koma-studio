<script lang="ts">
  // Portada del lector: abrir un cómic (archivo, carpeta o arrastrándolo) y las lecturas recientes, con
  // por dónde ibas. Desde aquí se pasa al editor.
  import { install, pwa } from '../lib/pwa.svelte.ts';
  import { forget, recentList, switchMode, type Recent } from '../lib/mode.svelte.ts';
  import { canKeepHandles, pickWithHandles } from '../lib/handles.ts';

  let { error, onopen, onreopen }: {
    error?: string;
    onopen: (files: File[], folders: { name: string; entries: { path: string; file: File }[] }[], handles?: FileSystemFileHandle[]) => void;
    /** Reabre un cómic reciente con su acceso guardado; `false` si no se puede (hay que elegirlo otra vez). */
    onreopen: (r: Recent) => Promise<boolean>;
  } = $props();

  let fileInput: HTMLInputElement;
  let folderInput: HTMLInputElement;
  const list = $derived(recentList.list);
  /** El reciente que se pide elegir otra vez (sin acceso guardado). */
  let asking = $state<string>();
  const ago = (t: number) => {
    const d = Math.round((Date.now() - t) / 86400000);
    return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`;
  };

  async function pickFile() {
    if (!canKeepHandles()) { fileInput.click(); return; }
    try {
      const got = await pickWithHandles();
      if (got) onopen(got.files, [], got.handles);
    } catch { fileInput.click(); }
  }
  async function openRecent(r: Recent) {
    asking = undefined;
    if (r.handle && (await onreopen(r))) return;
    // Sin acceso guardado (o ya no vale): se elige otra vez y sigue por donde iba.
    asking = r.name;
    if (r.folder) folderInput.click();
    else if (canKeepHandles()) pickFile();
    else fileInput.click();
  }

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
      <h1>Koma Lector</h1>
      <p class="muted">Lee tus cómics, mangas y webtoons viñeta a viñeta, en tu idioma.</p>
    </div>
    <button class="btn ghost small" onclick={() => switchMode('editor')} title="Pasar al editor, para preparar cómics">✎ Preparar cómics</button>
  </header>

  {#if error}
    <div class="error appear" role="alert"><strong>No se ha podido abrir.</strong> {error}</div>
  {/if}

  <section class="drop card appear" aria-label="Abrir un cómic para leer">
    <span class="art" aria-hidden="true">📖</span>
    <h2>Arrastra aquí un cómic para leerlo</h2>
    <p class="muted">o elige dónde está</p>
    <div class="actions">
      <button class="btn primary" onclick={pickFile}>Abrir archivo</button>
      <button class="btn" onclick={() => folderInput.click()}>Abrir carpeta de imágenes</button>
    </div>
    <p class="formats small muted">CBZ · EPUB · PDF · ACBF · Divina · carpetas de imágenes. Con datos Koma, viñeta a viñeta, en tu idioma y con profundidad; sin ellos, página a página.</p>
    <input bind:this={fileInput} type="file" multiple accept=".cbz,.zip,.epub,.kepub,.pdf,.acbf,.divina,.mokuro,.json,.pack,.cbr,.rar" onchange={pickedFiles} hidden />
    <input bind:this={folderInput} type="file" webkitdirectory onchange={pickedFolder} hidden />
  </section>

  {#if list.length}
    <section class="recent card appear" aria-label="Leídos hace poco">
      <h3>Leídos hace poco</h3>
      <p class="small muted">{canKeepHandles() ? 'Pulsa uno para seguir por donde ibas.' : 'Pulsa uno y elígelo otra vez: seguirás por donde ibas.'}</p>
      {#if asking}<p class="small ask" role="status">Elige «{asking}» para seguir leyéndolo.</p>{/if}
      <ul>
        {#each list as r (r.key)}
          <li>
            <button class="item" onclick={() => openRecent(r)} title={r.handle ? 'Seguir leyendo' : 'Elegirlo otra vez y seguir leyendo'}>
              <span class="name">{r.name}</span>
              <span class="small muted">página {r.page + 1} de {r.pages} · {ago(r.at)}{r.handle ? '' : ' · elegir otra vez'}</span>
              <span class="bar" aria-hidden="true"><span style:width="{((r.page + 1) / Math.max(1, r.pages)) * 100}%"></span></span>
            </button>
            <button class="forget" onclick={() => forget(r.key)} title="Quitar de la lista" aria-label="Quitar «{r.name}» de la lista">✕</button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if pwa.installable}
    <div class="install card appear">
      <img src="./icon.svg" alt="" width="40" height="40" />
      <div>
        <strong>Instala Koma</strong>
        <p class="small muted">Se abre en su propia ventana, funciona sin conexión y, en Chrome y Edge, abre los CBZ con doble clic.</p>
      </div>
      <button class="btn small primary" onclick={install}>Instalar</button>
    </div>
  {/if}

  <p class="privacy small muted appear">Todo ocurre en tu equipo: tus cómics no se suben a ningún sitio.</p>
</main>

<style>
  .home { max-width: 760px; margin: 0 auto; padding: 56px 24px; display: grid; gap: 24px; }
  .brand { display: flex; align-items: center; gap: 16px; }
  .brand h1 { margin: 0; }
  .brand p { margin: 2px 0 0; }
  .grow { flex: 1; min-width: 0; }
  .logo { width: 56px; height: 56px; border-radius: 16px; display: grid; place-items: center; font-size: 30px; font-weight: 800; background: var(--accent); color: var(--accent-ink); box-shadow: var(--shadow); font-family: var(--font-cjk); }
  .drop { padding: 44px 24px; display: grid; justify-items: center; gap: 10px; text-align: center; border-style: dashed; border-width: 2px; }
  .art { font-size: 48px; }
  .drop h2 { margin: 0; }
  .drop p { margin: 0; }
  .actions { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; margin-top: 12px; }
  .formats { margin-top: 8px; max-width: 520px; }
  .recent { padding: 16px 18px; display: grid; gap: 6px; box-shadow: none; }
  .recent h3, .recent p { margin: 0; }
  .recent ul { list-style: none; margin: 6px 0 0; padding: 0; display: grid; gap: 10px; }
  .recent li { display: flex; align-items: center; gap: 8px; }
  .item { flex: 1; min-width: 0; display: grid; gap: 3px; padding: 8px 10px; margin: 0 -10px; border: 0; border-radius: 10px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .item:hover, .item:focus-visible { background: var(--surface-2); }
  .forget { flex: none; width: 30px; height: 30px; border: 0; border-radius: 999px; background: none; color: var(--muted, inherit); cursor: pointer; opacity: 0.6; }
  .forget:hover, .forget:focus-visible { opacity: 1; background: var(--surface-2); }
  .ask { margin: 0; color: var(--accent); font-weight: 600; }
  .name { font-weight: 600; overflow-wrap: anywhere; }
  .bar { height: 4px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .bar span { display: block; height: 100%; background: var(--accent); }
  .install { display: flex; align-items: center; gap: 14px; padding: 14px 16px; box-shadow: none; }
  .install img { border-radius: 10px; flex: none; }
  .install div { flex: 1; }
  .install p { margin: 2px 0 0; }
  .privacy { text-align: center; }
  .error { padding: 14px 18px; border-radius: var(--r); background: var(--warn-soft); color: var(--ink); border: 1px solid color-mix(in srgb, var(--warn) 40%, transparent); }
</style>
