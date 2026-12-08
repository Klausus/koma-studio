<script lang="ts">
  // Preparación automática al terminar el asistente: qué hacer en todo el cómic (viñetas, textos, OCR,
  // profundidad), con el tiempo aproximado de cada cosa y del total, y después el progreso. También se
  // puede ir al editor sin hacer nada.
  import { packSize, type OcrPack } from '../../lib/ocr/packs.ts';
  import { mb } from '../../lib/ocr/format.ts';
  import { ocr } from '../../lib/ocr/install.svelte.ts';
  import { duration, TASK_ORDER, type PrepareTask, type StepState, type TaskInfo } from '../../lib/prepare.svelte.ts';

  let { tasks, running, steps, job, installing, onstart, onskip, onstop }: {
    tasks: TaskInfo[]; running: boolean; steps: StepState[];
    job?: { done: number; total: number; title?: string }; installing: boolean;
    onstart: (sel: PrepareTask[]) => void; onskip: () => void; onstop: () => void;
  } = $props();

  // Lo marcado al empezar (lo recomendado que se puede hacer); después lo cambia quien lo usa.
  // svelte-ignore state_referenced_locally
  let chosen = $state(new Set(tasks.filter((t) => t.recommended && !t.unavailable).map((t) => t.id)));
  /** El OCR lee los textos marcados: en las páginas que aún no tienen, hace falta detectarlos antes. */
  const needsTexts = $derived(chosen.has('ocr') && !!tasks.find((t) => t.id === 'texts' && t.pages > 0 && !t.unavailable));
  const selected = $derived(TASK_ORDER.filter((id) => chosen.has(id) || (id === 'texts' && needsTexts)));
  const total = $derived(selected.reduce((n, id) => n + (tasks.find((t) => t.id === id)?.estimate.ms ?? 0), 0));
  const installs = $derived([...new Map(selected.flatMap((id) => tasks.find((t) => t.id === id)!.needs).filter((p) => !ocr.installed[p.id]).map((p) => [p.id, p])).values()]);
  const installSize = $derived(installs.reduce((n, p) => n + packSize(p), 0));
  const anyMeasured = $derived(tasks.some((t) => t.estimate.measured));

  function toggle(id: PrepareTask) {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id); else next.add(id);
    chosen = next;
  }

  // Progreso total: lo terminado según su estimación y, de la tarea en curso, su parte hecha.
  const overall = $derived.by(() => {
    const est = (id: PrepareTask) => Math.max(1, tasks.find((t) => t.id === id)?.estimate.ms ?? 1);
    const all = steps.reduce((n, s) => n + est(s.id), 0);
    let done = 0;
    for (const s of steps) {
      if (s.status === 'done' || s.status === 'stopped' || s.status === 'error') done += est(s.id);
      else if (s.status === 'running' && job?.total) done += est(s.id) * Math.min(1, job.done / job.total);
    }
    return all ? done / all : 0;
  });
  const label = (id: PrepareTask) => tasks.find((t) => t.id === id)?.label ?? id;
</script>

<div class="screen" role="dialog" aria-modal="true" aria-labelledby="prep-title">
  <div class="card appear">
    {#if !running}
      <h2 id="prep-title">¿Preparamos las páginas automáticamente?</h2>
      <p class="muted">Koma Studio puede hacer el primer trabajo en todo el cómic mientras esperas: buscar las viñetas, los bocadillos, leer su texto y calcular la profundidad. Después lo revisas en el editor; todo se puede deshacer.</p>
      <ul class="tasks">
        {#each tasks as t (t.id)}
          {@const forced = t.id === 'texts' && needsTexts && !chosen.has('texts')}
          <li class:off={!!t.unavailable}>
            <label>
              <input type="checkbox" checked={chosen.has(t.id) || forced} disabled={!!t.unavailable || forced} onchange={() => toggle(t.id)} />
              <span class="text">
                <strong>{t.label}</strong>
                <span class="small muted">{t.unavailable ?? t.hint}{#if forced} Lo necesita el OCR: hay páginas sin bocadillos marcados.{/if}</span>
                {#if !t.unavailable && t.needs.some((p) => !ocr.installed[p.id])}<span class="small muted">Antes se instala: {t.needs.filter((p) => !ocr.installed[p.id]).map((p) => p.label.toLowerCase()).join(', ')}.</span>{/if}
              </span>
              <span class="est small">
                {#if t.unavailable}—{:else if !t.pages}Ya hecho{:else}≈ {duration(t.estimate.ms)}<br /><span class="muted">{t.pages} pág.</span>{/if}
              </span>
            </label>
          </li>
        {/each}
      </ul>
      <p class="sum">
        {#if selected.length}
          <strong>Total ≈ {duration(total)}</strong>{#if installSize}<span class="muted"> · antes se descargan {mb(installSize)}</span>{/if}
          <span class="small muted">{anyMeasured ? 'Según lo medido en este equipo' : 'Aproximado: se afina con lo que se mida en este equipo'}; depende de cuánto texto y dibujo tenga cada página.</span>
        {:else}
          <span class="muted">Nada marcado: irás directamente al editor.</span>
        {/if}
      </p>
      <footer>
        <button class="btn ghost" onclick={onskip}>Ir al editor sin preparar</button>
        <button class="btn primary" disabled={!selected.length} onclick={() => onstart(selected)}>Preparar{selected.length ? ` (≈ ${duration(total)})` : ''}</button>
      </footer>
    {:else}
      <h2 id="prep-title">Preparando las páginas…</h2>
      <div class="track big" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(overall * 100)}><div class="fill" style:width="{overall * 100}%"></div></div>
      <ol class="steps">
        {#each steps as s (s.id)}
          <li class={s.status}>
            <span class="icon" aria-hidden="true">{s.status === 'done' ? '✓' : s.status === 'running' ? '●' : s.status === 'stopped' ? '■' : s.status === 'error' ? '!' : '○'}</span>
            <span class="grow">
              {label(s.id)}
              {#if s.status === 'running'}
                {#if installing && ocr.busy}<span class="small muted"> · instalando… {mb(ocr.busy.done)} de {mb(ocr.busy.total)}</span>
                {:else if job}<span class="small muted"> · {job.done} de {job.total}</span>{/if}
              {/if}
              {#if s.note}<span class="small muted"> · {s.note}</span>{/if}
            </span>
          </li>
        {/each}
      </ol>
      {#if installing && ocr.busy}
        <p class="small muted">Instalando {ocr.busy.label}…</p>
      {:else if job?.title}
        <p class="small muted">{job.title}</p>
      {/if}
      <footer>
        <span class="small muted grow">Al terminar irás al editor.</span>
        <button class="btn ghost" onclick={onstop}>Parar e ir al editor</button>
      </footer>
    {/if}
  </div>
</div>

<style>
  .screen { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 16px; background: color-mix(in srgb, var(--bg) 82%, transparent); backdrop-filter: blur(3px); }
  .card { width: min(640px, 100%); max-height: calc(100vh - 32px); overflow: auto; padding: 24px; display: grid; gap: 14px; }
  h2 { margin: 0; }
  p { margin: 0; }
  .tasks, .steps { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .tasks li { border: 1px solid var(--line); border-radius: var(--r-sm); }
  .tasks li.off { opacity: 0.6; }
  label { display: flex; gap: 12px; align-items: flex-start; padding: 10px 12px; cursor: pointer; }
  input { margin-top: 3px; flex: none; }
  .text { flex: 1; display: grid; gap: 2px; min-width: 0; }
  .est { flex: none; text-align: right; white-space: nowrap; }
  .sum { display: grid; gap: 2px; }
  footer { display: flex; gap: 8px; align-items: center; justify-content: flex-end; flex-wrap: wrap; }
  .grow { flex: 1; }
  .track { height: 8px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .fill { height: 100%; background: var(--accent); transition: width var(--t); }
  .steps li { display: flex; gap: 10px; align-items: baseline; }
  .steps .icon { width: 1.2em; text-align: center; color: var(--ink-3); }
  .steps .done .icon { color: var(--ok); }
  .steps .running .icon { color: var(--accent); }
  .steps .pending { color: var(--ink-3); }
</style>
