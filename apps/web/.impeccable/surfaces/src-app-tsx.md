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

**THESIS:** Una carta náutica que se entinta a medida que se conquista. Tener un territorio es haberlo pintado; lo neutral es papel sin tinta. Rechaza el tablero-panel de administración del género.

**OWN-WORLD:** Mar en aguada azul petróleo con isobatas; tierra en papel lavado con la tinta de cada casa y tramas de grabado (sistema heráldico: horizontal, vertical, puntos, diagonales, cruzado) que codifican el color sin depender de él. Rutas en magenta de carta. Papeles de margen opacos con filete doble. Piazzolla para nombres y cifras del mapa, Alegreya Sans para la interfaz.

**STORY:** Veo de quién es cada cosa, qué viento sopla y cuál viene, qué fase es; toco un territorio mío, veo a quién puedo atacar y con qué chance, y decido.

**FIRST VIEWPORT:** Mapa a sangre. Arriba a la izquierda las casas; arriba a la derecha la rosa de los vientos, cuyos ejes entintados son las rutas abiertas, con el pronóstico al lado. Abajo al centro la acción de la fase con su botón principal en la tinta de la casa activa. Abajo a la izquierda la mano tapada. En celular, casas y viento en una franja superior y la acción en una hoja inferior.

**FORM:** Mapa a pantalla completa con controles flotando en los bordes. `seed: none (pinned)`: "carta náutica viva. Papel entintado, curvas de nivel, rosa de los vientos, tinta que se corre", "El mapa es protagonista: ocupa toda la pantalla y los controles flotan en los bordes. En celular, hoja inferior con la acción de la fase actual."

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
