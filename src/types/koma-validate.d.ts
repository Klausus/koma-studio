// Tipos del validador de referencia (koma/validator/src/types.ts), que se importa por alias desde
// el submódulo de koma-js. Se declaran aquí para no comprobar con este proyecto el código del validador.
declare module 'koma-validate' {
  export type Level = 'error' | 'warning';
  export interface Issue { rule: string; level: Level; file: string; path: string; message: string }
  export interface Result { label: string; valid: boolean; issues: Issue[] }
  export interface Package {
    label: string;
    manifestFile: string;
    manifest: Uint8Array | undefined;
    read(path: string): Uint8Array | undefined;
    readHead?(path: string, n: number): Uint8Array | undefined;
    files: Set<string>;
    manifestOnly: boolean;
    externalTranslations: { file: string; raw: Uint8Array }[];
    comicInfo?: string;
  }
  export function validatePackage(pkg: Package): Result;
}
