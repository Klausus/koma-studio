// Entrar en un servicio con la sesión de su CLI en vez de con una clave de API. Solo es posible en la
// aplicación de escritorio (Tauri): el navegador no puede ejecutar programas ni leer sus credenciales.
// Plan para Tauri:
// - Claude: `ant auth print-credentials --access-token` (tras `ant auth login`) da un token de corta
//   duración, que va como `Authorization: Bearer` con la cabecera `anthropic-beta: oauth-2025-04-20`.
// - OpenAI: la credencial con la que funciona la CLI de OpenAI del equipo.
// - Gemini: la sesión de la CLI de Antigravity.
// Se cobra igual que con clave (la cuenta de la API de cada servicio).
import { isDesktop } from './settings.svelte.ts';
import { MtError } from './types.ts';

export const CLI_NAME: Record<'openai' | 'claude' | 'gemini', string> = { openai: 'la CLI de OpenAI', claude: 'la CLI de Anthropic (ant)', gemini: 'la CLI de Antigravity' };

export async function cliCredential(engine: 'openai' | 'claude' | 'gemini'): Promise<string> {
  if (!isDesktop()) throw new MtError(`Usar ${CLI_NAME[engine]} solo es posible en la aplicación de escritorio. En la web, usa una clave de API (en Ajustes).`);
  throw new MtError(`Usar ${CLI_NAME[engine]} llegará con la aplicación de escritorio.`);
}
