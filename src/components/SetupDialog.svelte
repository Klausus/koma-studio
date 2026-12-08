<script lang="ts">
  // Asistente de complementos: lo que falta por instalar para trabajar sin conexión, por grupos, con lo
  // recomendado marcado. Lo instalado sale marcado y no se puede cambiar. Se puede cerrar sin instalar,
  // instalar lo marcado o no volver a preguntar al abrir la aplicación.
  import { installPacks, ocr } from '../lib/ocr/install.svelte.ts';
  import { packSize } from '../lib/ocr/packs.ts';
  import { mb } from '../lib/ocr/format.ts';
  import { setDictEnabled } from '../lib/ocr/lexicon.svelte.ts';
  import { isGroupDone, loadSetup, neverAsk, pendingGroups, recommendedNow, setup, toInstall, type SetupItem } from '../lib/setup.svelte.ts';

  let { onclose }: { onclose: () => void } = $props();

  const isInstalled = (i: SetupItem) => !!ocr.installed[i.pack.id];
  let chosen = $state(new Set(setup.items.filter(recommendedNow).map((i) => i.pack.id)));
  const groups = $derived([...new Set(setup.items.map((i) => i.group))].map((g) => ({ name: g, items: setup.items.filter((i) => i.group === g) })));
  const list = $derived(toInstall(chosen));
  const total = $derived(list.reduce((n, p) => n + packSize(p), 0));
  const left = $derived(setup.items.filter((i) => !isInstalled(i)));

  /** Lo que se instala porque lo necesita algo marcado (se ve marcado y bloqueado). */
  const neededBy = (i: SetupItem) => !isInstalled(i) && !chosen.has(i.pack.id) ? setup.items.find((o) => chosen.has(o.pack.id) && o.needs.some((n) => n.id === i.pack.id))?.pack.label : undefined;

  function toggle(i: SetupItem) {
    const next = new Set(chosen);
    if (next.has(i.pack.id)) next.delete(i.pack.id); else next.add(i.pack.id);
    chosen = next;
  }
  const markRecommended = () => { chosen = new Set(setup.items.filter(recommendedNow).map((i) => i.pack.id)); };
  const markAll = () => { chosen = new Set(left.map((i) => i.pack.id)); };
  const markNone = () => { chosen = new Set(); };

  async function install() {
    const packs = list;
    if (!packs.length) return;
    try {
      await installPacks(packs);
      // Los diccionarios no sirven si la revisión está apagada: instalarlos la enciende.
      if (packs.some((p) => p.id.startsWith('dict-'))) setDictEnabled(true);
      await loadSetup();
      // Instalado: se cierra (si algo falla, se queda abierto con el error).
      onclose();
    } catch { /* el error se ve abajo */ }
  }
  function never() { neverAsk(); onclose(); }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && !ocr.busy) { e.preventDefault(); e.stopPropagation(); onclose(); }
  }
</script>

<svelte:window {onkeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="bg" onclick={() => { if (!ocr.busy) onclose(); }}>
  <div class="dialog card appear" role="dialog" aria-modal="true" aria-labelledby="setup-title" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <header>
      <h2 id="setup-title">Complementos para trabajar en tu equipo</h2>
      <button class="btn small ghost" disabled={!!ocr.busy} onclick={onclose} aria-label="Cerrar">Cerrar</button>
    </header>
    <p class="small muted intro">
      {#if pendingGroups().length}Falta{pendingGroups().length === 1 ? '' : 'n'} por instalar: {pendingGroups().map((g) => g.name.replace(/ \(.*\)$/, '').toLowerCase()).join(', ')}. Se descargan una vez de la propia aplicación y después funcionan sin conexión; nada de tus cómics sale de tu equipo. Lo recomendado ya está marcado; lo demás es opcional (otros alfabetos, por ejemplo).{:else if left.length}Tienes lo necesario. Puedes instalar más si quieres (otros alfabetos, por ejemplo).{:else}Está todo instalado.{/if}
    </p>

    {#if left.length}
      <div class="bulk">
        <button class="btn small ghost" disabled={!!ocr.busy} onclick={markRecommended}>Marcar recomendados</button>
        <button class="btn small ghost" disabled={!!ocr.busy} onclick={markAll}>Marcar todos</button>
        <button class="btn small ghost" disabled={!!ocr.busy} onclick={markNone}>Desmarcar todos</button>
      </div>
    {/if}

    <div class="groups">
      {#each groups as g (g.name)}
        <section>
          <h3>{g.name}{#if isGroupDone(g.name)}<span class="done">✓ Listo</span>{/if}</h3>
          <ul>
            {#each g.items as i (i.pack.id)}
              {@const inst = isInstalled(i)}
              {@const by = neededBy(i)}
              <li class:inst>
                <label>
                  <input type="checkbox" checked={inst || chosen.has(i.pack.id) || !!by} disabled={inst || !!by || !!ocr.busy} onchange={() => toggle(i)} />
                  <span class="text">
                    <span class="name"><strong>{i.pack.label}</strong>{#if recommendedNow(i)}<span class="tag">Recomendado</span>{/if}</span>
                    <span class="small muted">{i.pack.hint}{#if i.note} {i.note}{/if}</span>
                    {#if by}<span class="small muted">Lo necesita «{by}».</span>{/if}
                  </span>
                  <span class="size small muted">{inst ? '✓ Instalado' : mb(packSize(i.pack))}</span>
                </label>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    </div>

    {#if ocr.busy}
      <div class="progress" role="status">
        <span class="small">Instalando {ocr.busy.label}… {mb(ocr.busy.done)} de {mb(ocr.busy.total)}</span>
        <div class="track"><div class="fill" style:width="{(ocr.busy.done / ocr.busy.total) * 100}%"></div></div>
      </div>
    {:else if ocr.error}
      <p class="small err" role="alert">{ocr.error}</p>
    {/if}

    <footer>
      {#if !setup.never}<button class="btn ghost small" disabled={!!ocr.busy} onclick={never}>No volver a preguntar</button>{/if}
      <span class="grow"></span>
      <button class="btn ghost" disabled={!!ocr.busy} onclick={onclose}>{left.length ? 'Ahora no' : 'Cerrar'}</button>
      {#if left.length}
        <button class="btn primary" disabled={!!ocr.busy || !list.length} onclick={install}>Instalar{list.length ? ` (${mb(total)})` : ''}</button>
      {/if}
    </footer>
  </div>
</div>

<style>
  .bg { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; padding: 16px; background: rgba(0, 0, 0, 0.35); }
  .dialog { width: min(720px, 100%); max-height: calc(100vh - 32px); display: flex; flex-direction: column; gap: 12px; padding: 20px 22px; }
  header { display: flex; align-items: center; gap: 12px; }
  header h2 { flex: 1; margin: 0; font-size: 1.25rem; }
  .intro { margin: 0; }
  .bulk { display: flex; flex-wrap: wrap; gap: 6px; }
  .groups { overflow: auto; display: grid; gap: 14px; padding-right: 4px; }
  h3 { margin: 0 0 6px; font-size: 0.95rem; display: flex; gap: 8px; align-items: baseline; }
  .done { font-size: 0.8rem; font-weight: 600; color: var(--ok, #2a7); }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  li { border: 1px solid var(--line); border-radius: var(--r-sm); }
  li.inst { background: var(--surface-2); }
  label { display: flex; align-items: flex-start; gap: 10px; padding: 8px 12px; cursor: pointer; }
  li.inst label { cursor: default; }
  input { margin-top: 3px; flex: none; }
  .text { flex: 1; display: grid; gap: 2px; min-width: 0; }
  .name { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .tag { font-size: 0.72rem; padding: 1px 7px; border-radius: 999px; background: var(--info-soft, color-mix(in srgb, var(--info) 15%, transparent)); color: var(--ink); }
  .size { flex: none; white-space: nowrap; }
  .progress { display: grid; gap: 6px; }
  .track { height: 6px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .fill { height: 100%; background: var(--info); transition: width var(--t); }
  .err { color: var(--warn); margin: 0; }
  footer { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .grow { flex: 1; }
</style>
