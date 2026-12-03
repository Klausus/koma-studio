import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/**
 * Genera el service worker al compilar (pwa/service-worker.js) con la lista de todo lo que hay que
 * guardar para funcionar sin conexión y una versión que cambia cuando cambia cualquier fichero.
 */
function serviceWorker(): Plugin {
  return {
    name: 'koma-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const built = Object.values(bundle)
        .filter((f) => !f.fileName.endsWith('.map'))
        .map((f) => ({ name: f.fileName, data: f.type === 'chunk' ? f.code : f.source }));
      // public/ocr/ (motor y modelos de OCR) no se guarda al instalar la aplicación: se instala aparte.
      const pub = readdirSync(here('./public')).filter((n) => !n.startsWith('.') && statSync(here(`./public/${n}`)).isFile());
      const template = readFileSync(here('./pwa/service-worker.js'), 'utf8');
      const hash = createHash('sha256').update(template);
      for (const f of built) hash.update(f.name).update(typeof f.data === 'string' ? f.data : Buffer.from(f.data));
      for (const n of pub) hash.update(n).update(readFileSync(here(`./public/${n}`)));
      // Las tipografías en .woff solo son para navegadores sin .woff2: no se guardan al instalar.
      const assets = ['./', ...built.map((f) => f.name).filter((n) => n !== 'index.html' && !n.endsWith('.woff')), ...pub].map((n) => (n === './' ? n : `./${n}`));
      const source = template
        .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace('__ASSETS__', JSON.stringify(assets));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

// koma-js se usa desde su código TypeScript (dependencia local file:../koma-js): los cambios en la
// librería se ven al momento, sin compilarla. Solo la parte universal (sin Node).
//
// El validador de referencia es el del repositorio koma, en la versión que koma-js trae como
// submódulo (vendor/koma): así valida exactamente la especificación que implementa koma-js. Solo se
// usa validate.ts (sin Node); sus dependencias se toman de este proyecto.
export default defineConfig({
  // Rutas relativas: la aplicación funciona igual en la raíz de un dominio o en una subcarpeta.
  base: './',
  plugins: [svelte(), serviceWorker()],
  resolve: {
    alias: {
      // La carpeta real, no node_modules/koma-js: Vite versiona (?v=) y deja en la caché del navegador
      // para siempre lo que viene de node_modules, y los cambios en koma-js no se verían.
      'koma-js': here('../koma-js/src/index.ts'),
      'koma-validate': here('../koma-js/vendor/koma/validator/src/validate.ts'),
      'ajv-formats': here('./node_modules/ajv-formats'),
      'ajv': here('./node_modules/ajv'),
      'image-size': here('./node_modules/image-size'),
      // ONNX Runtime sin el motor incrustado: lo carga de ocr/ort/, que se instala aparte.
      'ort-wasm': here('./node_modules/onnxruntime-web/dist/ort.wasm.min.mjs'),
      'ort-webgpu': here('./node_modules/onnxruntime-web/dist/ort.webgpu.min.mjs'),
    },
  },
  optimizeDeps: { include: ['ajv/dist/2020.js', 'ajv-formats', 'image-size', 'nspell'], exclude: ['koma-js'] },
  server: { fs: { allow: ['..'] } },
  // El worker de la profundidad carga ONNX Runtime con import(): necesita módulos ES.
  worker: { format: 'es' },
  build: { target: 'es2023', sourcemap: true, chunkSizeWarningLimit: 800 },
});
