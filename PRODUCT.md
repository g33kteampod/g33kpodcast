# G33kTeam

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Personas que siguen el podcast en español y quieren ver la última conversación, recuperar un episodio en audio o suscribirse desde su reproductor.

## Product Purpose

Reunir los vídeos y el archivo de audio de G33kTeam. El grupo habla de IA, código y hardware a partir de las herramientas que prueba.

## Capabilities and Constraints

La web estática se sirve en `podcast.g33k.team`. Para probarla, ejecuta `python3 -m http.server 4321 --bind 127.0.0.1` en la raíz y abre `http://127.0.0.1:4321/`.

- La lista de subidas de YouTube mantiene los vídeos al día. La lista de la primera temporada se conserva aparte.
- El archivo lee `feed.rss`. Comprueba que cada MP3 exista en `videos/` antes de publicar una entrada. Si falta el fichero, la web puede enlazar al vídeo, pero los reproductores externos seguirán usando la dirección del RSS.
- Conserva las URL públicas del feed, de la portada y de los episodios. El archivo de audio y el canal de vídeo se actualizan por separado.

## Brand Commitments

Usamos la identidad Bloque. El equipo actual tiene cuatro integrantes. La ilustración anterior de cinco personas ha quedado fuera de la portada y las imágenes para compartir.
