---
name: G33kTeam · Bloque
description: La web del podcast en español, con la portada roja y el vinilo del 33.
colors:
  red: "#FF462B"
  ink: "#171412"
  paper: "#FFF6E3"
  meta: "#594F45"
typography:
  body:
    fontFamily: "Archivo, sans-serif"
    fontSize: "1rem"
    fontWeight: 520
    lineHeight: 1.45
  title:
    fontFamily: "Archivo, sans-serif"
    fontWeight: 725
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  label:
    fontFamily: "Menlo, monospace"
    fontSize: "0.88rem"
    fontWeight: 700
    lineHeight: 1.55
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  button-primary-hover:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  videos:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
---

# G33kTeam · Bloque

## Overview

La portada funciona como una funda de disco. El nombre ocupa dos líneas y el 33 se repite en la etiqueta del vinilo. La identidad se sostiene sin una foto de los presentadores.

## Colors

El rojo cubre la portada y señala la lista de vídeo activa. La tinta forma el fondo del vídeo y el pie. El papel separa las plataformas y da espacio al archivo de episodios.

## Typography

Los rótulos de marca, «Vídeos» y «Episodios» son dibujos SVG de `assets/`. Conserva juntos los dos tres. Archivo da forma al texto y a los títulos de episodio, que varían entre 1,25 y 2 rem. Menlo distingue la fecha y el destino del enlace.

## Layout

El contenido ocupa el 87,5 % del ancho hasta 1300 px. A partir de 970 px hacia abajo ocupa el 91 %. En pantallas de hasta 760 px se recorta el borde derecho del disco, se mantiene entero el nombre y el vídeo pasa debajo del selector de listas.

## Shapes

Los botones rectangulares y las líneas de 2 px separan las acciones y los episodios. Cada episodio tiene una funda con el número de YouTube dibujado con los dígitos de Bloque. El vinilo asoma al pasar el cursor o enfocar el enlace.

## Components

- **Portada.** La acción principal abre el último episodio o el programa en la plataforma elegida. «Al azar» propone un episodio de todo el catálogo.
- **Vinilo.** La cara A lleva etiqueta roja y la B, papel. Arrastra para girar el disco, suelta para darle impulso y pulsa para parar o reanudar. Las flechas permiten girarlo a mano. Haz doble clic o pulsa F con el foco en el vinilo para cambiar de cara. El giro automático se detiene fuera de pantalla y se desactiva con movimiento reducido. La misma ilustración sirve de alternativa cuando falta WebGL.
- **Vídeo.** La lista de subidas de YouTube abre la sección. Un triángulo y el color rojo identifican la selección.
- **Episodios.** El buscador filtra por título, fecha y descripción dentro de la temporada elegida. Cada fila abre el destino elegido. «Plataformas» y «Detalles» permiten elegir otra opción para un episodio. El selector del archivo permite cambiar la preferencia o volver a «Preguntar siempre».
