// Claude (Anthropic) con la clave del propio usuario: la mejor calidad para cómic, porque recibe la
// página entera y lo ya traducido. El texto (nunca las imágenes) sale hacia la API de Anthropic.
// La clave se guarda solo en este navegador; por eso el SDK se usa desde él (dangerouslyAllowBrowser).
import { cliCredential } from './cli.ts';
import { mtSettings } from './settings.svelte.ts';
import { parseResult, RESULT_SCHEMA, systemPrompt, userPrompt } from './prompt.ts';
import { MtError, type MtEngine } from './types.ts';

export const claudeEngine: MtEngine = {
  id: 'claude',
  batch: 60,
  label: () => `Claude (${mtSettings.claude.model})`,
  async check() {
    if (mtSettings.claude.auth === 'key' && !mtSettings.claude.key.trim()) return { ok: false, why: 'Falta la clave de la API de Anthropic (en Ajustes).' };
    return { ok: true };
  },
  async translate(req) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    // Con la CLI (solo en escritorio): un token de corta duración de `ant auth login`, como OAuth.
    const client = mtSettings.claude.auth === 'cli'
      ? new Anthropic({ authToken: await cliCredential('claude'), defaultHeaders: { 'anthropic-beta': 'oauth-2025-04-20' }, dangerouslyAllowBrowser: true })
      : new Anthropic({ apiKey: mtSettings.claude.key.trim(), dangerouslyAllowBrowser: true });
    const model = mtSettings.claude.model;
    // Si un filtro de seguridad rechaza la petición, la API la repite con el modelo de respaldo que
    // toque (no lo hay para Haiku).
    const fallback = model === 'claude-haiku-5-5' ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const };
    try {
      const res = await client.beta.messages.create({
        model,
        max_tokens: 16000,
        system: systemPrompt(req.from, req.to),
        messages: [{ role: 'user', content: userPrompt(req) }],
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: RESULT_SCHEMA } },
        ...fallback,
      }, { signal: req.signal });
      if (res.stop_reason === 'refusal') throw new MtError('Claude no ha querido traducir estos textos.');
      const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
      return parseResult(text, req);
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) throw new MtError('La clave de Anthropic no es válida.');
      if (e instanceof Anthropic.RateLimitError) throw new MtError('Demasiadas peticiones a Claude: espera un poco.');
      if (e instanceof Anthropic.APIConnectionError) throw new MtError('No se ha podido conectar con Claude.');
      throw e;
    }
  },
};
