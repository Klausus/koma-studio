<script lang="ts">
  import type { InputFile, Shape } from 'koma-js';
  import type { EditorState } from '../../lib/editor.svelte.ts';
  import { bbox } from '../../lib/geometry.ts';
  import { imageUrl } from '../../lib/images.ts';

  let { ed, file, busy, ondetect, ondetectall }: { ed: EditorState; file?: InputFile; busy: boolean; ondetect: () => void; ondetectall: () => void } = $props();

  // Recorte de la página para reconocer cada viñeta de un vistazo.
  let url = $state<string>();
  $effect(() => {
    url = undefined;
    let alive = true;
    imageUrl(file)?.then((u) => { if (alive) url = u; });
    return () => { alive = false; };
  });
  function crop(s: Shape) {
    const b = bbox(s), w = Math.max(b.x1 - b.x0, 1e-3), h = Math.max(b.y1 - b.y0, 1e-3);
    const ratio = (w * (ed.page?.width ?? 1)) / (h * (ed.page?.height ?? 1));
    const [cw, ch] = ratio > 64 / 44 ? [64, 64 / ratio] : [44 * ratio, 44];
    const pos = (a: number, size: number) => (size >= 1 ? 0 : (a / (1 - size)) * 100);
    return `width:${cw}px;height:${ch}px;background-image:url("${url}");background-size:${100 / w}% ${100 / h}%;background-position:${pos(b.x0, w)}% ${pos(b.y0, h)}%`;
  }
  const TYPE = { rect: 'Rectángulo', ellipse: 'Elipse', polygon: 'Polígono' } as const;
  const SHAPES = [
    { id: 'rect', key: 'R', icon: 'M4 5h16v14H4z' },
    { id: 'ellipse', key: 'E', icon: 'M12 5c5 0 8 3 8 7s-3 7-8 7-8-3-8-7 3-7 8-7z' },
    { id: 'polygon', key: 'P', icon: 'M5 6l14-2-2 15-11-3z' },
  ] as const;
  const sel = $derived(ed.selectedPanel);
  const selIndex = $derived(sel ? ed.panels.indexOf(sel) : -1);
  const nVertices = $derived(sel?.shape.type === 'polygon' ? sel.shape.points.length : 0);
  let dragId = $state<string>();
  const empty = $derived(ed.doc.pages.filter((p) => !p.panels?.length).length);
  const scrolled = $derived(ed.doc.metadata?.layout === 'scrolled');
</script>

<section class="list" aria-label="Viñetas de la página">
  <header>
    <h3>Viñetas <span class="count">{ed.panels.length}</span></h3>
    {#if ed.panels.length > 1}
      <button class="btn small ghost" onclick={() => ed.autoOrder()} title="Ordena según el sentido de lectura">↻ Ordenar</button>
    {/if}
  </header>

  {#if sel}
    <div class="sel card appear" aria-label="Viñeta seleccionada">
      <div class="sel-head"><span class="n">{selIndex + 1}</span><strong>Viñeta {selIndex + 1}</strong></div>
      <div class="field">
        <span class="small muted">Forma</span>
        <div class="seg" role="radiogroup" aria-label="Forma de la viñeta">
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
    </div>
  {/if}

  {#if ed.panels.length}
    <p class="small muted">El orden de la lista es el orden de lectura. Arrastra para cambiarlo.</p>
    <ol>
      {#each ed.panels as v, i (v.id)}
        <li
          class:selected={v.id === ed.selected}
          class:dragging={v.id === dragId}
          draggable="true"
          ondragstart={(e) => { dragId = v.id; e.dataTransfer?.setData('text/plain', v.id); }}
          ondragend={() => (dragId = undefined)}
          ondragover={(e) => e.preventDefault()}
          ondrop={(e) => { e.preventDefault(); if (dragId) ed.move(dragId, i); dragId = undefined; }}
        >
          <button class="row" onclick={() => (ed.selected = v.id)} title="{TYPE[v.shape.type]} {i + 1}" aria-label="Viñeta {i + 1} ({TYPE[v.shape.type].toLowerCase()})">
            <span class="n">{i + 1}</span>
            <span class="crop">{#if url}<span style={crop(v.shape)}></span>{/if}</span>
          </button>
          <span class="actions">
            <button class="mini" aria-label="Antes" title="Antes ([)" disabled={i === 0} onclick={() => ed.move(v.id, i - 1)}>↑</button>
            <button class="mini" aria-label="Después" title="Después (])" disabled={i === ed.panels.length - 1} onclick={() => ed.move(v.id, i + 1)}>↓</button>
            <button class="mini danger" aria-label="Borrar" title="Borrar (Supr)" onclick={() => ed.remove(v.id)}>✕</button>
          </span>
        </li>
      {/each}
    </ol>
  {:else}
    <div class="empty">
      <p><strong>Esta página no tiene viñetas.</strong></p>
      <p class="small muted">Detéctalas automáticamente o dibújalas con <kbd>R</kbd> (rectángulo), <kbd>E</kbd> (elipse) o <kbd>P</kbd> (polígono).</p>
      <button class="btn small primary" disabled={busy} onclick={ondetect}>✨ {scrolled ? 'Detectar en la tira' : 'Detectar en esta página'}</button>
    </div>
  {/if}

  {#if !scrolled && empty > 0}
    <footer>
      <button class="btn small" disabled={busy} onclick={ondetectall}>Detectar en {empty === 1 ? 'la página vacía' : `${empty} páginas vacías`}</button>
    </footer>
  {/if}
</section>

<style>
  .list { display: grid; gap: 10px; align-content: start; }
  header { display: flex; align-items: center; justify-content: space-between; }
  h3 { display: flex; gap: 8px; align-items: center; }
  .count { min-width: 22px; padding: 0 7px; border-radius: 999px; background: var(--surface-2); font-size: 12px; text-align: center; }
  ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  li { min-width: 0; display: flex; align-items: center; gap: 4px; border-radius: var(--r-sm); border: 1px solid transparent; }
  li:hover { background: var(--surface-2); }
  li.selected { border-color: var(--accent); background: var(--accent-soft); }
  li.dragging { opacity: 0.4; }
  .row { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 6px 8px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: grab; }
  .n { width: 24px; height: 24px; display: grid; place-items: center; border-radius: 50%; background: var(--accent); color: #fff; font-size: 12px; font-weight: 700; flex: none; }
  .crop { width: 64px; height: 44px; display: grid; place-items: center; flex: none; }
  .crop > span { display: block; border-radius: 4px; background-repeat: no-repeat; box-shadow: 0 0 0 1px var(--line); }
  .actions { display: flex; gap: 2px; padding-right: 4px; opacity: 0.5; transition: opacity var(--t); }
  li:hover .actions, li.selected .actions, li:focus-within .actions { opacity: 1; }
  .mini { width: 26px; height: 26px; border: 0; border-radius: 6px; background: none; color: var(--ink-2); cursor: pointer; font: inherit; }
  .mini:hover:not(:disabled) { background: var(--surface); color: var(--ink); }
  .mini:disabled { opacity: 0.3; }
  .mini.danger:hover { color: var(--accent); }
  .sel { padding: 12px; display: grid; gap: 12px; box-shadow: none; border-color: var(--accent); }
  .sel-head { display: flex; align-items: center; gap: 8px; }
  .field { display: grid; gap: 6px; }
  .seg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; padding: 2px; border-radius: 10px; background: var(--surface-2); }
  .seg button { display: grid; justify-items: center; gap: 2px; padding: 6px 2px; border: 0; border-radius: 8px; background: none; color: var(--ink-2); font: 600 11px var(--font); cursor: pointer; }
  .seg button:hover { color: var(--ink); }
  .seg button[aria-checked="true"] { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgb(0 0 0 / 0.12); }
  .seg svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
  .row-btns { display: flex; gap: 6px; }
  .row-btns .btn { flex: 1; }
  .tip { margin: 0; line-height: 1.45; }
  .empty { display: grid; gap: 8px; padding: 14px; border: 1px dashed var(--line); border-radius: var(--r); }
  .empty .btn { justify-self: start; }
  kbd { padding: 0 5px; border: 1px solid var(--line); border-radius: 4px; font: 600 12px var(--font); background: var(--surface); }
  footer { padding-top: 6px; border-top: 1px solid var(--line); }
</style>
