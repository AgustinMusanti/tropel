# Cambio de rumbo en el hito 2: mundo real, estilo atlas antiguo y combates animados

**No apruebo la dirección visual del hito 2.** El motor del hito 1 está bien y se conserva. Este documento reemplaza a `PROMPT.md` en todo lo que lo contradiga: mapa, dirección de arte, animaciones y reglas activas por defecto. Anotá el cambio en `CLAUDE.md`.

## Qué cambia

1. El archipiélago inventado se reemplaza por un **mapa del mundo con países reales**.
2. La estética pasa a **atlas antiguo**: papel envejecido, tonos cálidos, un color por continente.
3. El juego por defecto es más **tranquilo y clásico**.
4. Los ataques muestran **soldaditos peleando** de un territorio al otro.

## Qué no se toca

- Motor, tests, bots, simulador y formato de eventos. Solo cambian los datos del mapa, los textos y `config.ts`.
- La función de elegir atacante y objetivo, la probabilidad, el zoom y los controles de tamaño y contraste que ya pasan.
- El nombre Vendaval. Sigue siendo un juego propio: **no reproduzcas el tablero, las tarjetas, el logo ni los ornamentos de ningún juego comercial**. El parecido buscado es el del género (mundo real, mapa antiguo, fichas de colores). Nada de doble hemisferio, sol con cara ni medallón con el título.

## 1. Mapa

### Territorios
36 en total, así se conservan los repartos por cantidad de jugadores.

| Continente | Bono inicial | Territorios |
|---|---|---|
| América del Norte | 3 | Canadá, Estados Unidos, México, Cuba, Groenlandia |
| América del Sur | 4 | Argentina, Chile, Bolivia, Perú, Brasil, Colombia |
| Europa | 6 | Reino Unido, España, Francia, Alemania, Italia, Suecia, Polonia, Grecia |
| África | 3 | Argelia, Egipto, Nigeria, RD del Congo, Sudáfrica |
| Asia | 6 | Rusia, Turquía, Arabia Saudita, Irán, India, China, Vietnam, Japón |
| Oceanía | 2 | Indonesia, Papúa Nueva Guinea, Australia, Nueva Zelanda |

### Geometría
- Usá fronteras reales de **Natural Earth** (dominio público), por ejemplo con el paquete `world-atlas` a 50m. No dibujes los países a mano ni con Voronoi.
- Para que no queden huecos, cada país que no se juega **se suma al territorio jugable vecino**. Sus límites internos quedan dibujados con una línea muy tenue, así el mapa se reconoce como real.
- Guía de agrupamiento (completá el resto por cercanía y dejalo en un archivo editable):

| Territorio | Incluye |
|---|---|
| México | América Central |
| Cuba | Caribe |
| Colombia | Venezuela, Ecuador |
| Brasil | Guayanas |
| Bolivia | Paraguay |
| Argentina | Uruguay |
| España | Portugal |
| Reino Unido | Irlanda |
| Alemania | Benelux, Dinamarca, Suiza, Austria, Chequia |
| Suecia | Noruega, Finlandia |
| Polonia | Bálticos, Bielorrusia, Ucrania, Moldavia, Eslovaquia |
| Grecia | Balcanes, Hungría, Rumania, Bulgaria |
| Argelia | Marruecos, Sahara Occidental, Túnez, Mauritania, Malí, Níger |
| Egipto | Libia, Sudán, Chad, Cuerno de África |
| Nigeria | África occidental, Camerún |
| RD del Congo | África central y oriental |
| Sudáfrica | Angola, Zambia, Mozambique y el sur; Madagascar |
| Turquía | Siria, Cáucaso |
| Arabia Saudita | Resto de la península, Irak, Jordania, Israel, Palestina, Líbano |
| Irán | Afganistán, Turkmenistán |
| Rusia | Kazajistán y resto de Asia Central |
| India | Pakistán, Nepal, Bután, Bangladés, Sri Lanka |
| China | Mongolia, Corea |
| Vietnam | Resto del sudeste continental |
| Indonesia | Malasia insular, Filipinas |

- Islandia y las islas muy chicas pueden quedar como fondo no jugable. Sin Antártida.
- Separá los territorios de ultramar de su país (la Guayana Francesa va con Brasil).
- Centrá la proyección para que Rusia no se parta en los bordes.
- **Agrandá Europa** y achicá las zonas vacías de Rusia, Canadá y Groenlandia con una deformación continua de las coordenadas, para que las fronteras sigan coincidiendo. Tiene que seguir reconociéndose como el mundo.
- Simplificá las costas conservando la topología, sin dientes de sierra.
- Si una ficha no entra (Cuba, Grecia, Reino Unido), ubicala en el mar con una línea guía corta.
- En los créditos: "Mapa simplificado para el juego. No expresa postura sobre límites ni soberanía."

### Conexiones
- **Terrestres:** se calculan de las fronteras resultantes.
- **Marítimas**, con línea de puntos discreta:

| Eje NS | Eje EO |
|---|---|
| Canadá – Groenlandia | Estados Unidos – Rusia (Bering, sale por un borde y entra por el otro) |
| Groenlandia – Reino Unido | Brasil – Nigeria |
| Estados Unidos – Cuba | México – Cuba |
| Reino Unido – Francia | Reino Unido – Suecia |
| Suecia – Alemania | China – Japón |
| España – Argelia | India – Indonesia |
| Grecia – Egipto | Australia – Nueva Zelanda |
| Rusia – Japón | |
| Vietnam – Indonesia | |
| Indonesia – Australia | |

- Actualizá los tests del mapa: grafo conexo, adyacencia simétrica y ningún continente aislado con un solo eje abierto.

## 2. Reglas por defecto: modo tranquilo

Viento, cartas tácticas y comandante **quedan apagados por defecto**. No borres nada: son tres interruptores en "Opciones de partida". Apagados, no aparecen en la pantalla.

Queda activo lo clásico: refuerzos, ataque con dados, reagrupar, bonos por continente, canje de cartas por tropas y objetivo secreto.

- Reescribí los 12 objetivos con continentes y países reales, con redacción propia.
- Corré otra vez el simulador en modo tranquilo, con las mismas metas de balance, y actualizá `docs/balance.md`. Podés ajustar los bonos.

## 3. Estilo visual

- **Papel**: pergamino cálido con grano suave, manchas apenas visibles y tinta sepia para costas y fronteras.
- **Mar**: verde agua grisáceo y desaturado, con líneas finas que acompañan la costa. Reemplaza al petróleo oscuro actual.
- **Un color por continente**, como lavado de acuarela. Punto de partida: América del Norte salvia, América del Sur terracota, Europa azul pizarra, África ciruela claro, Asia mostaza, Oceanía coral apagado.
- **El dueño se ve en la ficha, no en el relleno**: ficha saturada con emblema y cantidad de tropas, más un filo interior del color del jugador en la frontera. Los neutrales llevan ficha color papel.
- **Tipografía** con aire de atlas para países y mares; números muy legibles. Nombres de océanos en cursiva, espaciados.
- **Adornos propios y pocos**: marco rectangular fino, una rosa de los vientos chica y uno o dos barquitos en zonas vacías del mar. Ninguno tapa información.
- **Pantalla más tranquila**: el mapa ocupa casi todo. Jugadores en una franja superior, acción actual en un solo panel, registro en una línea. En la captura que vi, los paneles de la derecha se cortan contra el borde y las cartas quedan tapadas por un botón: corregí ambas cosas.

## 4. Combate animado

Es lo que más me importa. Hoy no hay efectos y el juego se siente quieto.

**Soldaditos**: figuras chicas dibujadas por vos, tipo muñequito de tinta, con silueta simple y el color de su jugador. Sin sangre ni realismo. Estados: quieto, marcha, ataque, golpe recibido, caída, festejo y retirada. Entre 1 y 3 por bando, según los dados que tira.

| Momento | Qué se ve | Duración |
|---|---|---|
| Marcha | Los atacantes salen de su ficha y avanzan hasta la frontera; los defensores se plantan | 500 ms |
| Por mar | Igual, pero cruzan en un botecito por la línea de puntos | 700 ms |
| Dados | Ruedan junto al combate y se enfrentan de a pares, de mayor a menor | 600 ms |
| Choque | Por cada par, un soldado ataca a otro: nubecita de polvo, el perdedor cae y se desvanece, sale un "−1" | 350 ms por par |
| **Gana la defensa** | Los defensores levantan el escudo y festejan; los atacantes que quedan vuelven a su país; pulso firme en la ficha defensora | 600 ms |
| **Gana el ataque** | Los atacantes entran, clavan una bandera de su color, la ficha gira y cambia de dueño; el filo de color recorre la frontera | 900 ms |
| Continente completo | La costa del continente se ilumina y aparece "+N" | 1,2 s |

Otros efectos chicos:
- **Refuerzos**: el soldadito cae sobre el país con un rebote corto.
- **Reagrupar**: una fila marcha de un país al otro.
- **Canje**: las tres cartas se juntan y se convierten en tropas.
- **Jugador eliminado**: su última bandera cae.
- **Ambiente**: barquitos y mar con un movimiento muy lento.

Condiciones:
- Todo sale de los eventos del motor. La animación nunca decide el resultado.
- "A fondo" acelera los asaltos intermedios y muestra completo el último. Máximo 3 s en total.
- Un toque saltea. Se mantienen las velocidades normal, rápida e instantánea, y `prefers-reduced-motion`.
- Si el combate queda fuera de la vista o el zoom es muy chico, la cámara se acerca suave y después vuelve.
- Sonidos cortos sintetizados: pasos, dados, choque, defensa y conquista, con silencio a un toque.
- 60 fps en un celular de gama media.

## 5. Orden de trabajo

1. Mapa real con conexiones y tests.
2. Estilo nuevo en la pantalla de juego.
3. Conectá los botones "Un asalto" y "A fondo" al motor, con el combate animado completo.
4. Sumá una página de prueba `/demo-combate` con botones para ver: gana el ataque, gana la defensa, combate parejo, por mar y a fondo.
5. Corré los controles que ya tenés en los 9 tamaños y el detector de Impeccable. Actualizá `PRODUCT.md` con la dirección nueva.

✋ **Frená ahí.** Mostrame capturas en compu y celular, y dejame el juego abierto para probar los combates. No sigas con el resto hasta que lo apruebe.

Antes de empezar, contame en 5 líneas cómo lo vas a encarar y arrancá.
