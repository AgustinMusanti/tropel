---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

# Pantalla de juego

- **Alcance:** `apps/web`, pantalla principal de partida en compu y celular. Modo: Operate, con la libertad expresiva de un juego.
- **Quién y dónde:** dos hermanos, en el sillón o en la mesa, de tarde o de noche, con el celular en la mano o la compu compartida.
- **Trabajo:** saber de quién es el turno, qué fase es, qué puede hacer, y decidir un ataque viendo la probabilidad.
- **Límites:** nada de degradado violeta, vidrio esmerilado, tarjetas anidadas, emojis, fuentes por defecto ni estética militar realista.

## Direction contract

**THESIS:** Un atlas antiguo sobre la mesa, con fichas encima y muñequitos de tinta que pelean. La pantalla está quieta hasta que alguien ataca. Rechaza el tablero-panel de administración y el tablero ornamentado del género.

**OWN-WORLD:** Pergamino con grano, costas y fronteras en tinta sepia, un lavado de acuarela por continente, mar verde agua desaturado con líneas que siguen la costa. El dueño se lee en la ficha saturada con emblema y en el filo interior de la frontera. Océanos en cursiva espaciada. Piazzolla para el mapa, Alegreya Sans para la interfaz.

**STORY:** Veo de quién es cada país por las fichas; elijo uno mío y a quién atacar; veo la probabilidad; aprieto y miro el combate; decido si sigo.

**FIRST VIEWPORT:** El mapa ocupa casi todo. Arriba, una franja: jugadores, registro en una línea, sonido y opciones. Abajo, un solo panel con la jugada y al lado las cartas tapadas. En celular se juega acostado, con el panel en una columna a la izquierda.

**MOTION:** Todo sale de eventos del motor. Marcha, dados, choque por pares y desenlace; a fondo, 3 segundos como máximo; un toque saltea; con movimiento reducido solo quedan los dados y el resultado.

**FORM:** `seed: none (pinned)`: dirección dada por `CAMBIO-MAPA.md`, sección 3.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
