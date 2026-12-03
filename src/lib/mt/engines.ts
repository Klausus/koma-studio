// Los motores de traducción automática y su descripción para los Ajustes.
import { bergamotEngine } from './bergamot.ts';
import { chromeEngine } from './chrome.ts';
import { claudeEngine } from './claude.ts';
import { deeplEngine } from './deepl.ts';
import { geminiEngine } from './gemini.ts';
import { googleEngine } from './google.ts';
import { localEngine, openaiEngine } from './openai.ts';
import type { EngineId, MtEngine } from './types.ts';

export const ENGINES: Record<EngineId, MtEngine> = { chrome: chromeEngine, bergamot: bergamotEngine, local: localEngine, openai: openaiEngine, claude: claudeEngine, gemini: geminiEngine, deepl: deeplEngine, google: googleEngine };

export interface EngineInfo { id: EngineId; name: string; where: 'local' | 'cloud'; context: boolean; note: string }
export const ENGINE_INFO: EngineInfo[] = [
  { id: 'chrome', name: 'Traductor de Chrome', where: 'local', context: false, note: 'Gratis y sin que el texto salga del equipo. Solo Chrome y Edge de escritorio. Frase a frase, sin contexto.' },
  { id: 'bergamot', name: 'Firefox Translations', where: 'local', context: false, note: 'Modelos abiertos de Mozilla (Bergamot): gratis, sin conexión y en cualquier navegador. Se instala el motor (5 MB) y cada idioma (25–38 MB por sentido). Entre dos idiomas que no son el inglés, pasa por él. Frase a frase.' },
  { id: 'local', name: 'IA local', where: 'local', context: true, note: 'Ollama, LM Studio o llama.cpp en tu equipo: gratis y privado, si tienes un modelo y memoria para él. Recibe la página entera y lo ya traducido.' },
  { id: 'claude', name: 'Claude', where: 'cloud', context: true, note: 'Anthropic, con tu clave o la CLI. La mejor calidad para cómic: tono, nombres, frases partidas entre bocadillos. Unos céntimos por tomo.' },
  { id: 'openai', name: 'OpenAI', where: 'cloud', context: true, note: 'Con tu clave o la CLI. Recibe la página entera y lo ya traducido.' },
  { id: 'gemini', name: 'Gemini', where: 'cloud', context: true, note: 'Google, con tu clave de AI Studio o la CLI de Antigravity. Recibe la página entera y lo ya traducido.' },
  { id: 'deepl', name: 'DeepL', where: 'cloud', context: false, note: 'Con tu clave (la gratuita da 500.000 caracteres al mes). Frase a frase, con la página como contexto. En la web necesita un proxy.' },
  { id: 'google', name: 'Google Translate', where: 'cloud', context: false, note: 'Con tu clave de Google Cloud. Frase a frase, rápido.' },
];
