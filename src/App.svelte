<script lang="ts">
  import Home from './components/Home.svelte';
  import Wizard from './components/wizard/Wizard.svelte';
  import Editor from './components/Editor.svelte';
  import { openAny, readDrop, OpenError, type Opened } from './lib/open.ts';
  import { applyDraft, buildDraft, type Draft } from './lib/draft.ts';
  import { releaseImages } from './lib/images.ts';
  import type { Manifest } from 'koma-js';

  type Screen = 'home' | 'opening' | 'wizard' | 'editor';
  let screen = $state<Screen>('home');
  // Lo abierto no cambia: sin reactividad profunda (es grande: páginas y ficheros).
  let opened = $state.raw<Opened>();
  let draft = $state.raw<Draft>();
  // Lo que se edita (datos del asistente + viñetas del editor); se sustituye entero, nunca se muta.
  let manifest = $state.raw<Manifest>();
  let error = $state<string>();
  let openingName = $state('');
  let dragging = $state(false);

  async function open(files: File[], folders: { name: string; entries: { path: string; file: File }[] }[]) {
    error = undefined;
    openingName = folders[0]?.name ?? files[0]?.name ?? '';
    screen = 'opening';
    try {
      await releaseImages();
      const o = await openAny(files, folders);
      opened = o;
      manifest = o.manifest;
      draft = buildDraft(o);
      screen = 'wizard';
    } catch (e) {
      error = e instanceof OpenError ? e.message : `No se ha podido abrir: ${(e as Error).message}`;
      screen = 'home';
    }
  }

  function finishWizard(d: Draft) {
    manifest = applyDraft(manifest ?? opened!.manifest, d);
    draft = d;
    screen = 'editor';
  }

  async function onDrop(ev: DragEvent) {
    ev.preventDefault();
    dragging = false;
    if (!ev.dataTransfer || screen === 'opening') return;
    const { files, folders } = await readDrop(ev.dataTransfer.items);
    if (screen !== 'home' && !confirm('¿Cerrar el cómic actual y abrir este?')) return;
    open(files, folders);
  }
</script>

<svelte:window
  ondragover={(e) => { e.preventDefault(); dragging = true; }}
  ondragleave={(e) => { if (!e.relatedTarget) dragging = false; }}
  ondrop={onDrop}
/>

{#if screen === 'home'}
  <Home {error} onopen={open} />
{:else if screen === 'opening'}
  <main class="opening" aria-live="polite">
    <div class="spinner" aria-hidden="true"></div>
    <h2>Leyendo «{openingName}»</h2>
    <p class="muted">Buscamos páginas, capítulos y metadatos. Nada sale de tu equipo.</p>
  </main>
{:else if screen === 'wizard' && opened && draft}
  <Wizard {opened} {draft} onfinish={finishWizard} oncancel={() => { screen = 'home'; }} />
{:else if screen === 'editor' && opened && manifest && draft}
  <Editor {opened} {manifest} onwizard={(doc) => { manifest = doc; screen = 'wizard'; }} onclose={() => { screen = 'home'; }} />
{/if}

{#if dragging}
  <div class="drop-overlay" aria-hidden="true"><div>Suelta aquí tu cómic</div></div>
{/if}

<style>
  .opening { min-height: 100vh; display: grid; place-content: center; justify-items: center; gap: 12px; text-align: center; padding: 24px; }
  .spinner { width: 44px; height: 44px; border-radius: 50%; border: 4px solid var(--line); border-top-color: var(--accent); animation: spin 0.9s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .drop-overlay { position: fixed; inset: 0; display: grid; place-items: center; background: color-mix(in srgb, var(--bg) 80%, transparent); backdrop-filter: blur(4px); z-index: 100; pointer-events: none; }
  .drop-overlay > div { padding: 28px 40px; border: 3px dashed var(--accent); border-radius: var(--r-lg); font-size: 22px; font-weight: 700; color: var(--accent); background: var(--surface); }
</style>
