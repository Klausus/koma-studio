<script lang="ts">
  // Al cargar: ¿lector o editor? Con «Recordar mi elección», la próxima vez se entra directamente (se
  // cambia desde la portada).
  import { chooseMode, type AppMode } from '../lib/mode.svelte.ts';

  let remember = $state(false);
  const pick = (m: AppMode) => chooseMode(m, remember);
</script>

<main class="chooser">
  <header class="brand appear">
    <div class="logo" aria-hidden="true">コ</div>
    <div>
      <h1>Koma Studio</h1>
      <p class="muted">¿Qué quieres hacer?</p>
    </div>
  </header>

  <div class="options appear">
    <button class="option card" onclick={() => pick('reader')}>
      <span class="icon" aria-hidden="true">📖</span>
      <strong>Leer cómics</strong>
      <span class="muted">Ábrelos y léelos viñeta a viñeta o página a página, en tu idioma y con el efecto de profundidad, si lo tienen.</span>
    </button>
    <button class="option card" onclick={() => pick('editor')}>
      <span class="icon" aria-hidden="true">✎</span>
      <strong>Preparar cómics</strong>
      <span class="muted">Marca las viñetas y los bocadillos, transcribe y traduce el texto y calcula la profundidad, para leerlos así en cualquier lector Koma.</span>
    </button>
  </div>

  <label class="remember small appear"><input type="checkbox" bind:checked={remember} /> Recordar mi elección (se cambia desde la portada)</label>
</main>

<style>
  .chooser { max-width: 760px; margin: 0 auto; padding: 56px 24px; display: grid; gap: 24px; }
  .brand { display: flex; align-items: center; gap: 16px; }
  .brand h1 { margin: 0; }
  .brand p { margin: 2px 0 0; }
  .logo { width: 56px; height: 56px; border-radius: 16px; display: grid; place-items: center; font-size: 30px; font-weight: 800; background: var(--accent); color: var(--accent-ink); box-shadow: var(--shadow); font-family: var(--font-cjk); }
  .options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  @media (max-width: 560px) { .options { grid-template-columns: 1fr; } }
  .option { display: grid; gap: 8px; padding: 24px; text-align: left; cursor: pointer; font: inherit; color: inherit; border: 2px solid var(--line); transition: border-color var(--t), transform var(--t); }
  .option:hover, .option:focus-visible { border-color: var(--accent); transform: translateY(-2px); }
  .option strong { font-size: 1.2rem; }
  .icon { font-size: 32px; }
  .remember { display: flex; gap: 8px; align-items: center; justify-content: center; }
</style>
