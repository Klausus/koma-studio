<script lang="ts">
  import type { Draft } from '../../lib/draft.ts';
  import type { Opened } from '../../lib/open.ts';
  import { categoryLabel, genreLabel, langName, roleLabel, UNIT_TYPES } from '../../lib/labels.ts';

  let { d, opened, ongo }: { d: Draft; opened: Opened; ongo: (step: number) => void } = $props();
  const unit = $derived(UNIT_TYPES.find((u) => u.id === d.unitType.value)?.label ?? d.unitType.value);
  const rows = $derived([
    { step: 2, k: 'Obra', v: [d.series.value || '—', d.unitType.value !== 'oneshot' && d.number.value ? `${unit} ${d.number.value}` : unit, d.title.value && `«${d.title.value}»`].filter(Boolean).join(' · ') },
    { step: 1, k: 'Tipo', v: [d.tradition.value && categoryLabel(d.tradition.value), ...d.formats.value.map(categoryLabel)].filter(Boolean).join(', ') || '—' },
    { step: 1, k: 'Lectura', v: `${d.readingDirection.value === 'rtl' ? 'De derecha a izquierda' : 'De izquierda a derecha'} · ${d.layout.value === 'scrolled' ? 'tira vertical' : 'por páginas'}` },
    { step: 3, k: 'Idioma', v: d.lang.value ? langName(d.lang.value) : 'Sin indicar' },
    { step: 4, k: 'Capítulos', v: d.chapters.value.length ? `${d.chapters.value.length}` : 'Ninguno por ahora' },
    { step: 5, k: 'Autoría', v: d.creators.value.map((c) => `${Object.values(c.name)[0]} (${c.roles.map(roleLabel).join(', ').toLowerCase()})`).join('; ') || '—' },
    { step: 5, k: 'Géneros', v: [...d.genres.value.map(genreLabel), d.tags.value].filter(Boolean).join(', ') || '—' },
  ]);
</script>

<h2 tabindex="-1">¡Todo listo!</h2>
<p class="lead muted">Esto es lo que guardaremos con «{opened.name}». Pulsa cualquier línea para cambiarla.</p>

<dl class="summary card">
  {#each rows as r}
    <button class="row" onclick={() => ongo(r.step)}>
      <dt>{r.k}</dt><dd>{r.v}</dd><span class="edit small" aria-hidden="true">Editar</span>
    </button>
  {/each}
</dl>

<p class="next muted">En el editor podrás marcar viñetas y bocadillos, añadir traducciones y guardar el resultado.</p>

<style>
  .lead { margin: 10px 0 20px; font-size: 16px; }
  .summary { margin: 0; padding: 6px; display: grid; }
  .row { display: grid; grid-template-columns: 120px 1fr auto; gap: 16px; align-items: baseline; padding: 12px 14px; border: 0; border-radius: var(--r-sm); background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .row:hover { background: var(--surface-2); }
  .row + .row { border-top: 1px solid var(--line); }
  dt { font-weight: 600; color: var(--ink-2); }
  dd { margin: 0; }
  .edit { color: var(--accent); font-weight: 600; opacity: 0; transition: opacity var(--t); }
  .row:hover .edit, .row:focus-visible .edit { opacity: 1; }
  .next { margin-top: 20px; }
</style>
