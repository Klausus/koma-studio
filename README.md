# Koma Studio

Editor de [Koma](https://github.com/Klausus/koma): prepara cómics, mangas y webtoons para leerlos viñeta a viñeta y en tu idioma.

**Todo ocurre en tu equipo.** Los cómics se leen con la API de ficheros del navegador, por partes, y nunca se suben a ningún sitio. La única excepción la eliges tú: si activas una traducción automática en la nube (Claude, DeepL, Google o un servicio compatible con OpenAI), le llegan los textos que se traducen, nunca las imágenes. Se distribuirá como aplicación instalable (PWA) o de escritorio (Tauri).

## Estado

Primera versión en desarrollo (Fase 3 de la [hoja de ruta](https://github.com/Klausus/koma/blob/main/docs/PROYECTO.md)).

**Lector y editor.** Al cargar pregunta qué quieres hacer: **leer cómics** o **prepararlos**. Con «Recordar mi elección» entra directamente la próxima vez; se cambia desde la portada de cada modo. Quien solo lee no ve el editor ni descarga modelos.

- **Lector:** abrir un cómic (archivo, carpeta de imágenes o arrastrándolo) y leerlo en la vista de lectura del editor: viñeta a viñeta o página a página, con la traducción que se elija y el paralaje si tiene mapas. «Preparar en el editor» lo pasa al editor sin volver a abrirlo. Además:
  - **traducción automática al leer:** si el cómic trae el texto transcrito, se puede leer en el idioma del navegador (o en español o inglés) aunque no traiga esa traducción. Se traduce la página que se lee y la siguiente, con el motor de Ajustes o, si no hay ninguno elegido, con el traductor del navegador (Chrome y Edge) o Firefox Translations (en el equipo, se instala desde el propio lector, 32 MB por par de idiomas). Lo traducido se guarda en el navegador y no se vuelve a pedir. En un Mac con A18 Pro, con Firefox Translations, las dos primeras páginas de Akira (28 textos) en 1 s;
  - **leídos hace poco:** por dónde ibas en cada cómic. En Chrome y Edge se reabren con un clic (se guarda el acceso al archivo; el navegador puede volver a pedir permiso); en Firefox y Safari hay que elegir el archivo otra vez y sigue por donde ibas. Se pueden quitar de la lista;
  - **modo E Ink**, para pantallas de tinta electrónica: en blanco y negro, sin animaciones ni paralaje, y con la pantalla en negro un instante cada tantos pasos (cada paso, cada 5, cada 10 o nunca) para borrar los restos. Se activa solo si el navegador dice que la pantalla es lenta (`update: slow`);
  - las opciones secundarias (letra, mayúsculas, intensidad de la profundidad, página entera, oscurecer el resto, E Ink) están en «Opciones», para que la barra quepa.
- **Editor:** todo lo que sigue.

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
- **Textos:** detección automática del texto y regiones dibujadas a mano. Con el modelo de detección de texto (PP-OCRv5 det, 4,8 MB, se ofrece instalarlo la primera vez) encuentra también cartelas oscuras, texto suelto sobre el dibujo y onomatopeyas, no marca caras como bocadillos y comprueba con el OCR lo dudoso; sin él, los bocadillos claros con contorno. Se ejecuta en la GPU (WebGPU) o en la CPU: en automático, lo más rápido de este equipo, medido la primera vez (en un Mac con A18 Pro, en Chrome, la GPU: 141 ms por página frente a 720 en la CPU; 5 tramos de webtoon en unos 5 s). Además:
  - cada región con su tipo, su viñeta, su fondo y su color;
  - la transcripción del texto de las imágenes y las traducciones, con su procedencia;
  - vista previa del rotulado.
- **Tira completa (webtoon):** la tira entera seguida, con las viñetas y los textos encima y los cortes entre tramos como líneas que se arrastran, se añaden con un clic o se quitan. Un corte que parte una viñeta o un texto sale en rojo. Además:
  - «Llevar los cortes a los huecos» mueve solo los cortes que parten algo; «Cortar de nuevo» corta la tira entera en tramos de un alto máximo, siempre por los huecos entre viñetas;
  - los inicios de capítulo no se mueven;
  - al aplicar, solo se rehacen las imágenes de los tramos que cambian. Los demás se conservan tal cual. Las viñetas, los textos y las traducciones se mantienen; se puede deshacer;
  - los tramos nuevos van en PNG sin pérdida o, con originales JPEG o WebP, en su formato: en JPEG, con las mismas tablas de cuantización que el original (la misma calidad); en WebP, al 90 %. PNG y JPEG se codifican en segundo plano con los codificadores de koma-js y ocupan casi lo mismo que los originales (un 2–5 % más en dos webtoons comerciales). En un Mac con A18 Pro, en Chrome: un capítulo en JPEG de 39 tramos se corta en 91 en 2,4 s (un 1 % más que los originales), y uno en PNG de 37 tramos en 84 en 29 s (un 4,9 % más; el PNG se comprime al máximo).
- **Índice:** en la pestaña Índice del editor, cada capítulo, episodio o portada con su tipo, número y título, y las páginas que abarca. Se empiezan y se mueven desde la página que se está viendo («Empieza aquí»); al quitar uno, el anterior se alarga. Si se está escribiendo una traducción, también se traduce el título.
- **Ficha:** tipo de obra y sentido de lectura, la obra (serie, tomo o capítulo, número, título), créditos, géneros, etiquetas y sinopsis, editables desde el editor. Los textos que haya en otros idiomas se conservan.
- **Traducir:** vista con todos los textos del cómic en orden de lectura, el original y la traducción en dos columnas, y la página encuadrada en la viñeta del texto que se traduce (con la traducción rotulada encima, si se quiere). Intro pasa al siguiente texto, también de una página a otra; Mayús+Intro hace un salto de línea, y Alt+↑/↓ va al anterior o al siguiente. Además, el progreso, «solo los que faltan», copiar el original (nombres, onomatopeyas) y corregir la transcripción o leerla con OCR desde la misma fila.
- **Traducción automática (sugerencias):** en la vista Traducir, una sugerencia bajo cada texto, que se acepta con Ctrl+Intro (y pasa al siguiente), o «Sugerir todo», que rellena los que faltan y los marca «Automática · revisar» hasta que se tocan. Nada se escribe solo. Motores, a elegir en Ajustes:
  - **En tu equipo:** **Firefox Translations** (Bergamot, de Mozilla: en cualquier navegador y sin conexión; se instala el motor, 5 MB, y cada idioma, 25–38 MB por sentido, y entre dos idiomas que no son el inglés pasa por él), el **traductor de Chrome** (Translator API; solo Chrome y Edge de escritorio) y la **IA local** (Ollama, LM Studio o llama.cpp). Los dos primeros traducen frase a frase; como el rotulado en mayúsculas los confunde, el texto se les pasa en minúsculas y la traducción vuelve en mayúsculas.
  - **En la nube:** **Claude**, **OpenAI** y **Gemini**, con clave de API o, en la aplicación de escritorio, con la sesión de su CLI (`ant`, la de OpenAI y la de Antigravity); **DeepL** y **Google Translate**, con clave. DeepL no admite llamadas desde el navegador: en la web necesita un proxy.

  Los modelos de lenguaje (IA local, Claude, OpenAI y Gemini) reciben la página entera, el título y tipo de obra y lo ya traducido antes (lo revisado, no lo automático sin tocar), para mantener el tono, los nombres y las frases partidas entre bocadillos. DeepL recibe la página como contexto. Los modelos de OpenAI, Gemini y la IA local se eligen de la lista que da cada servicio. Las claves se guardan solo en el navegador, nunca en el cómic.
- **Ajustes por categorías:** reconocimiento de texto, traducción automática, profundidad y aplicación, cada una con un resumen de cómo está.
- **Vista de lectura:** recorre el cómic viñeta a viñeta o página a página, también en webtoon, con la traducción que se elija pintada encima y, si hay mapas de profundidad, con paralaje.
  - La traducción se rotula dentro de cada bocadillo con el mayor tamaño con el que todas sus líneas caben en su forma (elipse, polígono o rectángulo), con un 10 % de margen por si la forma no se ajusta del todo; los textos largos se hacen más pequeños y se reparten en líneas más estrechas. Tipografías a elegir, incluidas en la aplicación: Comic Neue, Shantell Sans, Patrick Hand, Kalam, Bangers (siempre en gritos y onomatopeyas) o la del sistema, en mayúsculas o no. La vista previa del editor usa la misma.
- **Profundidad (paralaje):** calcula un mapa de profundidad por página (extensión `depth` de Koma), viñeta a viñeta. Al leer, el dibujo se mueve un poco con el ratón, el dedo, el giroscopio, la cabeza (por la cámara) o en automático, y los bordes, las calles y los textos quedan quietos. Avisa si las viñetas o los textos cambian después de calcularlo.
- **Guardar:** el CBZ completo (koma.json, traducciones, ComicInfo.xml coherente, imágenes sin recomprimir salvo los tramos que se hayan vuelto a cortar y `koma.pack` con los mapas de profundidad) o solo los datos junto al CBZ original: el manifiesto externo `.koma.json`, las traducciones nuevas o cambiadas como paquetes `.koma.<id>.json` y los mapas en `.koma.pack`. Para abrirlos, se eligen junto con el CBZ.
  - Se valida en vivo con el validador de referencia.
  - Se hace una copia local para recuperar el trabajo si se cierra la pestaña.
  - Deshacer y rehacer funcionan en todo.

## Reconocimiento de texto (OCR)

Lee el texto de los bocadillos y lo escribe en la transcripción. Funciona en tu equipo con [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) (modelos PP-OCRv5 de reconocimiento, versión ONNX oficial de PaddlePaddle) sobre [ONNX Runtime Web](https://onnxruntime.ai/). Las líneas de cada bocadillo las separa el propio editor.

- **No va dentro de la aplicación.** El motor (15 MB) y cada idioma (8–17 MB) se instalan cuando hacen falta. Se descargan de la propia aplicación y después funcionan sin conexión.
- **Preparar las páginas automáticamente:** al terminar el asistente, el editor ofrece hacer en todo el cómic las viñetas, los bocadillos y textos, la lectura con OCR y la profundidad, marcando cuáles, con el tiempo aproximado de cada una y del total según las páginas (los tramos altos de webtoon cuentan por varias) y el ritmo de este equipo, que se mide cada vez y afina la siguiente estimación. Instala antes lo que falte, va en orden con su progreso y se puede parar; al terminar, el editor. También se puede ir al editor sin preparar nada. En un Mac con A18 Pro, las cuatro cosas en 5 páginas de manga, unos 19 s (estimado: 21 s).
- **Asistente de complementos:** al abrir la aplicación, si falta algún apartado (el OCR con al menos un alfabeto, la detección de texto, los diccionarios de español si el navegador está en español, la profundidad), se abre una lista con lo recomendado ya marcado por el idioma del navegador y la GPU del equipo: marcar recomendados, todos o ninguno, instalar, cerrar sin instalar o no volver a preguntar. Lo instalado sale marcado y no se puede cambiar; lo que necesita cada cosa (su motor) se instala con ella. Un apartado está listo con lo mínimo (un alfabeto cualquiera, el diccionario de un país cualquiera): los demás son opcionales y no hacen saltar el aviso. Desde la portada se vuelve a abrir mientras falte algo; también se instala desde el editor, al pulsar «Leer el texto» o «Detectar bocadillos», y desde Ajustes.
- **Idiomas:** alfabeto latino (español, inglés, francés…), chino y japonés horizontal, coreano y cirílico. El japonés vertical del manga llegará con manga-ocr, como descarga voluntaria de la aplicación de escritorio.
- **En segundo plano y en paralelo:** lee en la CPU, en workers (el editor no se bloquea) y varias páginas a la vez según los núcleos del equipo; se puede cambiar en Ajustes. La GPU y el Neural Engine no compensan con este modelo (medido: la GPU ahorra un 30 % y Core ML lee peor).
- **Español:** solo letras (con Ñ y Ç), acentos agudos en las vocales (uno por palabra), cifras y los signos . , ; : ! ? ¡ ¿, comillas y guion; sin diéresis, paréntesis ni símbolos raros. Añade el «¡» o «¿» que falta y une las palabras partidas con guion.
- **Diccionario (opcional, español):** revisa las palabras con el diccionario del país de la transcripción (Hunspell de LibreOffice, 23 países) y las palabras más usadas en subtítulos. Corrige lo claro (un acento, una letra de más o confundida, «¡» leído como «I») y marca para revisar lo que no está en el diccionario. Los nombres que se repiten valen.
- **Revisión:** los textos leídos con poca seguridad, o corregidos o dudosos según el diccionario, se marcan como «Revisar».
- **Herramienta anotada:** queda en la transcripción (`source.tool`).
- **El mismo OCR en la terminal y para una IA:** el procesado de las regiones y la revisión con diccionario son los de koma-js, que también lo usa en Node con `koma ocr` y con su servidor MCP (`koma mcp`).

`npm run ocr:assets` prepara el motor y los modelos en `public/ocr/`: los modelos se descargan fijados por commit y se comprueba su huella SHA-256. Lo hacen solos `npm run dev` y `npm run build`.

## Profundidad (paralaje)

Calcula en tu equipo la profundidad de cada viñeta con [Depth Anything V2 Small](https://huggingface.co/depth-anything/Depth-Anything-V2-Small) (versiones ONNX de onnx-community, Apache-2.0), en segundo plano, sin bloquear el editor.

- **Elige solo dónde calcular, según el equipo** (se puede cambiar en Ajustes):
  - en la **GPU** con WebGPU y el modelo fp16 (50 MB) si la GPU admite media precisión, o fp32 (99 MB) si no;
  - en la **CPU** con el modelo int8 (27 MB) y varias páginas a la vez si no hay GPU útil. Si la GPU falla o va más lenta que la CPU, se pasa a la CPU y se recuerda.

  En un Mac con A18 Pro: 0,6 s por página en la GPU, 3,3 s en la CPU con 4 páginas a la vez.
- **Se instala aparte,** como el OCR, y solo lo que use el equipo: al calcular la primera vez o desde Ajustes.
- **También sin el editor:** `koma depth` (koma-js) calcula los mismos mapas desde la terminal, y el servidor MCP de koma-js deja que una IA los calcule y los revise.
- **Viñeta a viñeta:** cada viñeta se calcula y se normaliza por separado, sin contar los textos, y se compone un mapa gris de 768 px (unos 50–75 KB por página).
- **Al leer no hace falta ningún modelo:** la vista de lectura pinta la página y su mapa con WebGL2 (`createParallax` de koma-js, el mismo que puede usar cualquier lector web). Empieza desactivada si el sistema pide reducir el movimiento.
- **Sin efecto goma:** al leer, el mapa se amplía a la resolución de la página afilando los saltos entre una figura y su fondo (sin mezclar viñetas, sin tocar las pendientes suaves), y el hueco que deja una figura al moverse se rellena con la trama del fondo en lugar de estirar su contorno.

- **Con la cámara («Profundidad: cámara»):** se sigue la cara de quien lee y, al mover la cabeza, el dibujo se mueve como si se mirara por una ventana. La cara se busca con UltraFace RFB-320 (ONNX Model Zoo, Apache-2.0, 1,3 MB, fijado por commit y huella) en un worker, en la CPU, unas 20 veces por segundo (13–19 ms por fotograma en un Mac con A18 Pro, en Chrome). Si hay varias personas, se sigue la cara más grande. El centro es la primera postura y se ajusta despacio si quien lee se recoloca; sin nadie delante, el dibujo vuelve al centro y avisa. La imagen de la cámara se analiza en el equipo: no se guarda ni sale de él. La cámara solo está encendida en este modo y se apaga al cambiar de modo o cerrar el lector. Se ofrece instalar el modelo al elegirlo (con el motor de la CPU, 16 MB si no estaba).

## Aplicación instalable (PWA)

La versión compilada (`npm run build`) es una aplicación web instalable:

- funciona **sin conexión** una vez abierta: un service worker guarda la aplicación, nunca los cómics;
- se puede **instalar** desde el navegador y se abre en su propia ventana;
- en Chrome y Edge, con la aplicación instalada, abre los **CBZ, EPUB y PDF con doble clic** o con «Abrir con» (en el modo elegido; si no se ha elegido, en el lector);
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

Para la traducción en el equipo se distribuye el motor de Bergamot (`@browsermt/bergamot-translator`, MPL-2.0, sin modificar), y se descargan los modelos de Firefox Translations de Mozilla (MPL-2.0); el SDK de Anthropic (MIT) se usa para Claude. Las tipografías del rotulado (Comic Neue, Shantell Sans, Patrick Hand, Kalam y Bangers) son OFL-1.1, vía fontsource.

Para el OCR se distribuyen los modelos PP-OCRv5 de PaddlePaddle (Apache-2.0), ONNX Runtime Web (MIT), nspell (MIT), los diccionarios de español de LibreOffice (RLA-ES: MPL 1.1, LGPL 3 o GPL 3) y la lista de frecuencias de FrequencyWords (CC BY-SA 4.0); para la profundidad, Depth Anything V2 Small (Apache-2.0).
