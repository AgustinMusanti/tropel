# Vendaval: reparto por elección y cartas de países

El mapa, el estilo y los combates quedaron bien: **aprobados, no los cambies**, salvo el ritmo de los dados (sección 3). Este documento reemplaza lo anterior solo en reparto inicial, cartas y tiempos de los dados. Sumalo a `CLAUDE.md`.

Reglas de trabajo: no rompas lo que funciona, no agregues mecánicas que no estén acá y mantené textos, símbolos e ilustraciones propios. Los números van en `config.ts`.

## 1. Reparto inicial: los jugadores eligen

Reemplaza al reparto al azar como opción por defecto.

1. Se sortea el orden y cada jugador mira su **objetivo secreto** antes de elegir (con la pantalla de traspaso si comparten dispositivo).
2. Por turnos, cada uno toca un país libre y pone **1 tropa**. Se repite hasta que todos llegan a su cupo.
3. Los países que nadie eligió quedan **neutrales**, con las tropas neutrales actuales.
4. Después se ubican las tropas extra en **dos vueltas**, la mitad en cada una, solo en países propios.

| Jugadores | Países por jugador | Neutrales |
|---|---|---|
| 2 | 12 | 12 |
| 3 | 10 | 6 |
| 4 | 8 | 4 |
| 5 | 6 | 6 |
| 6 | 5 | 6 |

- Nadie puede completar un continente durante el reparto. Si lo intenta, avisá: "Con ese completás Oceanía. En el reparto no se puede."
- Es información pública: entre elecciones no hay pantalla de traspaso, solo un cambio claro de turno.
- Siempre visible: de quién es el turno y cuánto falta ("Agus, elegí un país. 4 de 12").
- Los países libres se destacan; los ocupados se atenúan. Se puede deshacer hasta que elija el siguiente.
- Efecto: el soldadito cae en el país con rebote corto y el filo toma su color. Al terminar, aparecen juntas las fichas neutrales.
- "Reparto rápido al azar" queda como opción de partida, con los mismos cupos.
- Los bots eligen con criterio: continentes accesibles, países juntos, su objetivo y bloquear al rival.

## 2. Cartas de países

El mazo pasa a tener **36 cartas, una por país**, cada una con uno de los tres símbolos actuales: 12 Faro, 12 Ancla y 12 Brújula. Repartí los símbolos parejo dentro de cada continente. Sin comodines.

### Levantar una carta
- Si conquistaste **al menos un país en tu turno**, al terminarlo levantás **una** carta. Es una por turno, aunque hayas conquistado varios (`cartasPorTurno: 1`).
- Es un gesto del jugador: el mazo se ilumina, lo toca y la carta sale boca abajo. En un mismo dispositivo se ve manteniendo apretado.
- Con 5 cartas en mano no se levanta otra.
- Si el mazo se termina, se mezclan las devueltas.

### Bono de país: +3 tropas
- Si la carta es de un país **tuyo**, podés sumarle **3 tropas a ese país**.
- Se puede usar al levantarla o más adelante, en tus Refuerzos, si para entonces el país es tuyo.
- Una sola vez por carta. La carta **sigue en tu mano**, marcada como usada, y todavía sirve para canjear. La marca se borra cuando vuelve al mazo.
- Al usarla se muestra a todos. Efecto: la carta vuela a su país y caen 3 soldaditos.
- En la mano, las cartas con bono disponible se distinguen a simple vista y tienen el botón "+3 en Brasil".

### Canje: 3 cartas por tropas
- Durante Refuerzos, antes de atacar: **3 símbolos iguales** o **3 distintos**.
- Las tropas se ubican **donde quiera el jugador**, en países propios, repartidas como quiera.
- Mantené los valores actuales del motor: 6 por iguales, 8 por distintos, +2 por cada canje ya hecho en la partida, tope 20. Mostrá cuánto vale antes de confirmar.
- Con 5 cartas, el canje es **obligatorio** al empezar el turno. Con tres símbolos y cinco cartas siempre hay un trío posible: comprobalo con un test.
- Interfaz: al elegir cartas se marcan las combinaciones válidas; botón "Canjear por 8 tropas". Si no se puede, decir por qué.
- Efecto: las tres cartas se juntan, giran y se convierten en soldaditos que pasan al contador "por ubicar".
- Quien elimina a un jugador recibe sus cartas, hasta 5 en mano.

### Con las cartas tácticas encendidas
No hagas un segundo mazo: cada carta de país lleva además su táctica. Con la opción apagada, no se menciona.

## 3. Dados: que se llegue a ver el resultado

Hoy la tirada pasa tan rápido que no se lee. El problema es la falta de pausa, no la velocidad del resto: **no alargues las otras animaciones**. Estos tiempos reemplazan a los anteriores, incluido el máximo de 3 s de "A fondo".

| Paso (velocidad normal) | Un asalto | A fondo, asaltos intermedios | A fondo, último asalto |
|---|---|---|---|
| Los dados ruedan | 600 ms | 300 ms | 600 ms |
| **Dados quietos, resultado a la vista** | **1,8 s** | **900 ms** | **1,8 s** |
| Choque de soldaditos | como ahora | versión corta | como ahora |

- Durante la pausa, los dados quedan grandes y ordenados de mayor a menor, enfrentados de a pares, con el color de cada jugador. En cada par se resalta el que gana y se apaga el que pierde; en los empates, un escudo indica que gana la defensa.
- Debajo, el resumen en una línea: "Agus pierde 1, Valen pierde 1".
- El choque empieza **después** de la pausa, nunca encima.
- La última tirada **queda visible en el panel** hasta la próxima acción, por si alguien se la perdió.
- Un toque durante la pausa pasa al choque. No saltea el combate entero: para eso, un botón "Saltear".
- Velocidad rápida: la mitad de estas pausas. Instantánea: sin animación, pero con el resultado en el panel.
- Con movimiento reducido no ruedan, pero la pausa se mantiene.
- Vale igual cuando atacan los bots.
- Dejá las pausas como constantes en un solo archivo, para ajustarlas fácil.

## 4. Ajustes de pantalla

- Verificá que **viento, tácticas y comandante estén apagados en una partida nueva**. En mi captura aparece "Viento de popa".
- Cuando el viento está encendido, su panel tapa el marco y parte de Alaska. Ubicalo en la franja superior.
- El mapa deja un hueco grande a la izquierda: centralo y agrandalo lo que permita la pantalla.

## 5. Técnica y balance

- Todo en el motor, con acciones y eventos nuevos (`pais_elegido`, `carta_levantada`, `bono_pais_usado`, `canje_realizado`). La interfaz solo los anima.
- El contenido de la mano ajena es secreto y así debe seguir cuando llegue el online.
- Si hay una partida guardada con el formato viejo, avisá y ofrecé empezar otra. Que no se rompa.
- Tests: cupos y neutrales de 2 a 6 jugadores; continente bloqueado y siempre alguna elección válida; una carta por turno; bono solo en país propio y una vez; canjes válidos e inválidos; canje obligatorio; ninguna carta duplicada ni perdida.
- Enseñales a los bots a levantar, usar el bono y canjear. Volvé a correr el simulador con las metas de siempre, ajustá Dominio y tropas extra si hace falta, y actualizá `docs/balance.md`.
- Actualizá la partida guiada y la pantalla de reglas, si ya existen.

## 6. Cierre

Corré todos los tests y los controles visuales en los 9 tamaños, y hacé un commit por sección.

✋ **Frená y dejame el juego abierto.** Voy a jugar una partida completa contra mi hermano antes de que arranques con el online (hito 5).

Contame en 5 líneas cómo lo vas a encarar y arrancá.
