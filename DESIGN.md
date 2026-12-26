---
name: Vendaval
description: Atlas antiguo con fichas y combates de tinta
colors:
  pergamino: "#f3e8cd"
  pergamino-tostado: "#e3d2ab"
  pergamino-borde: "#cdb788"
  sepia: "#3d2a1b"
  sepia-claro: "#6b513a"
  mar-verde-agua: "#b4c6bd"
  mar-hondo: "#8fa79f"
  lacre: "#9c2f22"
  casa-brasa: "#f3b52f"
  casa-petrel: "#2f62b5"
  casa-anzuelo: "#c93a20"
  casa-nacar: "#c3a3ea"
  casa-junco: "#7cc49a"
  casa-nudo: "#4b3530"
  lavado-america-norte: "#a7b98a"
  lavado-america-sur: "#d0906c"
  lavado-europa: "#8fa6b8"
  lavado-africa: "#bb9ab2"
  lavado-asia: "#dcb95f"
  lavado-oceania: "#e29a86"
typography:
  display:
    fontFamily: "Piazzolla Variable, Piazzolla, Georgia, serif"
    fontSize: "25px"
    fontWeight: 650
    lineHeight: 1.04
    letterSpacing: "0.045em"
  title:
    fontFamily: "Piazzolla Variable, Piazzolla, Georgia, serif"
    fontSize: "21px"
    fontWeight: 700
    lineHeight: 1.1
  number:
    fontFamily: "Alegreya Sans, Gill Sans, sans-serif"
    fontSize: "32px"
    fontWeight: 800
    lineHeight: 1
  body:
    fontFamily: "Alegreya Sans, Gill Sans, sans-serif"
    fontSize: "17px"
    fontWeight: 500
    lineHeight: 1.3
  label:
    fontFamily: "Alegreya Sans, Gill Sans, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.1
rounded:
  control: "4px"
  papel: "5px"
  hoja: "12px"
  ficha: "18px"
spacing:
  xs: "4px"
  sm: "8px"
  borde: "12px"
  md: "18px"
components:
  boton-principal:
    backgroundColor: "{colors.casa-brasa}"
    textColor: "#2b1c10"
    rounded: "{rounded.papel}"
    padding: "0 17px 1px"
    height: "48px"
  boton:
    backgroundColor: "{colors.pergamino}"
    textColor: "{colors.sepia}"
    rounded: "{rounded.papel}"
    padding: "0 17px 1px"
    height: "48px"
  boton-hover:
    backgroundColor: "{colors.pergamino-tostado}"
  ficha:
    backgroundColor: "{colors.casa-brasa}"
    textColor: "#2b1c10"
    rounded: "{rounded.ficha}"
    width: "60px"
    height: "36px"
  ficha-neutral:
    backgroundColor: "{colors.pergamino}"
    textColor: "{colors.sepia}"
    rounded: "{rounded.ficha}"
  papel:
    backgroundColor: "{colors.pergamino}"
    textColor: "{colors.sepia}"
    rounded: "{rounded.papel}"
  aviso:
    backgroundColor: "{colors.sepia}"
    textColor: "{colors.pergamino}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
---

# Design System: Vendaval

## Overview

**Creative North Star: "El atlas sobre la mesa"**

Un atlas antiguo abierto sobre la mesa, con fichas de color encima y muñequitos de tinta que pelean. El papel es cálido y tiene grano; las costas y fronteras están dibujadas en sepia; el mar es verde agua apagado. Nada compite con el mapa.

La pantalla está quieta hasta que alguien ataca. El movimiento cuenta algo que pasó: una marcha, un choque, una bandera que se clava. Después todo vuelve a la calma.

**Key Characteristics:**
- El mapa ocupa casi todo; los controles son una franja arriba y un solo panel, abajo o a la izquierda si la pantalla es ancha.
- El continente da el color de la tierra; el jugador da el color de la ficha y del filo.
- Papel opaco con borde fino de tinta, nunca vidrio ni tarjetas dentro de tarjetas.
- Piazzolla para lo que está impreso en el mapa, Alegreya Sans para lo que se opera.

## Colors

Pergamino y sepia de base, mar apagado, seis lavados de acuarela y seis colores de jugador que son lo único saturado.

### Primary
- **Color de la casa activa** (`--casa`, con `--sobre` encima): tiñe el botón principal y al jugador de turno en la franja. Cambia con cada turno. Los seis están verificados para protanopía, deuteranopía y tritanopía.

### Secondary
- **Lacre** (#9c2f22): objetivo elegido, bajas y foco del teclado. Es una marca, no un relleno.

### Neutral
- **Pergamino** (#f3e8cd): papel de paneles y fichas neutrales. **Tostado** (#e3d2ab): fondo de la mesa y estados hover. **Borde** (#cdb788): divisiones internas.
- **Sepia** (#3d2a1b): texto, costas y contornos. **Sepia claro** (#6b513a): texto secundario y bordes de panel.
- **Mar verde agua** (#b4c6bd): todo el mar, con líneas que siguen la costa.

### Lavados
- Un tono por continente (tokens `lavado-*`), mezclado con pergamino y apenas distinto entre países vecinos.

### Named Rules
**The La Ficha Manda Rule.** El dueño de un país se lee en la ficha (color y emblema) y en el filo interior de la frontera. Nunca en el relleno.

**The El Color Con Emblema Rule.** Ningún color de jugador aparece sin su emblema al lado cuando hay que distinguir dueños.

**The Un Solo Botón Pleno Rule.** En cada momento hay una única acción principal, pintada con el color de quien juega. El resto va en papel.

## Typography

**Display Font:** Piazzolla (Georgia de respaldo). **Body Font:** Alegreya Sans (Gill Sans de respaldo). La primera tiene aire de lámina impresa; la segunda es humanista y clara en tamaños chicos.

### Hierarchy
- **Display** (650, 25px, 0.045em): continentes. Los océanos van en cursiva 400 con 0.22em.
- **Title** (700, 19–24px): nombres de países en el panel, objetivo y títulos de ventana.
- **Number** (800, 25–32px): tropas y probabilidad, siempre con cifras tabulares.
- **Body** (500, 17–18px): indicaciones.
- **Label** (500, 14–15px): datos secundarios. No se baja de 14px en la interfaz.

### Named Rules
**The Impreso o Tocable Rule.** Si está impreso en el mapa, va en Piazzolla. Si se toca o se lee para decidir, va en Alegreya Sans.

## Layout

El mapa va a sangre. Arriba, una franja de 56px con jugadores, registro en una línea y ajustes; abajo, a 12px del borde, las cartas tapadas y el panel de la jugada. Desde 15/8 de proporción, eso mismo va en una columna de 246px a la izquierda y el mapa ocupa el resto. En el celular, siempre acostado, es la misma columna en 196 a 212px, con una franja de 46px; si el teléfono está parado, se gira la interfaz entera. El viento, si se juega con él, vive en la franja. En vertical hasta 860px la jugada es una hoja inferior y el registro baja a su renglón. Con menos de 520px de alto, todo va en una línea. La cámara respeta lo que ocupan los controles a través de `--libre-arriba` y `--libre-abajo`.

## Elevation & Depth

Papeles apoyados sobre el mapa: una sola sombra cálida y borde de tinta de 1.5px.

### Shadow Vocabulary
- **Papel apoyado** (`0 8px 20px -8px rgb(61 42 27 / 0.5), 0 1px 3px rgb(61 42 27 / 0.35)`): paneles, cartas y ventanas.
- **Canto de ficha** (`0 2.5px 0 rgb(61 42 27 / 0.55)`): espesor de la ficha, como una pieza de cartón.

### Named Rules
**The Papel Sobre Papel Rule.** La profundidad sale de una sola sombra sepia, corta y con caída hacia abajo. No hay halos.

## Shapes

Esquinas apenas redondeadas (4–5px), como papel cortado; 12px solo arriba de la hoja inferior. La ficha es una píldora de 18px y los sellos de jugador son redondos. Todo ícono, emblema y figura es SVG propio, de trazo redondeado.

## Components

### Buttons
Firmes y legibles: 48px de alto, borde sepia de 2px. **Principal** en color de casa; **común** en pergamino; **callado** es texto subrayado para terminar o deshacer. Hover oscurece el fondo, active baja 1px, disabled a 0.45, foco con anillo lacre de 3px.

### Ficha
Píldora con emblema y tropas, y el nombre del país debajo con reborde de papel. Neutral: más chica, color papel, sin emblema. Elegida: aro claro. Objetivo: aro lacre. No elegible: ficha a 0.7, nombre intacto.

### Papel
Contenedor único de los paneles: pergamino con grano, borde fino y sombra. No se anida.

### Interruptor
Riel de 54×30px con perilla sepia; prendido toma el color de casa.

### Muñequito
Soldado de tinta con el color del jugador: lanza si ataca, escudo si defiende. Siete poses: quieto, marcha, ataque, golpe, caída, festejo y retirada.

## Do's and Don'ts

### Do:
- **Do** pintar la acción principal con `--casa` y su texto con `--sobre`.
- **Do** dejar 44 px o más de área táctil en todo control.
- **Do** decir por qué cuando algo no se puede.
- **Do** animar solo `transform` y `opacity`, y permitir saltear con un toque.
- **Do** avisarle al mapa cuánto ocupan los paneles con `--libre-*`.

### Don't:
- **Don't** rellenar un país con el color del jugador.
- **Don't** usar degradado violeta, vidrio esmerilado, emojis como iconos ni tarjetas anidadas.
- **Don't** sumar ornamentos: marco fino, rosa chica y dos barquitos alcanzan. Nada de doble hemisferio, sol con cara ni medallones.
- **Don't** mostrar sangre ni estética militar realista en los combates.
- **Don't** mostrar viento, tácticas o comandante si la opción está apagada.
