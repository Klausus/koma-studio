<script lang="ts">
  import { untrack } from 'svelte';
  import { fade } from 'svelte/transition';
  import { selectTranslation, type InputFile, type Manifest, type TranslationFile } from 'koma-js';
  import { translationName } from '../../lib/labels.ts';
  import TextPaint from '../ui/TextPaint.svelte';
  import { FONTS, lettering, setLettering } from '../../lib/lettering.svelte.ts';
  import { buildStops, camera, isStrip, sceneOf, type ReadMode } from '../../lib/reading.ts';
  import { imageUrl } from '../../lib/images.ts';
  import PageImage from '../ui/PageImage.svelte';
  import DepthLayer from './DepthLayer.svelte';
  import { Suggester } from '../../lib/mt/suggest.svelte.ts';
  import { ENGINE_INFO } from '../../lib/mt/engines.ts';
  import { mtSettings } from '../../lib/mt/settings.svelte.ts';
  import type { MtItem } from '../../lib/mt/types.ts';
  import { installPacks } from '../../lib/ocr/install.svelte.ts';
  import { packSize } from '../../lib/ocr/packs.ts';
  import { mb } from '../../lib/ocr/format.ts';
  import { langName } from '../../lib/labels.ts';
  import { loadMtCache, saveMtCache } from '../../lib/mode.svelte.ts';
  import { faceMissing, faceState, hasCamera } from '../../lib/face/track.svelte.ts';
  import { enableTilt, parallax, recenter, setMode as setParallax, setSpeed, setStrength, SPEEDS, startParallax, STRENGTHS, type ParallaxMode, type SpeedId, type StrengthId } from '../../lib/parallax.svelte.ts';

  let { doc, files = {}, fileOf, depthOf, start, onclose, onedit, closeLabel = 'Editor', closeTitle = 'Volver al editor (Esc)', editLabel, onprogress, cacheKey, onsettings }: {
    doc: Manifest;
    /** Ficheros de traducción por id. */
    files?: Record<string, TranslationFile>;
    fileOf: (page: number) => InputFile | undefined;
    /** Mapa de profundidad de una página (extensión depth, spec §10.1). */
    depthOf?: (page: number) => Uint8Array | undefined;
    start: { page: number; panel?: string };
    onclose: (page: number) => void;
    onedit: (page: number, panel?: string) => void;
    /** Texto del botón de cerrar (en el lector, «Cerrar»; desde el editor, «Editor»). */
    closeLabel?: string; closeTitle?: string;
    /** Texto del botón de editar (por defecto, «Editar esta viñeta» o «… página»). */
    editLabel?: string;
    /** Cada vez que cambia la página que se lee (para seguir por ahí la próxima vez). */
    onprogress?: (page: number) => void;
    /** Clave del cómic para guardar sus traducciones automáticas (en el lector). */
    cacheKey?: string;
    /** Abre los Ajustes (la traducción automática). */
    onsettings?: (section: string) => void;
  } = $props();

  // Preferencias de lectura (solo comodidad: si el navegador no deja guardarlas, se usan las de siempre).
  const pref = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(`koma.read.${k}`); return v ? JSON.parse(v) : d; } catch { return d; } };
  const keep = (k: string, v: unknown) => { try { localStorage.setItem(`koma.read.${k}`, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
  let mode = $state<ReadMode>(pref('mode', 'panels'));
  let wholePage = $state<boolean>(pref('wholePage', true));
  let dim = $state<boolean>(pref('dim', true));
  /** Pantallas de tinta electrónica: sin animaciones ni paralaje, en blanco y negro y limpiando la pantalla cada tanto. */
  let eink = $state<boolean>(pref('eink', typeof matchMedia !== 'undefined' && matchMedia('(update: slow)').matches));
  let refreshEvery = $state<number>(pref('einkRefresh', 5));
  $effect(() => { keep('mode', mode); keep('wholePage', wholePage); keep('dim', dim); keep('eink', eink); keep('einkRefresh', refreshEvery); });

  const strip = $derived(isStrip(doc));

  // Traducción que se lee: la que eligió el usuario (si sigue) o la que toca por sus idiomas (§6.3).
  const refs = $derived(doc.translations ?? []);
  let chosen = $state<string | null>(null);
  // --- Traducción automática al leer: desde la transcripción del cómic, con el motor de Ajustes ------
  const hasTexts = (id: string) => Object.values(files[id]?.texts ?? {}).some((t) => t.trim());
  /** Desde qué se traduce: la transcripción de las imágenes o, si no la hay, la primera traducción con textos. */
  const mtSource = $derived(refs.find((r) => r.lettering === 'image' && hasTexts(r.id)) ?? refs.find((r) => hasTexts(r.id)));
  const primary = (t: string) => t.split('-')[0].toLowerCase();
  /** A qué idiomas se ofrece: los del navegador, y español e inglés; no el del original ni los que ya trae como texto. */
  const mtTargets = $derived.by(() => {
    if (!mtSource) return [];
    const have = new Set([primary(mtSource.lang), ...refs.filter((r) => r.lettering === 'text' && hasTexts(r.id)).map((r) => primary(r.lang))]);
    const out: string[] = [];
    for (const t of [...(navigator.languages ?? [navigator.language]), 'es', 'en']) {
      if (!have.has(primary(t)) && !out.some((x) => primary(x) === primary(t))) out.push(t);
    }
    return out;
  });
  const valid = (id: string | null) => !!id && (id.startsWith('mt:') ? mtTargets.includes(id.slice(3)) : refs.some((r) => r.id === id));
  $effect(() => {
    void refs.length; void mtTargets.length;
    untrack(() => {
      if (valid(chosen)) return;
      // La traducción automática, si se eligió la última vez y este cómic la permite (el mismo idioma).
      const last = pref<string | undefined>('translation', undefined);
      chosen = last?.startsWith('mt:') && valid(last) ? last
        : selectTranslation(refs, [...(navigator.languages ?? [navigator.language])], last);
    });
  });
  $effect(() => { if (chosen) keep('translation', chosen); });
  const mtTarget = $derived(chosen?.startsWith('mt:') ? chosen.slice(3) : undefined);

  const sug = new Suggester();
  // Sin motor elegido en Ajustes: el traductor del navegador si lo hay y, si no, Firefox Translations.
  $effect(() => { sug.override = mtSettings.enabled ? undefined : 'Translator' in globalThis ? 'chrome' : 'bergamot'; });
  const engineName = $derived(ENGINE_INFO.find((e) => e.id === sug.engineId)?.name ?? '');
  const cacheVariant = $derived(mtSource && mtTarget ? `${sug.engineKey}|${mtSource.id}|${mtTarget}` : '');
  $effect(() => {
    if (!mtSource || !mtTarget) return;
    const variant = cacheVariant;
    untrack(() => {
      sug.configure(mtSource.lang, mtTarget);
      if (cacheKey && !Object.keys(sug.items).length) sug.items = { ...loadMtCache(cacheKey, variant) };
    });
  });
  $effect(() => () => sug.stop());
  const srcOf = (id: string) => (mtSource ? files[mtSource.id]?.texts[id] ?? '' : '');
  const itemsOf = (page: number, src = srcOf): MtItem[] => (doc.pages[page]?.texts ?? []).map((t) => {
    const k = doc.pages[page].panels?.findIndex((v) => v.id === t.panel) ?? -1;
    return { id: t.id, text: src(t.id), kind: t.kind, page, panel: k >= 0 ? k + 1 : undefined };
  }).filter((it) => it.text.trim());
  const firstOf = (t?: Record<string, string>) => (t ? Object.values(t)[0] : undefined);
  const about = $derived.by(() => {
    const md = doc.metadata ?? {};
    const name = firstOf(md.series?.title) ?? firstOf(md.title);
    return [name ? `«${name}»` : '', md.categories?.join(', ') ?? ''].filter(Boolean).join(' · ') || undefined;
  });
  /** Lo ya traducido en las páginas anteriores (los 30 últimos), para seguir el tono y los nombres. */
  function contextBefore(page: number, src: (id: string) => string) {
    const out: { text: string; translation: string; kind?: string }[] = [];
    for (let p = Math.max(0, page - 6); p < page; p++) {
      for (const it of itemsOf(p, src)) { const s = sug.get(it.id, it.text); if (s?.text) out.push({ text: it.text, translation: s.text, kind: it.kind }); }
    }
    return out.slice(-30);
  }
  // Al llegar a una página se traducen la suya y la siguiente (y se guardan para la próxima vez).
  $effect(() => {
    const p = stop?.page;
    if (p === undefined || !mtTarget || !mtSource) return;
    void sug.retry;
    // Lo que se necesita, tomado ahora: la petición puede acabar con el lector ya cerrado.
    const texts = files[mtSource.id]?.texts ?? {}, src = (id: string) => texts[id] ?? '';
    const from = mtSource.lang, to = mtTarget, variant = cacheVariant, key = cacheKey, what = about;
    let live = true;
    const t = setTimeout(() => untrack(async () => {
      const want = [...itemsOf(p, src), ...itemsOf(p + 1, src)];
      if (!want.length) return;
      await sug.request({ from, to, context: contextBefore(p, src), about: what }, want);
      if (!live || !key) return;
      const keepIt = Object.fromEntries(Object.entries(sug.items).flatMap(([id, x]) => (x.text ? [[id, { src: x.src, text: x.text }]] : [])));
      saveMtCache(key, variant, keepIt);
    }), 200);
    return () => { live = false; clearTimeout(t); };
  });
  const mtLoading = $derived(Object.values(sug.items).some((x) => x.loading));
  let installing = $state(false);
  async function installMt() {
    if (!sug.install?.length) return;
    installing = true;
    try { await installPacks(sug.install); sug.error = undefined; sug.install = undefined; sug.retry++; }
    catch (e) { sug.error = `No se ha podido instalar: ${(e as Error).message}`; }
    installing = false;
  }

  /** Textos que se pintan: los de una traducción de texto (la de la imagen ya está en la imagen) o los automáticos. */
  const painted = $derived.by((): { lang: string; texts: Record<string, string>; writingMode?: 'horizontal-tb' | 'vertical-rl' } | undefined => {
    if (mtTarget && mtSource) {
      const texts: Record<string, string> = {};
      for (const [id, src] of Object.entries(files[mtSource.id]?.texts ?? {})) { const x = sug.get(id, src); if (x?.text) texts[id] = x.text; }
      return { lang: mtTarget, texts };
    }
    const r = refs.find((x) => x.id === chosen);
    return r?.lettering === 'text' ? files[r.id] : undefined;
  });
  const rtl = $derived(doc.metadata?.readingDirection === 'rtl');
  let vw = $state(0), vh = $state(0);
  const view = $derived({ w: vw || 1, h: vh || 1 });
  const stops = $derived(buildStops(doc, mode, wholePage, view));

  let idx = $state(0);
  const stop = $derived(stops[Math.min(idx, stops.length - 1)]);
  $effect(() => { const p = stop?.page; if (p !== undefined && onprogress) untrack(() => onprogress!(p)); });

  /** La parada más parecida a un sitio (al empezar y al cambiar de modo). */
  function find(page: number, panel?: string) {
    const list = stops;
    const exact = panel ? list.findIndex((s) => s.panel === panel) : -1;
    if (exact >= 0) return exact;
    const first = list.findIndex((s) => s.page >= page);
    return first < 0 ? list.length - 1 : first;
  }
  let placed = false;
  $effect(() => {
    void stops.length;
    untrack(() => {
      if (!placed && vw) { idx = find(start.page, start.panel); placed = true; }
    });
  });
  function setMode(m: ReadMode) {
    const at = stop;
    mode = m;
    idx = find(at.page, m === 'panels' ? at.panel : undefined);
  }
  function setWholePage(v: boolean) {
    const at = stop;
    wholePage = v;
    idx = find(at.page, at.panel);
  }

  // --- Profundidad (paralaje) ---------------------------------------------------------------------------
  const hasDepth = $derived(!!depthOf && doc.pages.some((p) => p.depth));
  const canTilt = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches;
  $effect(() => {
    if (!hasDepth || parallax.mode === 'off' || eink) return;
    return startParallax();
  });
  async function chooseParallax(m: ParallaxMode) {
    // El permiso del giroscopio se pide dentro del gesto del usuario (iOS).
    if (m === 'tilt' && !(await enableTilt())) { flash(parallax.tiltError ?? 'No se puede usar el giroscopio'); setParallax('auto'); return; }
    recenter();
    setParallax(m);
    if (m === 'face') await checkFace();
  }
  // --- Paralaje con la cámara: lo que falta instalar, y el estado de la cámara ------------------------
  const hasCam = hasCamera();
  let faceNeed = $state<import('../../lib/ocr/packs.ts').OcrPack[]>([]);
  async function checkFace() { faceNeed = await faceMissing(); }
  $effect(() => { if (parallax.mode === 'face') untrack(checkFace); });
  let faceInstalling = $state(false);
  async function installFace() {
    faceInstalling = true;
    try { await installPacks(faceNeed); faceNeed = []; parallax.faceAttempt++; }
    catch (e) { flash(`No se ha podido instalar: ${(e as Error).message}`); }
    faceInstalling = false;
  }
  const faceOn = $derived(hasDepth && !eink && parallax.mode === 'face');
  const shapesOf = (page: number) => ({ panels: (doc.pages[page].panels ?? []).map((v) => v.shape), texts: (doc.pages[page].texts ?? []).map((t) => t.shape) });

  // --- Cámara --------------------------------------------------------------------------------------
  const scene = $derived(sceneOf(doc, stop?.page ?? 0));
  const cam = $derived(stop ? camera(stop.box, stop.fill, view) : { s: 1, tx: 0, ty: 0 });
  /** Al cambiar de página (no en la tira) no hay viaje de cámara: la página nueva aparece encuadrada. */
  let animate = $state(true);
  // Tramos de la tira cerca de lo que se ve (no se cargan todos).
  const visible = $derived.by(() => {
    if (!strip) return scene.slices;
    const top = -cam.ty / cam.s - vh / cam.s, bottom = (vh - cam.ty) / cam.s + vh / cam.s;
    return scene.slices.filter((s) => s.y + s.h >= top && s.y <= bottom);
  });

  let turns = 0;
  let flashing = $state(false);
  function go(i: number) {
    if (!stops.length) return;
    const n = Math.max(0, Math.min(stops.length - 1, i));
    if (n === idx) { if (i >= stops.length) flash('Fin del cómic'); return; }
    const jump = !strip && stops[n].page !== stop.page;
    if (jump) {
      animate = false;
      requestAnimationFrame(() => requestAnimationFrame(() => (animate = true)));
    }
    idx = n;
    // Tinta electrónica: cada tantos pasos, la pantalla en negro un instante para borrar los restos.
    if (eink && refreshEvery && ++turns % refreshEvery === 0) { flashing = true; setTimeout(() => (flashing = false), 160); }
    // La página siguiente, ya decodificada cuando se llegue.
    const next = stops[n + 1];
    if (next && next.page !== stops[n].page) imageUrl(fileOf(next.page));
  }
  const next = () => go(idx + 1);
  const prev = () => go(idx - 1);

  // --- Avisos y controles que se esconden ------------------------------------------------------------
  let note = $state<string>();
  let noteTimer: ReturnType<typeof setTimeout>;
  function flash(t: string) { note = t; clearTimeout(noteTimer); noteTimer = setTimeout(() => (note = undefined), 1800); }
  let hud = $state(true);
  let showOpts = $state(false);
  let hudTimer: ReturnType<typeof setTimeout>;
  function wake() { hud = true; clearTimeout(hudTimer); hudTimer = setTimeout(() => (hud = false), 2600); }
  $effect(() => { wake(); return () => { clearTimeout(hudTimer); clearTimeout(noteTimer); }; });

  // --- Teclado, clics y gestos ---------------------------------------------------------------------
  function onkeydown(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // Con los Ajustes abiertos encima, o escribiendo en un campo, las teclas no son del lector.
    if (document.querySelector('[role=dialog]')) return;
    const el = e.target as HTMLElement | null;
    if (el?.closest?.('textarea, [contenteditable], input:not([type=checkbox]):not([type=radio]):not([type=range])') && e.key !== 'Escape') return;
    const k = e.key;
    let handled = true;
    if (k === 'Escape') { if (showOpts) showOpts = false; else close(); }
    else if (k === ' ' || k === 'Enter' || k === 'PageDown' || k === 'ArrowDown') (e.shiftKey && k === ' ' ? prev : next)();
    else if (k === 'PageUp' || k === 'ArrowUp' || k === 'Backspace') prev();
    else if (k === 'ArrowRight') (rtl ? prev : next)();
    else if (k === 'ArrowLeft') (rtl ? next : prev)();
    else if (k === 'Home') go(0);
    else if (k === 'End') go(stops.length - 1);
    else if (k === 'e' || k === 'E') onedit(stop.page, stop.panel);
    else if (k === 'v' || k === 'V') setMode(mode === 'panels' ? 'pages' : 'panels');
    else if (k === 'f' || k === 'F') fullscreen();
    else handled = false;
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }

  let down: { x: number; y: number } | undefined;
  function pointerdown(e: PointerEvent) { down = { x: e.clientX, y: e.clientY }; }
  function pointerup(e: PointerEvent) {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down = undefined;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { ((dx < 0) !== rtl ? next : prev)(); return; }
    if (Math.abs(dy) > 50) { (dy < 0 ? next : prev)(); return; }
    // Toques: el lado hacia donde se lee avanza; el otro retrocede; el centro avanza.
    const x = e.clientX / Math.max(1, vw);
    if (x < 0.3) (rtl ? next : prev)();
    else if (x > 0.7) (rtl ? prev : next)();
    else next();
  }

  let root: HTMLDivElement;
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else root.requestFullscreen?.().catch(() => {});
  }
  function close() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onclose(stop?.page ?? start.page);
  }

  const label = $derived(!stop ? '' : stop.panel ? `Página ${stop.page + 1} · viñeta ${stop.index! + 1} de ${stop.count}` : `Página ${stop.page + 1} de ${doc.pages.length}`);
  const totalPanels = $derived(doc.pages.reduce((n, p) => n + (p.panels?.length ?? 0), 0));
</script>

<svelte:window onkeydowncapture={onkeydown} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="reader" class:hud={hud || showOpts} class:eink bind:this={root} bind:clientWidth={vw} bind:clientHeight={vh}
  onpointermove={wake} onpointerdown={pointerdown} onpointerup={pointerup}
  role="region" aria-label="Vista de lectura" aria-roledescription="lector">
  {#if stop}
    {#key strip ? 0 : stop.page}
      <div class="scene" class:animate={animate && !eink} style:width="{scene.width}px" style:height="{scene.height}px"
        style:transform="translate({cam.tx}px, {cam.ty}px) scale({cam.s})" in:fade={{ duration: strip || eink ? 0 : 160 }}>
        {#each visible as sl (sl.page)}
          <div class="slice" style:top="{sl.y}px" style:height="{sl.h}px">
            <PageImage file={fileOf(sl.page)} alt="Página {sl.page + 1}" />
            {#if hasDepth && parallax.mode !== 'off' && !eink}
              {@const png = depthOf?.(sl.page)}
              {#if png}<DepthLayer file={fileOf(sl.page)} {png} {...shapesOf(sl.page)} />{/if}
            {/if}
          </div>
        {/each}
        {#if painted}
          {#each visible as sl (sl.page)}
            {#each doc.pages[sl.page].texts ?? [] as t (t.id)}
              {#if painted.texts[t.id]}
                <TextPaint region={t} text={painted.texts[t.id]} lang={painted.lang} width={scene.width} height={sl.h} top={sl.y} writingMode={painted.writingMode} />
              {/if}
            {/each}
          {/each}
        {/if}
        {#if dim && stop.path}
          <svg class="dim" width={scene.width} height={scene.height} aria-hidden="true">
            <path d="M-99999 -99999H99999V99999H-99999Z{stop.path}" fill-rule="evenodd" />
          </svg>
        {/if}
      </div>
    {/key}
  {:else}
    <p class="empty">Este cómic no tiene páginas.</p>
  {/if}

  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <header class="bar top" onpointerdown={(e) => e.stopPropagation()} onpointerup={(e) => e.stopPropagation()}>
    <button class="hbtn" onclick={close} title={closeTitle}>✕ <span>{closeLabel}</span></button>
    <div class="seg" role="radiogroup" aria-label="Cómo leer">
      <button role="radio" aria-checked={mode === 'panels'} onclick={() => setMode('panels')} title="Viñeta a viñeta (V)">Viñetas</button>
      <button role="radio" aria-checked={mode === 'pages'} onclick={() => setMode('pages')} title="Página a página (V)">Páginas</button>
    </div>
    {#if refs.length}
      <select class="tr" aria-label="Traducción" value={chosen ?? ''} onchange={(e) => (chosen = e.currentTarget.value || null)} title="Qué texto leer">
        {#each refs as r (r.id)}
          <option value={r.id}>{r.lettering === 'image' ? `Original (${translationName(r)})` : translationName(r)}</option>
        {/each}
        {#if mtTargets.length}
          <optgroup label="Traducción automática">
            {#each mtTargets as t (t)}<option value="mt:{t}">{langName(t)} (automática)</option>{/each}
          </optgroup>
        {:else if !mtSource}
          <option disabled>Traducción automática: el cómic no tiene el texto transcrito</option>
        {/if}
      </select>
      {#if mtTarget && onsettings}
        <button class="hbtn" onclick={() => onsettings('mt')} title="Traduce {engineName}: cambiar el motor en Ajustes">🌐 <span>{engineName}</span></button>
      {/if}
    {/if}
    <div class="grow"></div>
    {#if hasDepth && !eink}
      <select class="tr" aria-label="Profundidad" value={parallax.mode} onchange={(e) => chooseParallax(e.currentTarget.value as ParallaxMode)} title="Efecto de profundidad (paralaje)">
        <option value="off">Sin profundidad</option>
        <option value="pointer">Profundidad: {canTilt ? 'dedo' : 'ratón'}</option>
        {#if canTilt}<option value="tilt">Profundidad: giroscopio</option>{/if}
        {#if hasCam}<option value="face">Profundidad: cámara (tu cabeza)</option>{/if}
        <option value="auto">Profundidad: automática</option>
      </select>
    {/if}
    <button class="hbtn" class:on={showOpts} aria-expanded={showOpts} aria-controls="reader-opts" onclick={() => (showOpts = !showOpts)} title="Letra, profundidad, E Ink…">⚙ <span>Opciones</span></button>
    <button class="hbtn" onclick={fullscreen} title="Pantalla completa (F)">⛶</button>
    {#if stop}
      <button class="hbtn edit" onclick={() => onedit(stop.page, stop.panel)} title="Abrir en el editor (E)">✎ <span>{editLabel ?? (stop.panel ? 'Editar esta viñeta' : 'Editar esta página')}</span></button>
    {/if}
  </header>

  {#if showOpts}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="opts" id="reader-opts" role="group" aria-label="Opciones de lectura" onpointerdown={(e) => e.stopPropagation()} onpointerup={(e) => e.stopPropagation()}>
      {#if painted}
        <label class="row">Letra
          <select class="tr" aria-label="Tipografía de la traducción" value={lettering.font} onchange={(e) => setLettering({ font: e.currentTarget.value })}>
            {#each FONTS as f (f.id)}<option value={f.id} title={f.note}>{f.label}</option>{/each}
          </select>
        </label>
        <label class="check" title="Rotular la traducción en mayúsculas, como en los cómics"><input type="checkbox" checked={lettering.upper} onchange={(e) => setLettering({ upper: e.currentTarget.checked })} /> Traducción en mayúsculas</label>
      {/if}
      {#if mode === 'panels' && !strip}
        <label class="check"><input type="checkbox" checked={wholePage} onchange={(e) => setWholePage(e.currentTarget.checked)} /> Página entera antes de sus viñetas</label>
      {/if}
      {#if mode === 'panels'}
        <label class="check"><input type="checkbox" bind:checked={dim} /> Oscurecer el resto de la página</label>
      {/if}
      {#if hasDepth && !eink && parallax.mode !== 'off'}
        <label class="row">Intensidad
          <select class="tr" aria-label="Intensidad de la profundidad" value={parallax.strengthId} onchange={(e) => setStrength(e.currentTarget.value as StrengthId)}>
            {#each STRENGTHS as s (s.id)}<option value={s.id}>{s.label}</option>{/each}
          </select>
        </label>
        {#if parallax.mode === 'auto'}
          <label class="row">Velocidad
            <select class="tr" aria-label="Velocidad del movimiento automático" value={parallax.speedId} onchange={(e) => setSpeed(e.currentTarget.value as SpeedId)}>
              {#each SPEEDS as s (s.id)}<option value={s.id}>{s.label}</option>{/each}
            </select>
          </label>
        {/if}
      {/if}
      <label class="check" title="Para pantallas de tinta electrónica: sin animaciones ni profundidad, en blanco y negro"><input type="checkbox" bind:checked={eink} /> Pantalla de tinta electrónica (E Ink)</label>
      {#if eink}
        <label class="row" title="Cada cuántos pasos se pone la pantalla en negro un instante, para borrar los restos de la anterior">Limpiar la pantalla
          <select class="tr" aria-label="Limpiar la pantalla" value={String(refreshEvery)} onchange={(e) => (refreshEvery = Number(e.currentTarget.value))}>
            <option value="1">En cada paso</option>
            <option value="5">Cada 5 pasos</option>
            <option value="10">Cada 10 pasos</option>
            <option value="0">Nunca</option>
          </select>
        </label>
      {/if}
    </div>
  {/if}

  <footer class="bar bottom" onpointerdown={(e) => e.stopPropagation()} onpointerup={(e) => e.stopPropagation()}>
    <span class="where" aria-live="polite">{label}</span>
    <div class="track" aria-hidden="true"><div class="fill" style:width="{stops.length ? ((idx + 1) / stops.length) * 100 : 0}%"></div></div>
    <span class="small">{idx + 1} / {stops.length}</span>
  </footer>

  {#if mtTarget && (mtLoading || sug.downloading || sug.install || sug.error || installing)}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="mtstate" role="status" onpointerdown={(e) => e.stopPropagation()} onpointerup={(e) => e.stopPropagation()}>
      {#if installing}Instalando el traductor…
      {:else if sug.install?.length}
        <span>{sug.error}</span>
        <button class="hbtn edit" onclick={installMt}>Instalar ({mb(sug.install.reduce((n, p) => n + packSize(p), 0))})</button>
      {:else if sug.error}
        <span>{sug.error}</span>
        {#if onsettings}<button class="hbtn" onclick={() => onsettings('mt')}>Ajustes</button>{/if}
      {:else if sug.downloading}
        <span>Descargando el modelo de traducción de {engineName}…</span>
        {#if onsettings}<button class="hbtn" onclick={() => onsettings('mt')} title="Si no avanza, elige otro motor">Otro motor</button>{/if}
      {:else}Traduciendo con {engineName}…{/if}
    </div>
  {/if}
  {#if faceOn && (faceNeed.length || faceInstalling || faceState.status === 'starting' || faceState.status === 'error' || faceState.lost)}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="facestate" role="status" onpointerdown={(e) => e.stopPropagation()} onpointerup={(e) => e.stopPropagation()}>
      {#if faceInstalling}Instalando el seguimiento de la cara…
      {:else if faceNeed.length}
        <span>Para mover el dibujo con la cabeza hace falta el seguimiento de la cara. La imagen de la cámara se analiza en tu equipo y no sale de él.</span>
        <button class="hbtn edit" onclick={installFace}>Instalar ({mb(faceNeed.reduce((n, p) => n + packSize(p), 0))})</button>
      {:else if faceState.status === 'error'}
        <span>{faceState.error}</span>
        <button class="hbtn" onclick={() => parallax.faceAttempt++}>Reintentar</button>
      {:else if faceState.status === 'starting'}Encendiendo la cámara… (la imagen no sale de tu equipo)
      {:else}No te veo: ponte delante de la cámara.{/if}
    </div>
  {/if}
  {#if flashing}<div class="flash" aria-hidden="true"></div>{/if}

  {#if mode === 'panels' && !totalPanels}
    <div class="note">Aún no hay viñetas: se muestra página a página.</div>
  {:else if note}
    <div class="note" transition:fade={{ duration: 150 }}>{note}</div>
  {/if}
  <div class="hint" class:show={hud}>{rtl ? '← avanza · → retrocede' : '→ avanza · ← retrocede'} · Espacio o clic para seguir · Esc para salir</div>
</div>

<style>
  .reader { position: fixed; inset: 0; z-index: 80; overflow: hidden; background: #0b0b0c; color: #f3f3f3; cursor: none; touch-action: none; user-select: none; }
  .reader.hud { cursor: default; }
  .scene { position: absolute; left: 0; top: 0; transform-origin: 0 0; will-change: transform; }
  .scene.animate { transition: transform 460ms cubic-bezier(0.4, 0, 0.2, 1); }
  @media (prefers-reduced-motion: reduce) { .scene.animate { transition: none; } }
  .slice { position: absolute; left: 0; width: 100%; }
  .slice :global(img) { object-fit: fill; }
  .dim { position: absolute; inset: 0; overflow: visible; pointer-events: none; }
  .dim path { fill: rgb(8 8 10 / 0.86); }
  .bar { position: absolute; left: 0; right: 0; display: flex; align-items: center; gap: 10px; padding: 10px 14px; background: linear-gradient(rgb(0 0 0 / 0.72), rgb(0 0 0 / 0)); opacity: 0; transition: opacity 220ms; }
  .bar.top { top: 0; }
  .bar.bottom { bottom: 0; background: linear-gradient(rgb(0 0 0 / 0), rgb(0 0 0 / 0.72)); }
  .reader.hud .bar, .bar:focus-within, .bar:hover { opacity: 1; }
  .grow { flex: 1; }
  .hbtn { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 12px; border: 1px solid rgb(255 255 255 / 0.22); border-radius: 999px; background: rgb(255 255 255 / 0.08); color: inherit; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
  .hbtn:hover { background: rgb(255 255 255 / 0.18); }
  .hbtn.edit { background: var(--accent); border-color: transparent; color: #fff; }
  .seg { display: flex; padding: 2px; border-radius: 999px; background: rgb(255 255 255 / 0.12); }
  .seg button { padding: 6px 14px; border: 0; border-radius: 999px; background: none; color: rgb(255 255 255 / 0.75); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
  .seg button[aria-checked="true"] { background: #fff; color: #111; }
  .tr { min-height: 34px; max-width: 260px; padding: 0 10px; border: 1px solid rgb(255 255 255 / 0.22); border-radius: 999px; background: rgb(20 20 22 / 0.9); color: inherit; font: inherit; font-size: 14px; font-weight: 600; }
  .check { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; color: rgb(255 255 255 / 0.85); cursor: pointer; white-space: nowrap; }
  .check input { accent-color: var(--accent); width: 16px; height: 16px; }
  .where { font-weight: 700; font-size: 14px; white-space: nowrap; }
  .track { flex: 1; height: 4px; border-radius: 999px; background: rgb(255 255 255 / 0.2); overflow: hidden; }
  .fill { height: 100%; background: var(--accent); transition: width 200ms; }
  .note { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 12px 20px; border-radius: 12px; background: rgb(0 0 0 / 0.75); font-weight: 600; pointer-events: none; }
  .hint { position: absolute; left: 50%; bottom: 52px; transform: translateX(-50%); padding: 6px 14px; border-radius: 999px; background: rgb(0 0 0 / 0.6); font-size: 13px; white-space: nowrap; opacity: 0; transition: opacity 300ms; pointer-events: none; }
  .hint.show { opacity: 0.9; }
  .empty { position: absolute; inset: 0; display: grid; place-items: center; }
  .hbtn.on { background: rgb(255 255 255 / 0.24); }
  .opts { position: absolute; top: 58px; right: 14px; z-index: 2; display: grid; gap: 12px; width: min(340px, calc(100vw - 28px)); padding: 16px; border-radius: 14px; background: rgb(20 20 22 / 0.96); border: 1px solid rgb(255 255 255 / 0.16); box-shadow: 0 12px 32px rgb(0 0 0 / 0.5); }
  .opts .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 14px; font-weight: 600; }
  .opts .check { white-space: normal; }
  .reader.eink .opts { background: #fff; color: #000; border: 2px solid #000; box-shadow: none; }
  .hbtn span { white-space: nowrap; }
  .mtstate { position: absolute; left: 50%; top: 64px; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; max-width: min(92vw, 640px); padding: 8px 14px; border-radius: 12px; background: rgb(0 0 0 / 0.78); font-size: 14px; font-weight: 600; }
  .facestate { position: absolute; left: 50%; bottom: 92px; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; max-width: min(92vw, 640px); padding: 8px 14px; border-radius: 12px; background: rgb(0 0 0 / 0.78); font-size: 14px; font-weight: 600; }
  .flash { position: absolute; inset: 0; z-index: 5; background: #000; }
  /* Tinta electrónica: blanco y negro, sin degradados ni transiciones. */
  .reader.eink { background: #fff; color: #000; }
  .reader.eink .bar { background: #fff; transition: none; }
  .reader.eink .bar.top { border-bottom: 2px solid #000; }
  .reader.eink .bar.bottom { border-top: 2px solid #000; }
  .reader.eink .hbtn, .reader.eink .tr { background: #fff; border-color: #000; color: #000; }
  .reader.eink .hbtn.edit { background: #000; color: #fff; }
  .reader.eink .seg { background: #fff; border: 2px solid #000; }
  .reader.eink .seg button { color: #000; }
  .reader.eink .seg button[aria-checked="true"] { background: #000; color: #fff; }
  .reader.eink .check { color: #000; }
  .reader.eink .check input { accent-color: #000; }
  .reader.eink .track { background: #ccc; }
  .reader.eink .fill { background: #000; transition: none; }
  .reader.eink .dim path { fill: rgb(255 255 255 / 0.9); }
  .reader.eink .note, .reader.eink .mtstate { background: #fff; color: #000; border: 2px solid #000; }
  .reader.eink .hint { display: none; }
  @media (max-width: 720px) { .hbtn span { display: none; } }
</style>
