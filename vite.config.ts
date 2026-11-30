import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// koma-js se usa desde su código TypeScript (dependencia local file:../koma-js): los cambios en la
// librería se ven al momento, sin compilarla. Solo la parte universal (sin Node).
//
// El validador de referencia es el del repositorio koma, en la versión que koma-js trae como
// submódulo (vendor/koma): así valida exactamente la especificación que implementa koma-js. Solo se
// usa validate.ts (sin Node); sus dependencias se toman de este proyecto.
export default defineConfig({
  plugins: [svelte()],
  resolve: {
    alias: {
      'koma-js': here('./node_modules/koma-js/src/index.ts'),
      'koma-validate': here('./node_modules/koma-js/vendor/koma/validator/src/validate.ts'),
      'ajv-formats': here('./node_modules/ajv-formats'),
      'ajv': here('./node_modules/ajv'),
      'image-size': here('./node_modules/image-size'),
    },
  },
  optimizeDeps: { include: ['ajv/dist/2020.js', 'ajv-formats', 'image-size'] },
  server: { fs: { allow: ['..'] } },
  build: { target: 'es2023', sourcemap: true },
});
