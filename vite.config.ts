import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

// koma-js se usa desde su código TypeScript (dependencia local file:../koma-js): los cambios en la
// librería se ven al momento, sin compilarla. Solo la parte universal (sin Node).
export default defineConfig({
  plugins: [svelte()],
  resolve: {
    alias: { 'koma-js': fileURLToPath(new URL('./node_modules/koma-js/src/index.ts', import.meta.url)) },
  },
  server: { fs: { allow: ['..'] } },
  build: { target: 'es2023', sourcemap: true },
});
