// ONNX Runtime Web, variante que carga el motor (.wasm) de la carpeta indicada (vite.config.ts).
declare module 'ort-wasm' {
  export * from 'onnxruntime-web';
}

// ONNX Runtime Web con WebGPU (la profundidad en la GPU); carga su motor (.asyncify.wasm) igual.
declare module 'ort-webgpu' {
  export * from 'onnxruntime-web';
}
