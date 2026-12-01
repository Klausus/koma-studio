<script lang="ts">
  import type { Manifest, PackEntry } from 'koma-js';
  import type { Opened } from '../../lib/open.ts';
  import { canPickFolder, canWriteFiles, sidecarProblem, sidecarSet, suggestedName, type SaveKind } from '../../lib/save.ts';
  import type { Issue } from '../../lib/validate.ts';

  let { opened, doc, extras, pack = [], issues, initial = 'cbz', saving, error, onsave, onclose, onproblems }: {
    opened: Opened; doc: Manifest; extras: { name: string; data: unknown }[]; pack?: PackEntry[]; issues: Issue[]; initial?: SaveKind;
    saving?: { done: number; total: number }; error?: string;
    onsave: (kind: SaveKind) => void; onclose: () => void; onproblems: () => void;
  } = $props();

  const sidecarWhy = $derived(sidecarProblem(opened, doc));
  // svelte-ignore state_referenced_locally
  let kind = $state<SaveKind>(initial === 'sidecar' && !sidecarProblem(opened, doc) ? 'sidecar' : 'cbz');
  const errors = $derived(issues.filter((i) => i.level === 'error').length);
  const warnings = $derived(issues.length - errors);
  const direct = canWriteFiles();
  const cbzName = $derived(opened.cbzEntries ? opened.fileName : suggestedName(opened, 'cbz'));
  /** Lo que se escribiría junto al CBZ: el manifiesto y los paquetes de traducción. */
  const side = $derived(sidecarWhy ? undefined : sidecarSet(doc, extras, opened, pack));
  const folder = canPickFolder();

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && !saving) { e.preventDefault(); e.stopPropagation(); onclose(); }
  }
</script>

<svelte:window {onkeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="bg" onclick={() => { if (!saving) onclose(); }}>
  <div class="dialog card appear" role="dialog" aria-modal="true" aria-labelledby="save-title" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <h2 id="save-title">Guardar</h2>

    <div class="options" role="radiogroup" aria-label="Qué guardar">
      <button class="option" role="radio" aria-checked={kind === 'cbz'} disabled={!!saving} onclick={() => (kind = 'cbz')}>
        <span class="dot" aria-hidden="true"></span>
        <span class="text">
          <strong>Cómic completo <span class="ext">.cbz</span></strong>
          <span class="small muted">Imágenes, koma.json y ComicInfo.xml en un solo archivo. Lo abre cualquier lector de CBZ; los que conocen Koma, además, van viñeta a viñeta. Las imágenes se copian tal cual, sin perder calidad.</span>
        </span>
      </button>
      <button class="option" role="radio" aria-checked={kind === 'sidecar'} disabled={!!sidecarWhy || !!saving} onclick={() => (kind = 'sidecar')}>
        <span class="dot" aria-hidden="true"></span>
        <span class="text">
          <strong>Solo los datos <span class="ext">.koma.json</span></strong>
          {#if sidecarWhy}
            <span class="small muted">No disponible: {sidecarWhy}</span>
          {:else}
            <span class="small muted">Archivos pequeños para dejar junto a «{cbzName}», sin duplicar las imágenes. El CBZ no se modifica.{side && side.files.length > 1 ? ` Las traducciones nuevas o cambiadas van en su propio archivo.` : ''}</span>
          {/if}
        </span>
      </button>
    </div>

    {#if errors}
      <div class="status error">
        <strong>{errors} error{errors === 1 ? '' : 'es'}</strong>
        <span class="small">Se puede guardar, pero el archivo no sería válido y otros programas podrían leerlo mal.</span>
        <button class="link" onclick={onproblems}>Ver los problemas</button>
      </div>
    {:else if warnings}
      <div class="status warn">
        <strong>Válido, con {warnings} aviso{warnings === 1 ? '' : 's'}</strong>
        <button class="link" onclick={onproblems}>Ver</button>
      </div>
    {:else}
      <div class="status ok"><strong>✓ Válido</strong> <span class="small">Cumple la especificación Koma 0.1.</span></div>
    {/if}

    <p class="small muted where">
      {#if kind === 'sidecar' && side}
        {#if folder}
          Elegirás la carpeta donde está «{cbzName}» y se guardará ahí:
        {:else}
          Se descargarán; ponlos junto a «{cbzName}» sin cambiarles el nombre, para que los lectores los encuentren:
        {/if}
        <span class="files">{#each side.files as f (f.name)}<code>{f.name}</code>{/each}</span>
      {:else if direct}
        Elegirás dónde guardarlo. Si eliges el mismo archivo que abriste, se sustituye solo cuando el nuevo está escrito entero.
      {:else}
        Tu navegador lo descargará como <b>{suggestedName(opened, kind)}</b>.
      {/if}
    </p>

    {#if error}<p class="small err" role="alert">{error}</p>{/if}

    {#if saving}
      <div class="progress" role="status">
        <span class="small">Guardando… {saving.done} de {saving.total}</span>
        <div class="track"><div class="fill" style:width="{saving.total ? (saving.done / saving.total) * 100 : 100}%"></div></div>
      </div>
    {:else}
      <footer>
        <button class="btn ghost" onclick={onclose}>Cancelar</button>
        <button class="btn primary" onclick={() => onsave(kind)}>{errors ? 'Guardar de todos modos' : direct ? 'Guardar…' : 'Descargar'}</button>
      </footer>
    {/if}
  </div>
</div>

<style>
  .bg { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: rgb(0 0 0 / 0.38); padding: 16px; }
  .dialog { width: min(540px, 100%); max-height: 90vh; overflow: auto; padding: 22px 24px; display: grid; gap: 16px; }
  h2 { margin: 0; }
  .options { display: grid; gap: 8px; }
  .option { display: flex; gap: 12px; align-items: flex-start; padding: 14px; border: 1.5px solid var(--line); border-radius: var(--r); background: var(--surface); color: inherit; font: inherit; text-align: left; cursor: pointer; transition: border-color var(--t), background var(--t); }
  .option:hover:not(:disabled) { border-color: var(--ink-2); }
  .option[aria-checked="true"] { border-color: var(--accent); background: var(--accent-soft); }
  .option:disabled { opacity: 0.6; cursor: default; }
  .dot { width: 18px; height: 18px; flex: none; margin-top: 2px; border-radius: 50%; border: 2px solid var(--line); background: var(--surface); }
  .option[aria-checked="true"] .dot { border: 5px solid var(--accent); }
  .text { display: grid; gap: 4px; }
  .ext { font-weight: 600; color: var(--ink-2); font-size: 13px; }
  .status { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; padding: 10px 14px; border-radius: var(--r-sm); }
  .status.ok { background: color-mix(in srgb, #2e9d5b 14%, transparent); }
  .status.warn { background: color-mix(in srgb, #d08a12 16%, transparent); }
  .status.error { background: var(--accent-soft); }
  .link { border: 0; background: none; padding: 0; color: inherit; font: inherit; font-size: 14px; font-weight: 700; text-decoration: underline; cursor: pointer; }
  .where { margin: 0; }
  .files { display: grid; gap: 2px; margin-top: 6px; }
  .files code { font-size: 12px; overflow-wrap: anywhere; }
  .err { margin: 0; color: var(--accent); font-weight: 600; }
  footer { display: flex; justify-content: flex-end; gap: 8px; }
  .progress { display: grid; gap: 6px; }
  .track { height: 8px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .fill { height: 100%; background: var(--accent); transition: width var(--t); }
</style>
