# Adaptador Neutro · Voces en Acción

Programa de Windows para adaptar guiones de doblaje al **español neutro latinoamericano**.

## Descargar

Ve a [Releases](../../releases/latest), baja `Adaptador_Neutro_Windows.zip`, descomprímelo completo y abre `Adaptador Neutro.exe`.
Si Windows avisa, pulsa "Más información" y luego "Ejecutar de todas formas".

## Qué hace

- Abre guiones en PDF, Word (.docx), Excel, Final Draft (.fdx), SRT, CSV o texto, y separa timecode, personaje y diálogo.
- Traduce y adapta con IA (Claude). Necesita una clave de API de Anthropic, o se puede usar claude.ai copiando y pegando.
- Reglas de adaptación: métrica igual al original o con 1 a 3 sílabas más; figuras retóricas y juegos de palabras conservados e identificados; modismos por su equivalente idiomático; siempre dentro del estilo de la obra.
- Marca regionalismos, modismos, referencias culturales, lenguaje fuerte y unidades, y explica cada decisión.
- Genera el **informe para el cliente** (PDF o Word) con cada adaptación y su porqué.
- Exporta marcadores para Adobe Audition (.csv) y Pro Tools (.mid), lista con timecode, SRT y guion para Word.

## Para desarrollar

```
npm install
npm start
```

Empaquetar para Windows: `npx @electron/packager . "Adaptador Neutro" --platform=win32 --arch=x64 --asar`
