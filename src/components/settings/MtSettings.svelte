<script lang="ts">
  // Traducción automática: si se sugieren traducciones, con qué motor y su configuración (forma de
  // entrar, clave, programa, modelo). Las claves se guardan solo en este navegador.
  import { ENGINE_INFO, ENGINES } from '../../lib/mt/engines.ts';
  import { CLI_NAME } from '../../lib/mt/cli.ts';
  import { listModels } from '../../lib/mt/openai.ts';
  import { listGeminiModels } from '../../lib/mt/gemini.ts';
  import { CLAUDE_MODELS, isDesktop, LOCAL_PRESETS, mtSettings, OPENAI_URL, saveMtSettings, type Auth } from '../../lib/mt/settings.svelte.ts';
  import { MtError } from '../../lib/mt/types.ts';
  import OcrPacks from './OcrPacks.svelte';
  import { BERGAMOT_LANGS, BERGAMOT_RUNTIME, MT_PACKS, bergamotLangName, mtPack } from '../../lib/mt/bergamot-packs.ts';
  import { installPacks, ocr, refreshOcr } from '../../lib/ocr/install.svelte.ts';
  import { packSize } from '../../lib/ocr/packs.ts';
  import { mb } from '../../lib/ocr/format.ts';

  const s = mtSettings;
  const save = () => saveMtSettings();
  const info = $derived(ENGINE_INFO.find((e) => e.id === s.engine)!);
  const desktop = isDesktop();
  const localPreset = $derived(LOCAL_PRESETS.find((p) => p.url === s.local.url)?.id ?? 'other');

  // Modelos que ofrece el servicio, para elegir de una lista.
  let models = $state<{ engine?: string; list: string[]; busy?: boolean; error?: string }>({ list: [] });
  async function loadModels() {
    const engine = s.engine;
    models = { engine, list: [], busy: true };
    try {
      const list = engine === 'gemini' ? await listGeminiModels(s.gemini.key.trim())
        : engine === 'openai' ? await listModels(s.openai.url || OPENAI_URL, s.openai.key.trim())
        : await listModels(s.local.url);
      models = { engine, list };
    } catch (e) {
      models = { engine, list: [], error: e instanceof MtError ? e.message : 'No se ha podido conectar.' };
    }
  }
  const modelList = $derived(models.engine === s.engine ? models.list : []);

  let test = $state<{ busy?: boolean; text?: string; error?: string }>({});
  async function probar() {
    test = { busy: true };
    const engine = ENGINES[s.engine];
    try {
      const c = await engine.check('es', 'en');
      if (!c.ok) { test = { error: c.why }; return; }
      const res = await engine.translate({ from: 'es', to: 'en', items: [{ id: 'a', text: '¡Vamos allá! ¿Estás listo?', page: 0, kind: 'speech' }] });
      test = res.a ? { text: `«¡Vamos allá! ¿Estás listo?» → «${res.a}»` } : { error: 'No ha devuelto nada.' };
    } catch (e) {
      test = { error: e instanceof MtError ? e.message : (e as Error).message };
    }
  }
  function pick(id: typeof s.engine) { s.engine = id; test = {}; save(); if (id === 'bergamot' && !ocr.checked) refreshOcr(); }

  // Firefox Translations: idiomas instalados y añadir uno (los dos sentidos con el inglés).
  const mtInstalled = $derived(MT_PACKS.filter((p) => ocr.installed[p.id]));
  let addLang = $state('');
  const addPacks = $derived(addLang ? [mtPack(`${addLang}-en`), mtPack(`en-${addLang}`)].filter((p) => p && !ocr.installed[p.id]) as typeof MT_PACKS : []);
  async function installLang() {
    const list = [...(ocr.installed[BERGAMOT_RUNTIME.id] ? [] : [BERGAMOT_RUNTIME]), ...addPacks];
    if (!list.length) return;
    await installPacks(list).catch(() => {});
    addLang = '';
  }
  function setAuth(cfg: { auth: Auth }, a: Auth) { cfg.auth = a; test = {}; save(); }
</script>

{#snippet authPicker(cfg: { auth: Auth }, engine: 'openai' | 'claude' | 'gemini')}
  <div class="field">
    <span class="label small">Entrar con</span>
    <div class="seg" role="radiogroup" aria-label="Forma de entrar">
      <button role="radio" aria-checked={cfg.auth === 'key'} onclick={() => setAuth(cfg, 'key')}>Clave de API</button>
      <button role="radio" aria-checked={cfg.auth === 'cli'} disabled={!desktop && cfg.auth !== 'cli'} onclick={() => setAuth(cfg, 'cli')}
        title={desktop ? undefined : 'Solo en la aplicación de escritorio'}>Sesión de la CLI</button>
    </div>
    {#if cfg.auth === 'cli' || !desktop}
      <p class="hint small muted">{desktop ? `Usa la sesión de ${CLI_NAME[engine]} de este equipo.` : `La sesión de ${CLI_NAME[engine]} solo se puede usar en la aplicación de escritorio: el navegador no puede ejecutar programas.`}</p>
    {/if}
  </div>
{/snippet}

{#snippet modelPicker(value: string, set: (v: string) => void, placeholder: string, canLoad: boolean)}
  <div class="field">
    <span class="label small">Modelo</span>
    <div class="inline">
      <input class="input" list="mt-models" value={value} oninput={(e) => set(e.currentTarget.value)} onchange={save} {placeholder} spellcheck="false" />
      <datalist id="mt-models">{#each modelList as m (m)}<option value={m}></option>{/each}</datalist>
      <button class="btn small" disabled={!canLoad || models.busy} onclick={loadModels}>{models.busy ? 'Cargando…' : 'Ver los modelos'}</button>
    </div>
    {#if models.engine === s.engine && models.error}<p class="hint small err">{models.error}</p>
    {:else if modelList.length}<p class="hint small muted">{modelList.length === 1 ? 'Hay 1 modelo' : `Hay ${modelList.length} modelos`}: elige uno en la lista del campo.</p>{/if}
  </div>
{/snippet}

<label class="check">
  <input type="checkbox" bind:checked={s.enabled} onchange={save} />
  <span><b>Sugerir traducciones</b> en la vista Traducir. <span class="muted">Nunca se escriben solas: se aceptan una a una (Ctrl+Intro) o todas de una vez, marcadas para revisar.</span></span>
</label>

{#if s.enabled}
  <div class="groups">
    {#each [{ where: 'local', title: 'En tu equipo', hint: 'gratis y privado' }, { where: 'cloud', title: 'En la nube', hint: 'salen los textos, nunca las imágenes' }] as g (g.where)}
      <div class="group">
        <h4>{g.title} <span class="muted">· {g.hint}</span></h4>
        <div class="engines" role="radiogroup" aria-label={g.title}>
          {#each ENGINE_INFO.filter((e) => e.where === g.where) as en (en.id)}
            <button class="engine" role="radio" aria-checked={s.engine === en.id} onclick={() => pick(en.id)}>
              <span class="dot" aria-hidden="true"></span>
              <strong>{en.name}</strong>
              {#if en.context}<span class="tag" title="Recibe la página entera y lo ya traducido">con contexto</span>{/if}
            </button>
          {/each}
        </div>
      </div>
    {/each}
  </div>

  <div class="config card">
    <h4>{info.name}</h4>
    <p class="small muted">{info.note}</p>

    {#if s.engine === 'bergamot'}
      <OcrPacks items={[BERGAMOT_RUNTIME, ...mtInstalled]} soon={false} />
      <div class="field">
        <span class="label small">Añadir un idioma</span>
        <div class="inline">
          <select class="select" bind:value={addLang}>
            <option value="">Elige un idioma…</option>
            {#each BERGAMOT_LANGS as l (l)}<option value={l} disabled={!!mtPack(`${l}-en`) && ocr.installed[`mt-${l}-en`] && (!mtPack(`en-${l}`) || ocr.installed[`mt-en-${l}`])}>{bergamotLangName(l)}</option>{/each}
          </select>
          <button class="btn small" disabled={!addPacks.length || !!ocr.busy} onclick={installLang}>
            {ocr.busy ? `Instalando… ${mb(ocr.busy.done)}` : addPacks.length ? `Instalar (${mb(addPacks.reduce((n, p) => n + packSize(p), 0) + (ocr.installed[BERGAMOT_RUNTIME.id] ? 0 : packSize(BERGAMOT_RUNTIME)))})` : 'Instalar'}
          </button>
        </div>
        <p class="hint small muted">Se instalan los dos sentidos con el inglés ({addLang ? `${bergamotLangName(addLang)} ↔ inglés` : 'p. ej. japonés ↔ inglés'}); para traducir entre otros dos idiomas, se pasa por el inglés y hacen falta los dos. También se ofrece instalar lo que falte al traducir. Los modelos se descargan del almacén público de Mozilla.</p>
        {#if ocr.error}<p class="hint small err">{ocr.error}</p>{/if}
      </div>
    {:else if s.engine === 'chrome'}
      <p class="small">No hay nada que configurar. El navegador descarga el modelo de cada par de idiomas la primera vez.</p>
    {:else if s.engine === 'local'}
      <div class="field">
        <span class="label small">Programa</span>
        <div class="seg" role="radiogroup" aria-label="Programa">
          {#each LOCAL_PRESETS as p (p.id)}
            <button role="radio" aria-checked={localPreset === p.id} onclick={() => { s.local.url = p.url; save(); }}>{p.label}</button>
          {/each}
          <button role="radio" aria-checked={localPreset === 'other'} onclick={() => { if (localPreset !== 'other') s.local.url = 'http://localhost:'; }}>Otro</button>
        </div>
      </div>
      <label class="field"><span class="label small">Dirección</span><input class="input" bind:value={s.local.url} onchange={save} spellcheck="false" /></label>
      {@render modelPicker(s.local.model, (v) => (s.local.model = v), 'qwen2.5:14b, gemma3:12b…', !!s.local.url.trim())}
      {#if localPreset === 'ollama'}
        <p class="hint small muted">Ollama solo acepta páginas que permitas: arráncalo con <code>OLLAMA_ORIGINS={location.origin}</code>. Para cómic van bien modelos multilingües de 7–14B (Qwen, Gemma…), con 8–16 GB de memoria.</p>
      {/if}
    {:else if s.engine === 'openai'}
      {@render authPicker(s.openai, 'openai')}
      {#if s.openai.auth === 'key'}
        <label class="field"><span class="label small">Clave de API</span><input class="input" type="password" bind:value={s.openai.key} onchange={save} placeholder="sk-…" autocomplete="off" /></label>
      {/if}
      {@render modelPicker(s.openai.model, (v) => (s.openai.model = v), 'Elige uno con «Ver los modelos»', s.openai.auth === 'key' && !!s.openai.key.trim())}
      <details>
        <summary class="small">Otro servicio compatible con OpenAI (OpenRouter, Groq…)</summary>
        <label class="field"><span class="label small">Dirección</span><input class="input" bind:value={s.openai.url} onchange={save} placeholder={OPENAI_URL} spellcheck="false" /></label>
      </details>
    {:else if s.engine === 'claude'}
      {@render authPicker(s.claude, 'claude')}
      {#if s.claude.auth === 'key'}
        <label class="field"><span class="label small">Clave de API</span><input class="input" type="password" bind:value={s.claude.key} onchange={save} placeholder="sk-ant-…" autocomplete="off" /></label>
      {/if}
      <label class="field"><span class="label small">Modelo</span>
        <select class="select" bind:value={s.claude.model} onchange={save}>
          {#each CLAUDE_MODELS as m (m.id)}<option value={m.id}>{m.label}</option>{/each}
        </select>
      </label>
      <p class="hint small muted">La clave se crea en console.anthropic.com y se paga por uso; traducir un tomo cuesta unos céntimos.</p>
    {:else if s.engine === 'gemini'}
      {@render authPicker(s.gemini, 'gemini')}
      {#if s.gemini.auth === 'key'}
        <label class="field"><span class="label small">Clave de API</span><input class="input" type="password" bind:value={s.gemini.key} onchange={save} placeholder="AIza… (de Google AI Studio)" autocomplete="off" /></label>
      {/if}
      {@render modelPicker(s.gemini.model, (v) => (s.gemini.model = v), 'Elige uno con «Ver los modelos»', s.gemini.auth === 'key' && !!s.gemini.key.trim())}
    {:else if s.engine === 'deepl'}
      <label class="field"><span class="label small">Clave de API</span><input class="input" type="password" bind:value={s.deepl.key} onchange={save} placeholder="…:fx (la gratuita acaba en :fx)" autocomplete="off" /></label>
      <label class="field"><span class="label small">Proxy</span><input class="input" bind:value={s.deepl.proxy} onchange={save} placeholder={desktop ? 'No hace falta en la aplicación de escritorio' : 'https://tu-proxy… (en la web hace falta)'} spellcheck="false" /></label>
      <label class="field"><span class="label small">Tratamiento</span>
        <select class="select" bind:value={s.deepl.formality} onchange={save}>
          <option value="default">El que elija DeepL</option><option value="less">Tú (informal)</option><option value="more">Usted (formal)</option>
        </select>
      </label>
      {#if !desktop}<p class="hint small muted">DeepL no deja que un navegador le llame directamente: en la web necesita un proxy tuyo (DeepL publica uno sencillo en Node.js).</p>{/if}
    {:else if s.engine === 'google'}
      <label class="field"><span class="label small">Clave de API</span><input class="input" type="password" bind:value={s.google.key} onchange={save} placeholder="AIza…" autocomplete="off" /></label>
      <p class="hint small muted">Clave de Cloud Translation, de pago por uso con una parte gratuita al mes. Restríngela a esta página en la consola de Google.</p>
    {/if}

    <div class="test">
      <button class="btn small" disabled={test.busy} onclick={probar}>{test.busy ? 'Probando…' : 'Probar'}</button>
      {#if test.text}<span class="small ok">{test.text}</span>{:else if test.error}<span class="small err">{test.error}</span>{/if}
    </div>
  </div>
  <p class="small muted">Las claves se guardan solo en este navegador, nunca dentro del cómic.</p>
{/if}

<style>
  .check { display: flex; gap: 10px; align-items: flex-start; cursor: pointer; font-size: 14px; }
  .check input { margin-top: 3px; }
  .groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
  h4 { margin: 0 0 8px; font-size: 14px; }
  .engines { display: grid; gap: 6px; }
  .engine { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border: 1.5px solid var(--line); border-radius: 10px; background: var(--surface); color: inherit; font: inherit; font-size: 14px; text-align: left; cursor: pointer; }
  .engine:hover { border-color: var(--ink-2); }
  .engine[aria-checked="true"] { border-color: var(--accent); background: var(--accent-soft); }
  .dot { width: 16px; height: 16px; flex: none; border-radius: 50%; border: 2px solid var(--line); background: var(--surface); }
  .engine[aria-checked="true"] .dot { border: 5px solid var(--accent); }
  .tag { margin-left: auto; padding: 1px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; background: var(--info-soft); color: var(--info); white-space: nowrap; }
  .config { display: grid; gap: 12px; padding: 16px; box-shadow: none; }
  .config > p { margin: -6px 0 0; }
  .field { display: grid; gap: 6px; }
  .label { font-weight: 700; color: var(--ink-2); }
  .inline { display: flex; gap: 8px; }
  .inline .input { flex: 1; min-width: 0; }
  .config .input, .config .select { min-height: 36px; height: 36px; padding: 4px 10px; font-size: 14px; }
  .seg { display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 2px; border-radius: 10px; background: var(--surface-2); justify-self: start; }
  .seg button { padding: 6px 12px; border: 0; border-radius: 8px; background: none; color: var(--ink-2); font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
  .seg button[aria-checked="true"] { background: var(--surface); color: var(--ink); box-shadow: 0 1px 2px rgb(0 0 0 / 0.12); }
  .seg button:disabled { opacity: 0.45; cursor: not-allowed; }
  .hint { margin: 0; }
  details summary { cursor: pointer; color: var(--ink-2); }
  details .field { margin-top: 8px; }
  .test { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding-top: 4px; border-top: 1px solid var(--line); }
  .test .btn { margin-top: 8px; }
  .test span { margin-top: 8px; }
  .ok { color: var(--ok); font-weight: 600; }
  .err { color: var(--accent); font-weight: 600; }
  p { margin: 0; }
  code { font-size: 12px; }
</style>
