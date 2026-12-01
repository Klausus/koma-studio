<script lang="ts">
  import type { EditorState } from '../../lib/editor.svelte.ts';
  import { COMMON_LANGS, langName } from '../../lib/labels.ts';

  let { ed, onclose, preset }: { ed: EditorState; onclose: () => void; preset?: 'image' } = $props();

  const SOURCES = [
    { id: 'original', label: 'Original', hint: 'El texto de creación, en su idioma' },
    { id: 'human', label: 'Traducción', hint: 'Hecha por una persona' },
    { id: 'machine', label: 'Automática', hint: 'Hecha con un traductor automático' },
  ] as const;

  const hasImage = $derived(ed.refs.some((r) => r.lettering === 'image'));
  // svelte-ignore state_referenced_locally
  let adding = $state(!ed.refs.length || preset === 'image');
  let newLang = $state(navigator.language || 'es-ES');
  let newLabel = $state('');
  // svelte-ignore state_referenced_locally
  let newKind = $state<'text' | 'image'>(preset === 'image' ? 'image' : 'text');

  function add() {
    if (!newLang.trim()) return;
    ed.addTranslation({ lang: newLang.trim(), label: newLabel.trim() || undefined, lettering: newKind });
    adding = false;
    newLabel = '';
  }
  function remove(id: string) {
    const n = ed.coverage(id).done;
    if (n && !confirm(`Esta traducción tiene ${n} texto${n === 1 ? '' : 's'}. ¿Quitarla? (Se puede deshacer)`)) return;
    ed.removeTranslation(id);
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onclose(); }
  }
</script>

<svelte:window {onkeydown} />
<datalist id="langs">{#each COMMON_LANGS as l}<option value={l}>{langName(l)}</option>{/each}</datalist>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="bg" onclick={onclose}>
  <div class="dialog card appear" role="dialog" aria-modal="true" aria-labelledby="langs-title" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <header>
      <h2 id="langs-title">Idiomas y traducciones</h2>
      <button class="btn small ghost" onclick={onclose}>Cerrar</button>
    </header>
    <p class="small muted intro">Cada traducción es un juego completo de textos con su procedencia. Puede haber varias del mismo idioma, por ejemplo de dos editoriales. La que está rotulada en las imágenes se marca como tal: su texto sirve para buscar, leer en voz alta y traducir.</p>

    {#each ed.refs as r (r.id)}
      {@const f = ed.files[r.id]}
      {@const cov = ed.coverage(r.id)}
      <article class="tr" class:on={r.id === ed.active}>
        <div class="tr-head">
          <strong>{langName(r.lang)}</strong>
          <span class="badge" class:img={r.lettering === 'image'}>{r.lettering === 'image' ? 'En la imagen' : 'Se pinta encima'}</span>
          <span class="small muted grow">{f ? `${cov.done} de ${cov.total} textos` : 'Sin transcribir todavía'}</span>
          {#if r.id !== ed.active}<button class="btn small" onclick={() => (ed.active = r.id)}>Escribir en esta</button>{:else}<span class="small current">Escribes en esta</span>{/if}
        </div>
        <div class="fields">
          <label><span class="small muted">Idioma</span>
            <input class="input" list="langs" value={r.lang} onchange={(e) => ed.updateTranslation(r.id, { lang: e.currentTarget.value })} /></label>
          <label><span class="small muted">Nombre</span>
            <input class="input" placeholder={r.lettering === 'image' ? 'Edición original' : 'Editorial X (2005), Fansub Y…'} value={r.label ?? ''} onchange={(e) => ed.updateTranslation(r.id, { label: e.currentTarget.value })} /></label>
          {#if f}
            <label><span class="small muted">Procedencia</span>
              <select class="input" value={f.source?.type ?? 'human'} onchange={(e) => ed.updateTranslation(r.id, { source: { ...(f.source ?? {}), type: e.currentTarget.value as 'human' } })}>
                {#each SOURCES as s (s.id)}<option value={s.id} title={s.hint}>{s.label}</option>{/each}
              </select></label>
            {#if f.source?.type !== 'original'}
              <label><span class="small muted">Traducida de</span>
                <select class="input" value={f.source?.from ?? ''} onchange={(e) => ed.updateTranslation(r.id, { source: { ...(f.source ?? { type: 'human' }), from: e.currentTarget.value } })}>
                  <option value="">Sin indicar</option>
                  {#each ed.refs.filter((x) => x.id !== r.id) as x (x.id)}<option value={x.id}>{langName(x.lang)}{x.label ? ` · ${x.label}` : ''}</option>{/each}
                </select></label>
            {/if}
            <label><span class="small muted">{f.source?.type === 'machine' || f.source?.type === 'original' ? 'Herramienta' : 'Por'}</span>
              {#if f.source?.type === 'machine' || f.source?.type === 'original'}
                <input class="input" placeholder={f.source?.type === 'machine' ? 'Motor y versión' : 'OCR usado, si lo hubo'} value={f.source?.tool ?? ''} onchange={(e) => ed.updateTranslation(r.id, { source: { ...(f.source ?? { type: 'machine' }), tool: e.currentTarget.value } })} />
              {:else}
                <input class="input" placeholder="Traductor o equipo" value={f.source?.by ?? ''} onchange={(e) => ed.updateTranslation(r.id, { source: { ...(f.source ?? { type: 'human' }), by: e.currentTarget.value } })} />
              {/if}</label>
            <label><span class="small muted">Editorial</span>
              <input class="input" value={f.source?.publisher ?? ''} onchange={(e) => ed.updateTranslation(r.id, { source: { ...(f.source ?? { type: 'human' }), publisher: e.currentTarget.value } })} /></label>
            <label><span class="small muted">Edición</span>
              <input class="input" placeholder="Primera edición, kanzenban…" value={f.source?.edition ?? ''} onchange={(e) => ed.updateTranslation(r.id, { source: { ...(f.source ?? { type: 'human' }), edition: e.currentTarget.value } })} /></label>
            <label><span class="small muted">Fecha</span>
              <input class="input" placeholder="AAAA o AAAA-MM-DD" value={f.source?.date ?? ''} onchange={(e) => ed.updateTranslation(r.id, { source: { ...(f.source ?? { type: 'human' }), date: e.currentTarget.value } })} /></label>
            <label><span class="small muted">Escritura</span>
              <select class="input" value={f.writingMode ?? 'horizontal-tb'} onchange={(e) => ed.updateTranslation(r.id, { writingMode: e.currentTarget.value as 'vertical-rl' })}>
                <option value="horizontal-tb">Horizontal</option><option value="vertical-rl">Vertical (japonés, chino)</option>
              </select></label>
          {/if}
        </div>
        <footer><button class="btn small ghost danger" onclick={() => remove(r.id)}>Quitar</button></footer>
      </article>
    {/each}

    {#if adding}
      <article class="tr add">
        <strong>Nueva traducción</strong>
        <div class="fields">
          <label><span class="small muted">Idioma</span><input class="input" list="langs" bind:value={newLang} /></label>
          <label><span class="small muted">Nombre</span><input class="input" placeholder="Editorial X (2005), Fansub Y…" bind:value={newLabel} /></label>
          {#if !hasImage}
            <label class="wide"><span class="small muted">¿Qué es?</span>
              <select class="input" bind:value={newKind}>
                <option value="text">Una traducción que se pinta sobre las imágenes</option>
                <option value="image">El texto que ya está rotulado en las imágenes (transcripción)</option>
              </select></label>
          {/if}
        </div>
        <footer>
          {#if ed.refs.length}<button class="btn small ghost" onclick={() => (adding = false)}>Cancelar</button>{/if}
          <button class="btn small primary" onclick={add} disabled={!newLang.trim()}>Añadir</button>
        </footer>
      </article>
    {:else}
      <button class="btn add-btn" onclick={() => { newKind = 'text'; adding = true; }}>＋ Añadir traducción</button>
    {/if}
  </div>
</div>

<style>
  .bg { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: rgb(0 0 0 / 0.38); padding: 16px; }
  .dialog { width: min(680px, 100%); max-height: 90vh; overflow: auto; padding: 20px 22px; display: grid; gap: 14px; }
  header { display: flex; justify-content: space-between; align-items: center; }
  h2 { margin: 0; }
  .intro { margin: 0; line-height: 1.45; }
  .tr { display: grid; gap: 10px; padding: 14px; border: 1px solid var(--line); border-radius: var(--r); }
  .tr.on { border-color: var(--info); box-shadow: 0 0 0 1px var(--info); }
  .tr-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .grow { flex: 1; }
  .badge { padding: 1px 8px; border-radius: 999px; font-size: 12px; font-weight: 700; background: var(--info-soft); color: var(--info); }
  .badge.img { background: var(--accent-soft); color: var(--accent); }
  .current { color: var(--info); font-weight: 700; }
  .fields { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px 10px; }
  .fields label { display: grid; gap: 3px; }
  .fields .wide { grid-column: 1 / -1; }
  footer { display: flex; justify-content: flex-end; gap: 6px; }
  .danger:hover { color: var(--accent); }
  .add-btn { justify-self: start; }
</style>
