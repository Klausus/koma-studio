// Rotulado de las traducciones (vista de lectura y vista previa del editor): la tipografía, si va en
// mayúsculas, y el ajuste del texto a su bocadillo. Las tipografías van dentro de la aplicación
// (fontsource; OFL-1.1), así que funcionan sin conexión.
import './fonts.ts';

export interface Font { id: string; label: string; family: string; weight: number; note: string }
export const FONTS: Font[] = [
  { id: 'comic-neue', label: 'Comic Neue', family: "'Comic Neue'", weight: 700, note: 'La clásica de cómic, muy legible' },
  { id: 'shantell', label: 'Shantell Sans', family: "'Shantell Sans'", weight: 600, note: 'Rotulada a mano, moderna' },
  { id: 'patrick-hand', label: 'Patrick Hand', family: "'Patrick Hand'", weight: 400, note: 'Manuscrita y estrecha: cabe más texto' },
  { id: 'kalam', label: 'Kalam', family: "'Kalam'", weight: 700, note: 'Manuscrita, con trazo de rotulador' },
  { id: 'bangers', label: 'Bangers', family: "'Bangers'", weight: 400, note: 'De impacto, para gritos y rótulos' },
  { id: 'system', label: 'La del sistema', family: 'system-ui, sans-serif', weight: 600, note: 'Sin estilo de cómic' },
];
/** Gritos y onomatopeyas, siempre con una de impacto. */
export const IMPACT = FONTS.find((f) => f.id === 'bangers')!;

const KEY = 'koma.read.lettering';
function load(): { font: string; upper: boolean } {
  try { return { font: 'comic-neue', upper: true, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { font: 'comic-neue', upper: true }; }
}
export const lettering = $state(load());
export function setLettering(patch: Partial<{ font: string; upper: boolean }>) {
  Object.assign(lettering, patch);
  try { localStorage.setItem(KEY, JSON.stringify($state.snapshot(lettering))); } catch { /* sin almacenamiento */ }
}
export const fontOf = (id: string) => FONTS.find((f) => f.id === id) ?? FONTS[0];
/** La tipografía de un texto según su tipo (gritos y onomatopeyas, la de impacto; rótulos, la del sistema). */
export function fontFor(kind: string | undefined, id = lettering.font): Font {
  if (kind === 'sfx' || kind === 'shout') return IMPACT;
  return fontOf(id);
}

export { fitText, insideShape, type Fit } from './lettering-fit.ts';
