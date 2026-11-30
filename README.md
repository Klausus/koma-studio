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
- **Editor:** por ahora, miniaturas con los capítulos, la página y la ficha. Siguen las viñetas, los bocadillos, las traducciones y guardar.

## Desarrollo

Necesita Node ≥ 22.12 y `koma-js` en la carpeta de al lado (`../koma-js`). El editor usa directamente su código TypeScript, así que los cambios en la librería se ven al momento.

```sh
npm install
npm run dev      # http://localhost:5173
npm run check    # tipos y accesibilidad (svelte-check)
npm test         # pruebas de la lógica
npm run build
```

Svelte 5, Vite y TypeScript. Sin dependencias de interfaz ni fuentes descargadas: funciona sin conexión.

## Licencia

MIT o Apache-2.0, a tu elección.
