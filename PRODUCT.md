# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
React + Vite, Zustand en `apps/web`; mapa dibujado una vez en canvas y movido con `transform`; fichas en HTML; combates con la Web Animations API. Motor puro en `packages/engine`; Node + Socket.IO en `apps/server`. Definido en `PROMPT.md`, sección 5.

## Users
Dos hermanos que quieren jugar juntos: en el mismo dispositivo, o cada uno en su compu o celular. Hasta 6 jugadores, con bots para completar. Aprenden jugando; no leen manuales.

## Product Purpose
Una partida de conquista por turnos de 30 a 45 minutos entre dos personas. Funciona si se entiende sin explicación previa y si al terminar piden la revancha.

## Positioning
Un mapa del mundo de atlas antiguo donde cada combate se ve: los soldaditos marchan, chocan y plantan bandera. Tranquilo por defecto, con una condición del terreno por ronda y catapultas y castillos para construir; las tácticas y el comandante se prenden cuando se quiere más.

## Operating Context
- Celular en la mano pasando de uno a otro, sillón o mesa; o compu y celular en la misma wifi.
- Los secretos (cartas y objetivo) se ven solo manteniendo apretado cuando se comparte el dispositivo.
- Turnos: refuerzos, ataque, reagrupar, cierre.

## Capabilities and Constraints
- 36 países en 6 continentes y 17 rutas marítimas, con geometría real simplificada (Natural Earth) y 12 objetivos. No expresa postura sobre límites ni soberanía.
- Opciones de partida, invisibles si están apagadas: condiciones del terreno, catapultas y castillos, y pactos desde cuatro jugadores (de fábrica, prendidos), cartas tácticas y comandante (apagadas). Aparte se elige el modo: todos contra todos o 2 contra 2. Los bots tienen nombre de la historia y uno de cuatro estilos, sin retratos ni frases atribuidas. No se suman más sistemas.
- 60 fps en un celular de gama media: se anima solo `transform` y `opacity`.
- Área táctil mínima 44 px; el mapa se usa con zoom y desplazamiento en 375 px.
- Funciona sin conexión en modo local. Sin archivos de terceros para sonido; fuentes autoalojadas con licencia libre.
- Términos: territorio, región, ruta, ronda, asalto, a fondo, reagrupar, canje, táctica, comandante, neutral.

## Brand Commitments
- Nombre: Vendaval. Textos, arte y sonido originales; el mapa es del mundo real. Nada tomado de tableros, tarjetas ni ornamentos de juegos comerciales.
- Voz rioplatense, con humor seco en el registro ("Agus perdió 6 tropas contra 1. Pasa.").
- Dirección fijada por el encargo (`CAMBIO-MAPA.md`): atlas antiguo. Pergamino, tinta sepia, acuarela por continente y mar verde agua. El dueño se ve en la ficha y en el filo de la frontera, nunca en el relleno. Adornos pocos y propios: marco fino, rosa chica, dos barquitos.
- Combates con muñequitos de tinta: simpáticos, sin sangre ni realismo.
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
