# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
React + Vite, Zustand y Motion en `apps/web`; mapa en SVG con partículas en un canvas encima. Motor puro en `packages/engine`; Node + Socket.IO en `apps/server`. Definido en `PROMPT.md`, sección 5.

## Users
Dos hermanos que quieren jugar juntos: en el mismo dispositivo, o cada uno en su compu o celular. Hasta 6 jugadores, con bots para completar. Aprenden jugando; no leen manuales.

## Product Purpose
Una partida de conquista por turnos de 30 a 45 minutos entre dos personas. Funciona si se entiende sin explicación previa y si al terminar piden la revancha.

## Positioning
El viento cambia cada ronda y abre o cierra las rutas marítimas, con el pronóstico siempre a la vista: el mapa nunca es exactamente el mismo y se puede planificar en base a eso.

## Operating Context
- Celular en la mano pasando de uno a otro, sillón o mesa; o compu y celular en la misma wifi.
- Los secretos (cartas y objetivo) se ven solo manteniendo apretado cuando se comparte el dispositivo.
- Turnos: refuerzos, ataque, reagrupar, cierre.

## Capabilities and Constraints
- 36 territorios en 6 regiones, 13 rutas marítimas, 5 vientos, 8 tácticas, 12 objetivos, un comandante por jugador.
- Tres fuentes de variedad (viento, cartas de doble uso, comandante). No se suman sistemas.
- 60 fps en un celular de gama media: se anima solo `transform` y `opacity`.
- Área táctil mínima 44 px; el mapa se usa con zoom y desplazamiento en 375 px.
- Funciona sin conexión en modo local. Sin archivos de terceros para sonido; fuentes autoalojadas con licencia libre.
- Términos: territorio, región, ruta, ronda, asalto, a fondo, reagrupar, canje, táctica, comandante, Clanes Libres.

## Brand Commitments
- Nombre: Vendaval. Mundo, mapa, textos, arte y sonido originales; nada tomado de juegos comerciales ni del mapa real.
- Voz rioplatense, con humor seco en el registro ("Agus perdió 6 tropas contra 1. Pasa.").
- Dirección fijada por el encargo: carta náutica viva. Papel entintado, curvas de nivel, rosa de los vientos, tinta que se corre; el mar se mueve según el viento. Un objeto, no un panel de administración.
- Prohibido: degradado violeta, vidrio esmerilado, tarjetas dentro de tarjetas, emojis como iconos, fuentes por defecto, estética militar realista.
- Seis casas (Petrel, Anzuelo, Nácar, Brasa, Junco, Nudo), cada una con color y emblema propio. Iconos y emblemas dibujados en SVG.

## Evidence on Hand
- Reglas y textos: `packages/engine/src`. Balance: `docs/balance.md`.
- No hay testimonios ni métricas de uso. No inventarlos.

## Product Principles
1. El mapa es protagonista; los controles lo acompañan desde los bordes.
2. La fase actual y la próxima acción posible se ven siempre.
3. Si algo no se puede, se dice por qué.
4. La animación cuenta algo que pasó, o no va.
5. El juego nunca se frena esperando una reacción ajena.

## Accessibility & Inclusion
Casas distinguibles con daltonismo por emblema además de color. Respeta `prefers-reduced-motion`. Un toque saltea cualquier animación.
