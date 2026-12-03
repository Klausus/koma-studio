// Ajustes de la traducción automática: el motor elegido y la configuración de cada uno (claves,
// direcciones, modelos, forma de entrar). Se guardan en este navegador (localStorage), nunca dentro
// del cómic.
import type { EngineId } from './types.ts';

/** Cómo se entra en un servicio en la nube: con una clave de API o con la sesión de su CLI. */
export type Auth = 'key' | 'cli';

export interface MtSettings {
  enabled: boolean;
  engine: EngineId;
  local: { url: string; model: string };
  openai: { auth: Auth; key: string; model: string; url: string };
  claude: { auth: Auth; key: string; model: string };
  gemini: { auth: Auth; key: string; model: string };
  deepl: { key: string; proxy: string; formality: 'default' | 'more' | 'less' };
  google: { key: string };
}

const KEY = 'koma.mt';
export const OPENAI_URL = 'https://api.openai.com/v1';
export const LOCAL_PRESETS = [
  { id: 'ollama', label: 'Ollama', url: 'http://localhost:11434/v1' },
  { id: 'lmstudio', label: 'LM Studio', url: 'http://localhost:1234/v1' },
  { id: 'llamacpp', label: 'llama.cpp (llama-server)', url: 'http://localhost:8080/v1' },
];
export const CLAUDE_MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (la mejor calidad)' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (más barata)' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (la más barata y rápida)' },
];

const DEFAULTS: MtSettings = {
  // De entrada, solo si el navegador trae su traductor (gratis y en el equipo); los demás se eligen.
  enabled: typeof globalThis !== 'undefined' && 'Translator' in globalThis,
  engine: 'chrome',
  local: { url: LOCAL_PRESETS[0].url, model: '' },
  openai: { auth: 'key', key: '', model: '', url: OPENAI_URL },
  claude: { auth: 'key', key: '', model: CLAUDE_MODELS[0].id },
  gemini: { auth: 'key', key: '', model: '' },
  deepl: { key: '', proxy: '', formality: 'default' },
  google: { key: '' },
};

const isLocal = (url: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/.test(url);

function load(): MtSettings {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    // Antes, la IA local y OpenAI iban juntas («compatible con OpenAI»).
    if (v.engine === 'openai' && v.openai && isLocal(v.openai.url ?? '')) {
      v.local = { url: v.openai.url, model: v.openai.model ?? '' };
      v.openai = undefined;
      v.engine = 'local';
    }
    const out = structuredClone(DEFAULTS);
    for (const k of Object.keys(DEFAULTS) as (keyof MtSettings)[]) {
      if (v[k] === undefined) continue;
      (out as unknown as Record<string, unknown>)[k] = typeof DEFAULTS[k] === 'object' ? { ...(DEFAULTS[k] as object), ...v[k] } : v[k];
    }
    return out;
  } catch { return structuredClone(DEFAULTS); }
}

export const mtSettings = $state<MtSettings>(load());
export function saveMtSettings() {
  try { localStorage.setItem(KEY, JSON.stringify($state.snapshot(mtSettings))); } catch { /* sin almacenamiento */ }
}

/** ¿Estamos en la aplicación de escritorio (Tauri)? Solo ahí se pueden usar las CLI. */
export const isDesktop = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
