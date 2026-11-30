<script lang="ts">
  // Tipo de forma y vértices del elemento seleccionado (viñeta o región de texto).
  import type { EditorState } from '../../lib/editor.svelte.ts';

  let { ed, noun = 'viñeta' }: { ed: EditorState; noun?: string } = $props();
  const TYPE = { rect: 'Rectángulo', ellipse: 'Elipse', polygon: 'Polígono' } as const;
  const SHAPES = [
    { id: 'rect', key: 'R', icon: 'M4 5h16v14H4z' },
    { id: 'ellipse', key: 'E', icon: 'M12 5c5 0 8 3 8 7s-3 7-8 7-8-3-8-7 3-7 8-7z' },
    { id: 'polygon', key: 'P', icon: 'M5 6l14-2-2 15-11-3z' },
  ] as const;
  const sel = $derived(ed.selectedItem);
  const nVertices = $derived(sel?.shape.type === 'polygon' ? sel.shape.points.length : 0);
</script>

{#if sel}
  <div class="field">
    <span class="small muted">Forma</span>
    <div class="seg" role="radiogroup" aria-label="Forma de la {noun}">
      {#each SHAPES as t (t.id)}
        <button role="radio" aria-checked={sel.shape.type === t.id} title="Convertir en {TYPE[t.id].toLowerCase()} (Mayús+{t.key})" onclick={() => ed.setType(t.id)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>{TYPE[t.id]}
        </button>
      {/each}
    </div>
  </div>
  {#if sel.shape.type === 'polygon'}
    <div class="field">
      <span class="small muted">{nVertices} vértices</span>
      <div class="row-btns">
        <button class="btn small" onclick={() => ed.addVertex()} title="Añade un vértice en el lado más largo">+ Añadir</button>
        <button class="btn small" disabled={ed.vertex === undefined || nVertices <= 3} onclick={() => ed.removeVertex()}
          title={nVertices <= 3 ? 'Un polígono necesita al menos 3 vértices' : ed.vertex === undefined ? 'Elige antes un vértice en la página' : 'Quitar el vértice elegido (Supr)'}>− Quitar</button>
      </div>
      <p class="tip small muted">Tira del <b>+</b> de un lado para añadir un vértice ahí. Pulsa un vértice para elegirlo y quítalo con <kbd>Supr</kbd> o <kbd>Alt</kbd>+clic.</p>
    </div>
  {:else}
    <p class="tip small muted">¿No encaja? Conviértela en polígono y ajusta sus esquinas.</p>
  {/if}
{/if}

<style>
  .field { display: grid; gap: 6px; }
  .seg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; padding: 2px; border-radius: 10px; background: var(--surface-2); }
  .seg button { display: grid; justify-items: center; gap: 2px; padding: 6px 2px; border: 0; border-radius: 8px; background: none; color: var(--ink-2); font: 600 11px var(--font); cursor: pointer; }
  .seg button:hover { color: var(--ink); }
  .seg button[aria-checked="true"] { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgb(0 0 0 / 0.12); }
  .seg svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
  .row-btns { display: flex; gap: 6px; }
  .row-btns .btn { flex: 1; }
  .tip { margin: 0; line-height: 1.45; }
  kbd { padding: 0 5px; border: 1px solid var(--line); border-radius: 4px; font: 600 12px var(--font); background: var(--surface); }
</style>
