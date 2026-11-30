<script lang="ts">
  import type { InputFile } from 'koma-js';
  import { imageUrl } from '../../lib/images.ts';

  let { file, alt = '', fit = 'contain' }: { file?: InputFile; alt?: string; fit?: 'contain' | 'cover' } = $props();
  let url = $state<string>();
  $effect(() => {
    url = undefined;
    const p = imageUrl(file);
    let alive = true;
    p?.then((u) => { if (alive) url = u; });
    return () => { alive = false; };
  });
</script>

{#if url}
  <img src={url} {alt} style:object-fit={fit} draggable="false" />
{:else}
  <div class="placeholder" aria-hidden="true"></div>
{/if}

<style>
  img, .placeholder { width: 100%; height: 100%; display: block; object-position: top; }
  .placeholder { background: linear-gradient(110deg, var(--surface-2) 30%, var(--line) 50%, var(--surface-2) 70%); background-size: 200% 100%; animation: shimmer 1.2s linear infinite; }
  @keyframes shimmer { to { background-position: -200% 0; } }
</style>
