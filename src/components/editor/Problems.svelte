<script lang="ts">
  import type { Manifest } from 'koma-js';
  import { locate, type Issue } from '../../lib/validate.ts';

  let { issues, doc, ongo }: { issues: Issue[]; doc: Manifest; ongo: (page?: number, panel?: string, text?: string) => void } = $props();
  const sorted = $derived([...issues].sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1)));
  const SHOW = 200;
</script>

<section class="problems" aria-label="Problemas">
  {#if !issues.length}
    <div class="ok">
      <strong>✓ Todo correcto</strong>
      <p class="small muted">El cómic cumple la especificación Koma 0.1. Se comprueba solo mientras editas.</p>
    </div>
  {:else}
    <p class="small muted">Se comprueba mientras editas. Pulsa un problema para ir a él.</p>
    <ul>
      {#each sorted.slice(0, SHOW) as issue, i (i)}
        {@const at = locate(issue, doc)}
        <li>
          <button class="item {issue.level}" onclick={() => ongo(at.page, at.panel, at.text)} disabled={at.page === undefined}>
            <span class="lvl" aria-label={issue.level === 'error' ? 'Error' : 'Aviso'}>{issue.level === 'error' ? '!' : 'i'}</span>
            <span class="body">
              <span class="where small">{at.label} <span class="rule">{issue.rule}</span></span>
              <span class="msg small">{issue.message}</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
    {#if issues.length > SHOW}<p class="small muted">Y {issues.length - SHOW} más.</p>{/if}
  {/if}
</section>

<style>
  .problems { display: grid; gap: 10px; align-content: start; }
  .ok { display: grid; gap: 4px; padding: 14px; border-radius: var(--r); background: color-mix(in srgb, #2e9d5b 12%, transparent); }
  .ok p { margin: 0; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  .item { width: 100%; display: flex; gap: 10px; align-items: flex-start; padding: 8px 10px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface); color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .item:hover:not(:disabled) { border-color: var(--ink-2); }
  .item:disabled { cursor: default; }
  .lvl { width: 20px; height: 20px; flex: none; display: grid; place-items: center; border-radius: 50%; font: 800 12px var(--font); color: #fff; background: #d08a12; }
  .error .lvl { background: var(--accent); }
  .body { display: grid; gap: 2px; min-width: 0; }
  .where { font-weight: 700; }
  .rule { font-weight: 600; color: var(--ink-2); font-size: 11px; margin-left: 4px; }
  .msg { overflow-wrap: anywhere; }
</style>
