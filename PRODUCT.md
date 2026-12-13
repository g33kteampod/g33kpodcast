# G33kTeam

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Personas que siguen el podcast en español y quieren abrir el último episodio o buscar uno anterior en su plataforma habitual.

## Product Purpose

Reunir los episodios de G33kTeam. El grupo habla de IA, código y hardware a partir de las herramientas que prueba.

## Capabilities and Constraints

La web estática se sirve en `podcast.g33k.team`. Para probarla, ejecuta `python3 -m http.server 4321 --bind 127.0.0.1` en la raíz y abre `http://127.0.0.1:4321/`.

- La lista de subidas de YouTube mantiene los vídeos al día. La lista de la primera temporada se conserva aparte.
- La web lee y comparte `feed.xml`, un RSS de enlaces a YouTube. Conserva `feed.rss` y los MP3 para quienes ya usan el antiguo feed de audio.
- El navegador puede recordar la plataforma elegida. Cuando falta un enlace verificado al episodio se indica «Abrir programa». YouTube siempre lleva al vídeo concreto.

## Actualización del catálogo

GitHub Actions ejecuta `python3 scripts/sync_feed.py` cada tres horas en `main`. El script combina las publicaciones recientes del canal con el historial de `feed.xml`. Conserva el identificador de YouTube aunque cambie el título o se repita el número de episodio. Si falla la descarga, se mantiene el último archivo válido.

El feed de YouTube solo muestra las últimas publicaciones. Para reconstruir el historial completo tras una interrupción larga o retirar vídeos antiguos que hayan pasado a privados, genera un listado de metadatos públicos con yt-dlp y revisa el cambio antes de publicarlo.

```sh
yt-dlp --ignore-config --skip-download --ignore-no-formats-error --no-abort-on-error \
  --print '%(.{id,channel_id,title,description,timestamp,live_status,availability})j' \
  'https://www.youtube.com/playlist?list=UUmhVhM793njn02ArOCv3yDA' > /tmp/g33kteam.jsonl
python3 scripts/sync_feed.py --history /tmp/g33kteam.jsonl
python3 -B -m unittest discover -s scripts
git diff -- feed.xml
```

## Brand Commitments

Usamos la identidad Bloque. El equipo actual tiene cuatro integrantes. La ilustración anterior de cinco personas ha quedado fuera de la portada y las imágenes para compartir.
