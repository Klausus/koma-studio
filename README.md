# Koma Studio

Editor de [Koma](https://github.com/Klausus/koma): prepara cómics, mangas y webtoons para leerlos viñeta a viñeta y en tu idioma.

**Todo ocurre en tu equipo.** Los cómics se leen con la API de ficheros del navegador, por partes, y nunca se suben a ningún sitio. Se distribuirá como aplicación instalable (PWA) o de escritorio (Tauri).

## Estado

Primera versión en desarrollo (Fase 3 de la [hoja de ruta](https://github.com/Klausus/koma/blob/main/docs/PROYECTO.md)).

- **Abrir:** CBZ (normal o Koma), carpetas de imágenes, EPUB, PDF de páginas-imagen, ACBF, Divina, y volúmenes de Mokuro o PanelReader con su JSON. Se pueden arrastrar a la ventana. Los CBR se convierten antes con `koma import`.
- **Asistente de primeros pasos.** Lee todo lo que trae el archivo (`koma.json`, `ComicInfo.xml`, EPUB, PDF…) y lo que se deduce del nombre del archivo o de la forma de las páginas. Después pide confirmar o completar:
  1. tipo de obra, con el sentido de lectura y una vista previa de una doble página real;
  2. la obra: serie, tomo o capítulo, número y título;
  3. el idioma de las imágenes;
  4. los capítulos, con la miniatura de su primera página;
  5. créditos y ficha: autoría, géneros, etiquetas y sinopsis.

  Cada dato dice de dónde salió ("De ComicInfo.xml", "Del nombre del archivo"…), todo se puede saltar y todo se puede cambiar después.
- **Viñetas:** detección automática en una página, en todas o en toda la tira de un webtoon. Además:
  - dibujo y ajuste de rectángulos, elipses y polígonos, con cambio de forma y vértices;
  - orden de lectura visible, que se cambia arrastrando o se calcula según el sentido de lectura.
- **Textos:** detección automática de bocadillos y cartelas, y regiones dibujadas a mano. Además:
  - cada región con su tipo, su viñeta, su fondo y su color;
  - la transcripción del texto de las imágenes y las traducciones, con su procedencia;
  - vista previa del rotulado.
- **Tira completa (webtoon):** la tira entera seguida, con las viñetas y los textos encima y los cortes entre tramos como líneas que se arrastran, se añaden con un clic o se quitan. Un corte que parte una viñeta o un texto sale en rojo. Además:
  - «Llevar los cortes a los huecos» mueve solo los cortes que parten algo; «Cortar de nuevo» corta la tira entera en tramos de un alto máximo, siempre por los huecos entre viñetas;
  - los inicios de capítulo no se mueven;
  - al aplicar, solo se rehacen las imágenes de los tramos que cambian. Los demás se conservan tal cual. Las viñetas, los textos y las traducciones se mantienen; se puede deshacer;
  - los tramos nuevos van en PNG sin pérdida (con un codificador propio, ocupan casi lo mismo que los originales) o, con originales JPEG o WebP, en su formato al 95 %. En un Mac con A18 Pro, 22 tramos PNG se cortan en 46 en 6 s, y en JPEG en 2 s.
- **Índice:** en la pestaña Índice del editor, cada capítulo, episodio o portada con su tipo, número y título, y las páginas que abarca. Se empiezan y se mueven desde la página que se está viendo («Empieza aquí»); al quitar uno, el anterior se alarga. Si se está escribiendo una traducción, también se traduce el título.
- **Ficha:** tipo de obra y sentido de lectura, la obra (serie, tomo o capítulo, número, título), créditos, géneros, etiquetas y sinopsis, editables desde el editor. Los textos que haya en otros idiomas se conservan.
- **Traducir:** vista con todos los textos del cómic en orden de lectura, el original y la traducción en dos columnas, y la página encuadrada en la viñeta del texto que se traduce (con la traducción rotulada encima, si se quiere). Intro pasa al siguiente texto, también de una página a otra; Mayús+Intro hace un salto de línea, y Alt+↑/↓ va al anterior o al siguiente. Además, el progreso, «solo los que faltan», copiar el original (nombres, onomatopeyas) y corregir la transcripción o leerla con OCR desde la misma fila.
- **Vista de lectura:** recorre el cómic viñeta a viñeta o página a página, también en webtoon, con la traducción que se elija pintada encima y, si hay mapas de profundidad, con paralaje.
- **Profundidad (paralaje):** calcula un mapa de profundidad por página (extensión `depth` de Koma), viñeta a viñeta. Al leer, el dibujo se mueve un poco con el ratón, el dedo, el giroscopio o en automático, y los bordes, las calles y los textos quedan quietos. Avisa si las viñetas o los textos cambian después de calcularlo.
- **Guardar:** el CBZ completo (koma.json, traducciones, ComicInfo.xml coherente, imágenes sin recomprimir salvo los tramos que se hayan vuelto a cortar y `koma.pack` con los mapas de profundidad) o solo los datos junto al CBZ original: el manifiesto externo `.koma.json`, las traducciones nuevas o cambiadas como paquetes `.koma.<id>.json` y los mapas en `.koma.pack`. Para abrirlos, se eligen junto con el CBZ.
  - Se valida en vivo con el validador de referencia.
  - Se hace una copia local para recuperar el trabajo si se cierra la pestaña.
  - Deshacer y rehacer funcionan en todo.

## Reconocimiento de texto (OCR)

Lee el texto de los bocadillos y lo escribe en la transcripción. Funciona en tu equipo con [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) (modelos PP-OCRv5 de reconocimiento, versión ONNX oficial de PaddlePaddle) sobre [ONNX Runtime Web](https://onnxruntime.ai/). Las líneas de cada bocadillo las separa el propio editor.

- **No va dentro de la aplicación.** El motor (15 MB) y cada idioma (8–17 MB) se instalan cuando hacen falta. Hay tres formas: desde la portada, que lo ofrece al empezar; desde el editor, al pulsar «Leer el texto»; o desde Ajustes, para elegir motor e idiomas. Se descargan de la propia aplicación y después funcionan sin conexión.
- **Idiomas:** alfabeto latino (español, inglés, francés…), chino y japonés horizontal, coreano y cirílico. El japonés vertical del manga llegará con manga-ocr, como descarga voluntaria de la aplicación de escritorio.
- **En segundo plano y en paralelo:** lee en la CPU, en workers (el editor no se bloquea) y varias páginas a la vez según los núcleos del equipo; se puede cambiar en Ajustes. La GPU y el Neural Engine no compensan con este modelo (medido: la GPU ahorra un 30 % y Core ML lee peor).
- **Español:** solo letras (con Ñ y Ç), acentos agudos en las vocales (uno por palabra), cifras y los signos . , ; : ! ? ¡ ¿, comillas y guion; sin diéresis, paréntesis ni símbolos raros. Añade el «¡» o «¿» que falta y une las palabras partidas con guion.
- **Diccionario (opcional, español):** revisa las palabras con el diccionario del país de la transcripción (Hunspell de LibreOffice, 23 países) y las palabras más usadas en subtítulos. Corrige lo claro (un acento, una letra de más o confundida, «¡» leído como «I») y marca para revisar lo que no está en el diccionario. Los nombres que se repiten valen.
- **Revisión:** los textos leídos con poca seguridad, o corregidos o dudosos según el diccionario, se marcan como «Revisar».
- **Herramienta anotada:** queda en la transcripción (`source.tool`).

`npm run ocr:assets` prepara el motor y los modelos en `public/ocr/`: los modelos se descargan fijados por commit y se comprueba su huella SHA-256. Lo hacen solos `npm run dev` y `npm run build`.

## Profundidad (paralaje)

Calcula en tu equipo la profundidad de cada viñeta con [Depth Anything V2 Small](https://huggingface.co/depth-anything/Depth-Anything-V2-Small) (versiones ONNX de onnx-community, Apache-2.0), en segundo plano, sin bloquear el editor.

- **Elige solo dónde calcular, según el equipo** (se puede cambiar en Ajustes):
  - en la **GPU** con WebGPU y el modelo fp16 (50 MB) si la GPU admite media precisión, o fp32 (99 MB) si no;
  - en la **CPU** con el modelo int8 (27 MB) y varias páginas a la vez si no hay GPU útil. Si la GPU falla o va más lenta que la CPU, se pasa a la CPU y se recuerda.

  En un Mac con A18 Pro: 0,6 s por página en la GPU, 3,3 s en la CPU con 4 páginas a la vez.
- **Se instala aparte,** como el OCR, y solo lo que use el equipo: al calcular la primera vez o desde Ajustes.
- **Viñeta a viñeta:** cada viñeta se calcula y se normaliza por separado, sin contar los textos, y se compone un mapa gris de 768 px (unos 50–75 KB por página).
- **Al leer no hace falta ningún modelo:** la vista de lectura pinta la página y su mapa con WebGL2. Empieza desactivada si el sistema pide reducir el movimiento.

## Aplicación instalable (PWA)

La versión compilada (`npm run build`) es una aplicación web instalable:

- funciona **sin conexión** una vez abierta: un service worker guarda la aplicación, nunca los cómics;
- se puede **instalar** desde el navegador y se abre en su propia ventana;
- en Chrome y Edge, con la aplicación instalada, abre los **CBZ, EPUB y PDF con doble clic** o con «Abrir con»;
- avisa cuando hay una **versión nueva** y se actualiza al pulsar «Actualizar».

Usa rutas relativas, así que se puede publicar en cualquier carpeta de un servidor estático. Los iconos PNG de `public/` se generan a partir de los SVG.

## Desarrollo

Necesita Node ≥ 22.12 y [koma-js](https://github.com/Klausus/koma-js) en la carpeta de al lado (`../koma-js`), con su submódulo de la especificación. El editor usa directamente el código TypeScript de koma-js, así que los cambios en la librería se ven al momento. La validación usa el validador de referencia que trae ese submódulo.

```sh
git clone https://github.com/Klausus/koma-js.git
git -C koma-js submodule update --init
git clone https://github.com/Klausus/koma-studio.git
cd koma-studio
```

```sh
npm install
npm run dev      # http://localhost:5173
npm run check    # tipos y accesibilidad (svelte-check)
npm test         # pruebas de la lógica
npm run build    # versión instalable, en dist/
npm run preview  # para probarla (el service worker solo se registra en la versión compilada)
```

Svelte 5, Vite y TypeScript. Sin dependencias de interfaz ni fuentes descargadas: funciona sin conexión.

## Licencia

MIT o Apache-2.0, a tu elección.

Para el OCR se distribuyen los modelos PP-OCRv5 de PaddlePaddle (Apache-2.0), ONNX Runtime Web (MIT), nspell (MIT), los diccionarios de español de LibreOffice (RLA-ES: MPL 1.1, LGPL 3 o GPL 3) y la lista de frecuencias de FrequencyWords (CC BY-SA 4.0); para la profundidad, Depth Anything V2 Small (Apache-2.0).
