// Prepara en public/ocr/ lo que la aplicación ofrece instalar para el OCR y la profundidad: el motor de
// ONNX Runtime (de node_modules), los modelos PP-OCRv5 oficiales de PaddlePaddle con su diccionario de
// caracteres en chars.json, y Depth Anything V2 Small. Los modelos vienen de Hugging Face, fijados por
// commit y comprobados por su huella SHA-256.
// Lo que ya está y coincide no se vuelve a descargar. public/ocr/ no se versiona.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEPTH_MODELS, FACE, MODELS, RUNTIME, RUNTIME_GPU, TEXT_DET } from '../src/lib/ocr/packs.ts';
import { DICTS } from '../src/lib/ocr/dictionaries.ts';
import { BERGAMOT_RUNTIME } from '../src/lib/mt/bergamot-packs.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = (p: string) => join(root, 'public', p);
const sha256 = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

// Motores (CPU y GPU)
for (const f of [...RUNTIME.files, ...RUNTIME_GPU.files]) {
  const from = join(root, 'node_modules/onnxruntime-web/dist', f.path.split('/').pop()!);
  mkdirSync(dirname(pub(f.path)), { recursive: true });
  copyFileSync(from, pub(f.path));
}

/** Lista YAML de caracteres (`character_dict:` en inference.yml), sin depender de un parser YAML. */
function parseDict(yml: string): string[] {
  const lines = yml.split('\n');
  const start = lines.findIndex((l) => /^\s*character_dict:\s*$/.test(l));
  if (start < 0) throw new Error('inference.yml sin character_dict');
  const out: string[] = [];
  for (const l of lines.slice(start + 1)) {
    const m = /^\s*- (.*)$/.exec(l);
    if (!m) { if (l.trim() === '') continue; break; }
    let v = m[1];
    if (v.startsWith("'") && v.endsWith("'") && v.length >= 2) v = v.slice(1, -1).replace(/''/g, "'");
    else if (v.startsWith('"') && v.endsWith('"')) v = JSON.parse(v);
    out.push(v);
  }
  return out;
}

for (const m of MODELS) {
  const s = m.source!;
  const onnx = pub(`ocr/${m.id}/model.onnx`), chars = pub(`ocr/${m.id}/chars.json`);
  mkdirSync(dirname(onnx), { recursive: true });
  const base = `https://huggingface.co/${s.repo}/resolve/${s.revision}`;
  if (!existsSync(onnx) || sha256(readFileSync(onnx)) !== s.sha256) {
    process.stdout.write(`OCR: descargando ${m.label} (${(m.files[0].size / 1e6).toFixed(1)} MB)… `);
    const bytes = new Uint8Array(await (await fetch(`${base}/inference.onnx`)).arrayBuffer());
    if (sha256(bytes) !== s.sha256) throw new Error(`${m.id}: la huella del modelo no coincide`);
    writeFileSync(onnx, bytes);
    console.log('ok');
  }
  if (!existsSync(chars)) {
    const dict = parseDict(await (await fetch(`${base}/inference.yml`)).text());
    writeFileSync(chars, JSON.stringify({ model: s.repo, revision: s.revision, chars: dict }));
  }
}
// Profundidad (paralaje): un fichero ONNX por versión (CPU int8, GPU fp16 y fp32), la detección de texto
// y la de la cara (paralaje con la cámara).
for (const d of [...DEPTH_MODELS, TEXT_DET, FACE]) {
  const s = d.source!;
  const onnx = pub(d.files[0].path);
  mkdirSync(dirname(onnx), { recursive: true });
  if (!existsSync(onnx) || sha256(readFileSync(onnx)) !== s.sha256) {
    process.stdout.write(`Descargando ${d.label} (${(d.files[0].size / 1e6).toFixed(1)} MB)… `);
    const bytes = new Uint8Array(await (await fetch(`https://huggingface.co/${s.repo}/resolve/${s.revision}/${s.file}`)).arrayBuffer());
    if (sha256(bytes) !== s.sha256) throw new Error(`${d.id}: la huella del modelo no coincide`);
    writeFileSync(onnx, bytes);
    console.log('ok');
  }
}
// Diccionarios del OCR en español (frecuencias y Hunspell por país).
for (const d of DICTS) {
  for (const [i, f] of d.files.entries()) {
    const { url, sha256: hash } = d.urls[i];
    const dest = pub(f.path);
    mkdirSync(dirname(dest), { recursive: true });
    if (existsSync(dest) && sha256(readFileSync(dest)) === hash) continue;
    const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
    if (sha256(bytes) !== hash) throw new Error(`${d.id}: la huella de ${f.path} no coincide`);
    writeFileSync(dest, bytes);
  }
}
// Motor de traducción en el equipo (Bergamot, de Mozilla; MPL-2.0): el worker del paquete npm, tal cual.
for (const f of BERGAMOT_RUNTIME.files) {
  mkdirSync(dirname(pub(f.path)), { recursive: true });
  copyFileSync(join(root, 'node_modules/@browsermt/bergamot-translator/worker', f.path.split('/').pop()!), pub(f.path));
}
console.log('OCR: motor, modelos y diccionarios listos en public/ocr/');
