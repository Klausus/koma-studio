<script lang="ts">
  import type { EditorState, Tool } from '../../lib/editor.svelte.ts';

  let { ed, busy, ondetect, onzoom, onfit, onhelp }: {
    ed: EditorState; busy: boolean; ondetect: () => void; onzoom: (f: number) => void; onfit: () => void; onhelp: () => void;
  } = $props();
  const TOOLS: { id: Tool; label: string; key: string; icon: string }[] = [
    { id: 'select', label: 'Seleccionar y mover', key: 'V', icon: 'M5 3l14 8-6 2-2 6z' },
    { id: 'rect', label: 'Rectángulo', key: 'R', icon: 'M4 5h16v14H4z' },
    { id: 'ellipse', label: 'Elipse', key: 'E', icon: 'M12 5c5 0 8 3 8 7s-3 7-8 7-8-3-8-7 3-7 8-7z' },
    { id: 'polygon', label: 'Polígono (viñetas inclinadas)', key: 'P', icon: 'M5 6l14-2-2 15-11-3z' },
  ];
</script>

<div class="toolbar card" role="toolbar" aria-label="Herramientas">
  {#each TOOLS as t (t.id)}
    <button class="tool" aria-pressed={ed.tool === t.id} title="{t.label} ({t.key})" aria-label={t.label} onclick={() => (ed.tool = t.id)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
      <kbd>{t.key}</kbd>
    </button>
  {/each}
  <span class="sep" aria-hidden="true"></span>
  {#if ed.layer === 'panels'}
    <button class="btn small primary" disabled={busy} onclick={ondetect} title="Detectar viñetas automáticamente (D)">
      ✨ {ed.doc.metadata?.layout === 'scrolled' ? 'Detectar en la tira' : 'Detectar viñetas'}
    </button>
  {:else}
    <button class="btn small primary text" disabled={busy} onclick={ondetect} title="Detectar bocadillos y cartelas automáticamente (D)">✨ Detectar bocadillos</button>
  {/if}
  <span class="sep" aria-hidden="true"></span>
  <button class="tool" disabled={!ed.canUndo} title="Deshacer (Ctrl+Z)" aria-label="Deshacer" onclick={() => ed.undo()}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7H4V2M4 7c3-3 7-4 11-2 4 2 6 7 4 11" class="line" /></svg>
  </button>
  <button class="tool" disabled={!ed.canRedo} title="Rehacer (Ctrl+Mayús+Z)" aria-label="Rehacer" onclick={() => ed.redo()}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 7h5V2M20 7c-3-3-7-4-11-2-4 2-6 7-4 11" class="line" /></svg>
  </button>
  <span class="sep" aria-hidden="true"></span>
  <button class="tool" title="Alejar (−)" aria-label="Alejar" onclick={() => onzoom(1 / 1.25)}>−</button>
  <button class="tool fitbtn" title="Ver la página entera (0)" aria-label="Ver la página entera" onclick={onfit}>⤢</button>
  <button class="tool" title="Acercar (+)" aria-label="Acercar" onclick={() => onzoom(1.25)}>+</button>
  <span class="sep" aria-hidden="true"></span>
  <button class="tool" title="Atajos de teclado (?)" aria-label="Atajos de teclado" onclick={onhelp}>?</button>
</div>

<style>
  .toolbar { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 4px; padding: 6px; border-radius: 14px; max-width: 100%; }
  .tool { position: relative; width: 38px; height: 38px; display: grid; place-items: center; border: 0; border-radius: 10px; background: none; color: var(--ink); font: inherit; font-size: 18px; font-weight: 600; cursor: pointer; transition: background var(--t); }
  .tool:hover:not(:disabled) { background: var(--surface-2); }
  .tool[aria-pressed="true"] { background: var(--ink); color: var(--bg); }
  .tool:disabled { opacity: 0.35; cursor: default; }
  .tool svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
  .tool kbd { position: absolute; right: 2px; bottom: 1px; font: 600 9px var(--font); opacity: 0.55; }
  .btn { white-space: nowrap; }
  .btn.text { background: var(--info); }
  .sep { width: 1px; height: 24px; background: var(--line); margin: 0 4px; }
</style>
