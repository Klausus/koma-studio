<script lang="ts">
  import { untrack } from 'svelte';
  import type { Draft } from '../../lib/draft.ts';
  import type { Opened } from '../../lib/open.ts';
  import { formatName } from '../../lib/labels.ts';
  import PageImage from '../ui/PageImage.svelte';
  import StepIntro from './StepIntro.svelte';
  import StepKind from './StepKind.svelte';
  import StepWork from './StepWork.svelte';
  import StepLanguage from './StepLanguage.svelte';
  import StepChapters from './StepChapters.svelte';
  import StepCredits from './StepCredits.svelte';
  import StepSummary from './StepSummary.svelte';

  let { opened, draft, onfinish, oncancel }: {
    opened: Opened;
    draft: Draft;
    onfinish: (d: Draft, last?: boolean) => void;
    oncancel: () => void;
  } = $props();

  // Copia editable: los pasos la modifican y solo se aplica al terminar.
  let d = $state<Draft>(untrack(() => structuredClone($state.snapshot(draft)) as Draft));
  const STEPS = [
    { id: 'intro', label: 'Inicio' },
    { id: 'kind', label: 'Tipo y lectura' },
    { id: 'work', label: 'La obra' },
    { id: 'lang', label: 'Idioma' },
    { id: 'chapters', label: 'Capítulos' },
    { id: 'credits', label: 'Créditos' },
    { id: 'summary', label: 'Listo' },
  ] as const;
  let step = $state(0);
  let content: HTMLElement;

  const cover = $derived(opened.files.find((f) => f.name === opened.manifest.pages[0]?.image));
  const isLast = $derived(step === STEPS.length - 1);

  function go(n: number) {
    step = Math.max(0, Math.min(STEPS.length - 1, n));
    // Lleva el foco al título del paso (lectores de pantalla y teclado).
    queueMicrotask(() => content?.querySelector<HTMLElement>('h2')?.focus());
  }
  const next = () => (isLast ? onfinish($state.snapshot(d) as Draft, true) : go(step + 1));

  function onkeydown(e: KeyboardEvent) {
    const t = e.target as HTMLElement;
    if (e.key === 'Enter' && !e.shiftKey && t.tagName !== 'TEXTAREA' && t.tagName !== 'BUTTON' && t.tagName !== 'SELECT') {
      e.preventDefault();
      next();
    }
  }
</script>

<svelte:window {onkeydown} />

<div class="wizard">
  <aside class="side">
    <div class="cover card">
      <PageImage file={cover} alt="Portada" />
    </div>
    <div class="meta">
      <h3 title={opened.fileName}>{opened.name}</h3>
      <p class="small muted">{opened.manifest.pages.length} páginas · {formatName(opened.fileName, !/\.\w+$/.test(opened.fileName))}{opened.isKoma ? ' · Koma' : ''}</p>
    </div>
  </aside>

  <section class="main">
    <nav class="progress" aria-label="Pasos">
      {#each STEPS as s, i (s.id)}
        <button
          class="dot"
          class:done={i < step}
          class:current={i === step}
          aria-current={i === step ? 'step' : undefined}
          onclick={() => go(i)}
        >
          <span class="n">{i < step ? '✓' : i + 1}</span>
          <span class="t">{s.label}</span>
        </button>
      {/each}
    </nav>

    <div class="content" bind:this={content}>
      {#key step}
        <div class="appear">
          {#if STEPS[step].id === 'intro'}
            <StepIntro {opened} {d} />
          {:else if STEPS[step].id === 'kind'}
            <StepKind {opened} bind:d />
          {:else if STEPS[step].id === 'work'}
            <StepWork bind:d />
          {:else if STEPS[step].id === 'lang'}
            <StepLanguage bind:d />
          {:else if STEPS[step].id === 'chapters'}
            <StepChapters {opened} bind:d />
          {:else if STEPS[step].id === 'credits'}
            <StepCredits bind:d />
          {:else}
            <StepSummary {d} {opened} ongo={go} />
          {/if}
        </div>
      {/key}
    </div>

    <footer class="nav">
      <button class="btn ghost" onclick={() => (step === 0 ? oncancel() : go(step - 1))}>
        {step === 0 ? 'Cerrar' : 'Atrás'}
      </button>
      <div class="spacer"></div>
      {#if !isLast}
        <button class="btn ghost" onclick={() => onfinish($state.snapshot(d) as Draft)}>Saltar al editor</button>
      {/if}
      <button class="btn primary" onclick={next}>
        {step === 0 ? 'Revisar los datos' : isLast ? 'Abrir el editor' : 'Siguiente'}
        <span aria-hidden="true">→</span>
      </button>
    </footer>
  </section>
</div>

<style>
  .wizard { display: grid; grid-template-columns: 280px 1fr; gap: 40px; max-width: 1100px; margin: 0 auto; padding: 40px 24px; min-height: 100vh; }
  .side { position: sticky; top: 40px; align-self: start; display: grid; gap: 14px; }
  .cover { aspect-ratio: 2 / 3; overflow: hidden; padding: 0; background: var(--surface-2); }
  .meta h3 { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .main { display: grid; grid-template-rows: auto 1fr auto; gap: 28px; min-width: 0; }
  .progress { display: flex; gap: 4px; overflow-x: auto; padding-bottom: 4px; }
  .dot { flex: 1; min-width: 92px; display: grid; justify-items: start; gap: 6px; padding: 8px 6px 0; border: 0; border-top: 3px solid var(--line); background: none; color: var(--ink-3); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
  .dot .n { font-weight: 700; }
  .dot.done { border-top-color: var(--ink-2); color: var(--ink-2); }
  .dot.current { border-top-color: var(--accent); color: var(--ink); font-weight: 600; }
  .content { min-height: 380px; padding-bottom: 12px; }
  .content :global(h2) { outline: none; }
  .nav { display: flex; align-items: center; gap: 10px; padding-top: 20px; border-top: 1px solid var(--line); position: sticky; bottom: 0; background: var(--bg); padding-bottom: 16px; }
  .spacer { flex: 1; }
  @media (max-width: 820px) {
    .wizard { grid-template-columns: 1fr; gap: 20px; padding: 20px 16px; }
    .side { position: static; grid-template-columns: 88px 1fr; align-items: center; }
    .progress .t { display: none; }
    .dot { min-width: 36px; }
  }
</style>
