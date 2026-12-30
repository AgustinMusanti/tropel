# Tropel

Juego web de conquista por turnos. La especificación está en `PROMPT.md`; `CAMBIO-MAPA.md` la reemplaza en lo que la contradiga (mapa del mundo real, atlas antiguo, modo tranquilo, combates animados), y `REPARTO-Y-CARTAS.md` manda sobre las dos en reparto, cartas y tiempos de los dados. Lo último que se pidió (Kamchatka, ruta Chile – Nueva Zelanda, objetivos más claros, reloj, música y balance) está resumido en las decisiones de acá abajo y manda sobre las tres. Interfaz, código y mensajes en español rioplatense.

**Hito actual: pedido cerrado, sin secciones pendientes; lo que quedó por mirar del balance está en "Pendientes" de `docs/balance.md`.** El juego se llama Tropel; antes, Vendaval. Los nombres internos siguen con el anterior a propósito (`@vendaval/*`, `VENDAVAL_*`, las claves `vendaval.*` y `~/.vendaval`): cambiarlos perdería las partidas guardadas. En los documentos de pedidos viejos también queda el nombre anterior. Marco de madera, bots con nombre, mapa, terreno, catapultas y castillos, 2 contra 2 y pactos, celular, música, animaciones, dados, combates y reparto están aprobados: no cambiarlos. No está publicado en internet: no hacerlo sin pedido.

## Comandos
- `npm run dev`: compila la web y levanta el juego con sus salas en un solo proceso y puerto (5173 o `PORT`), y muestra la dirección para el celular. No se actualiza al tocar el código. `npm run build` y `npm start` hacen lo mismo por separado, para publicarlo (variables en `apps/server/src/index.ts`). Si la web va aparte (Vercel), se compila con `VITE_SERVIDOR=https://…`, la dirección del servidor de juego.
- `npm test` · `npm run cobertura` · `npm run tipos`
- `npm run simular -- 2000 --doc`: balance con bots; reescribe `docs/balance.md`, menos "Pendientes". `--sin-obras` y `--duelo` (media mesa no construye) miden catapultas y castillos; `--equipos` juega 2 contra 2 y `--sin-pactos` los apaga; `--sin-estilos` deja a todos los bots parejos. Para explorar sin tocar archivos: `-- 1000 --breve --solo=2 "--cfg=dominio.2=26;refuerzoDivisor=3"`.
- `npm run mapa`: regenera `packages/engine/src/mapa.datos.ts` y las líneas de agua de la web a partir de Natural Earth. Países, fichas y rutas se editan en `packages/engine/scripts/mundo.ts`.
- `npm run dev -w @vendaval/web -- --port 5180`: para programar, con recarga; las salas las atiende el `npm run dev` de la raíz. Páginas de prueba, que no guardan nada: `/demo-combate` (un botón por combate, y las cartas; `?mas`: tácticas, terreno, comandante y victoria) y `/demo-mesa` (`?jugadores=6`, `?eliminado`, `?completo`, `?terreno=nieve`, `?obras`, `?refuerzos`, `?equipos`, `?pacto`, `?propuesta`, `?bots`, que sienta los nombres más largos).
- `npm run capturas -w @vendaval/web`: con el servidor levantado, captura 39 pantallas en `docs/capturas/`, corre todos los combates y falla si algo queda cortado, encimado, con menos de 44 px, o si las pausas de los dados no duran lo que dice `ritmo.ts`. Una parte sola: `-- pantallas`, `-- combates` o `-- tacticas`.
- `npm run celular -w @vendaval/web`: con el servidor levantado, los cuatro tamaños de celular acostados y girados con gestos de dedo (arrastre, pellizco, toques, ventanas), la entrada, un iPhone simulado y el sonido entrando por la IP.
- `npm run texturas -w @vendaval/web`: vuelve a dibujar las texturas de madera y hierro (`src/tablero/texturas/`, menos de 400 KB en total). Una sola: `-- viga`.
- `npm run partida -w @vendaval/web`: juega 6 partidas enteras tocando la interfaz y compara cada jugada guardada con lo que da el motor. Una sola: `-- 0` a `-- 5` (la 4 es 2 contra 2; la 5, cuatro personas con pactos).
- `npm run en-linea -w @vendaval/web`: partidas por sala con varios navegadores, recarga, reinicio del servidor y reemplazo por bot. Levanta su propio servidor. Una sola: `-- 0` a `-- 2` (la 2 es 2 contra 2).
- `npm run tiempo -w @vendaval/web`: el reloj en el navegador, compartido y por sala, con los segundos acortados (`VENDAVAL_SEGUNDO`). Levanta su propio servidor.

## Arquitectura
- `packages/engine`: motor puro. Node corre los `.ts` directo, así que los imports llevan extensión y no hay sintaxis que no se pueda borrar (enums, etc.).
  - `config.ts` todos los números · `motor.ts` `aplicar(estado, acción) → { estado, eventos }` · `tablero.ts` consultas y motivos ("Brasil no limita con India") · `combate.ts` dados y probabilidad exacta · `obras.ts` catapultas y castillos · `alianzas.ts` equipos y pactos (quién está con quién, `metaDominio`, `motivoDePaz`) · `personajes.ts` nombres y estilos de los bots · `vista.ts` lo único que puede salir hacia un jugador · `bots.ts` deciden con una `Vista`, no con el estado.
  - Una acción inválida lanza `AccionInvalida` con un mensaje listo para mostrar.
- `sim/`: partidas entre bots y simulador en paralelo.
- `apps/server`: Colyseus 0.18. `salas.ts` (`Sala`) quién está, turnos, bots y qué ve cada uno, sin saber de conexiones · `colyseus.ts` la `Room`: quién entra, qué manda, cuándo se cierra, y el registro de salas abiertas · `servidor.ts` levanta Colyseus y sirve la web compilada en el mismo puerto · `leer.ts` arma de nuevo todo lo que llega de afuera · `guardado.ts` un archivo por sala en `~/.vendaval/salas` · `protocolo.ts` los mensajes · `red.ts` la IP de la casa.
- `apps/web`: `sala.ts` conexión, reintentos y lugar propio · `juego.ts` estado de la partida (`estado` del motor y `mesa` mostrada, que va un paso atrás mientras se anima), turnos, bots y quién mira · `pantalla.ts` celular: pantalla completa, bloqueo, giro y `puntoEn` · `reloj.ts` el tiempo por turno · `guardado.ts` localStorage · `tablero/` (`tablero.css` viste marco, placas, paneles y botones con `texturas/`, que genera `apps/web/texturas.ts`; `Marco.tsx`, `Escudo.tsx`) · `mapa/` (`hoja.ts` dibuja el pergamino del mar y el relieve, cuyos lugares están en `signos.ts`; `lamina.ts` dibuja la tierra en canvas, `camara.ts` zoom) · `animacion/` (`escenario.ts` pone en escena los eventos, `ritmo.ts` cuánto se ven los dados, `figuras.ts`, `sonido.ts`, `musica.ts`, `mostrar.ts` evento → mesa) · `ui/` pantallas y paneles · `demo.ts` y `DemoCombate.tsx` páginas de prueba.

## Decisiones
- `opciones.terreno` y `opciones.obras` vienen prendidas; `tacticas` y `comandante`, apagadas. Lo apagado no aparece en pantalla y el motor rechaza sus acciones.
- Terreno (`terreno.ts`, números en `config.ts`): una condición por ronda, igual para todos, con pronóstico; nunca dos seguidas iguales y despejado 1 de cada 4. Las rutas están siempre abiertas. La primera ronda nunca es buena cosecha: con esas 2 tropas de más, las victorias en la primera ronda llegaban al límite de 0,5 %. Paso secreto ignora Mar bravo ese turno.
- Catapultas y castillos (`obras.ts`, números en `config.ts`): cuestan 3 tropas, no 4 como decía el pedido. Medido con `--duelo` (parejo sería 50 %), quien construye gana 39 % de a dos y 46 % de a cuatro con costo 4; con 3, 44 % y 48 %. El bot construye solo si los refuerzos pasan el costo.
- La catapulta alcanza 2 pasos por tierra o por mar, también a neutrales, y nunca a un país con 1 tropa. La niebla la frena; el terreno no. Al tomar su país cambia de dueño, y si el conquistador ya tiene 2 se pierde. Recién tomada puede disparar ese mismo turno.
- El castillo suma un dado sin pasar de 3, y nunca le saca dados a quien ya tira más por otra cosa. Los neutrales no tienen obras.
- 2 contra 2 (`opciones.equipos`, apagada; se elige con el modo, no con un interruptor): cada jugador lleva `equipo` 0 o 1 y el orden sale intercalado. No hay objetivos (`objetivo` es `''`): gana el equipo que junte 30 países al cerrar el turno de cualquiera de los dos, o que deje afuera al otro. El 30 sale de `--equipos`: mediana de 7 rondas y ninguna victoria en la primera; con 27 era 6 y con 31, 8.
- Las tropas pasan al compañero al reagrupar, solo a un país suyo vecino, y sin el comandante. Una carta por turno, y nunca a quien ya tiene 5.
- Pactos (`opciones.pactos`, prendida): todos contra todos desde 4 jugadores. Se contesta en el turno propio; cada parte queda atada dos turnos. Romperlo libera a los dos recién cuando cierra ese turno. La propuesta vence cuando le vuelve a tocar a quien la hizo. También frenan Sabotaje y catapultas.
- Bots (`personajes.ts`, números en `CONFIG.bots`): 16 nombres, cuatro por estilo, sorteados sin repetir. El estilo es fijo de cada nombre, público, y se suma a la dificultad: `parejo` es no tener ninguno, y así juegan quien reemplaza a una persona y los bots de partidas viejas. El sorteo lo hace quien arma la mesa (la web o `salas.ts`), no el motor. Meta: que ninguno gane un 30 % más o menos que lo parejo.
- `VERSION` 7. Lo guardado con la 6 sigue con bots sin estilo. Lo guardado con la 5 sigue sin equipos ni pactos, y lo de la 4, además, sin obras. Lo guardado con viento (versión 3) se pasa al formato nuevo en `version.ts` y sigue: queda despejado, con terreno solo si jugaba con viento. Lo de antes tenía otro mapa y no se abre.
- Balance (modo tranquilo): refuerzos territorios/4, neutrales con 6 tropas, dominio 30/24/22/20/19. Los neutrales fuertes y las pocas tropas de arranque son lo que evita que alguien gane en la primera ronda (meta: menos de 0,5 %). Detalle en `docs/balance.md`; todo sale de `config.ts`.
- Al conquistar entra 1 tropa sola y `ocupar` mueve el resto: ningún territorio queda en 0. Si no hay nada que elegir, no pregunta.
- "Combate" = asaltos seguidos entre el mismo origen y destino. Define Moral alta y el +1 del comandante defensor.
- Relance a fondo: automático, solo si mejora el resultado esperado. La probabilidad mostrada usa la misma regla.
- Muralla suma un dado aunque haya 1 tropa; las bajas nunca superan las tropas.
- El comandante vuelve al territorio propio con más tropas y se puede reubicar durante esos refuerzos. Al inicio también se elige.
- Sabotaje alcanza también a neutrales. Niebla no frena el Sabotaje.
- Reparto por elección, un país por vez y en dos vueltas; la opción "reparto al azar" vuelve al anterior. Se puede deshacer la última elección.
- Son 37 países; las cantidades de países y cartas se calculan, no van escritas. Kamchatka (con Chukotka y Magadán) sale de los límites reales de Natural Earth y se corta de Rusia en `mundo.ts`.
- Dos rutas salen por un borde del mapa y entran por el otro: Bering (Estados Unidos – Kamchatka) y Chile – Nueva Zelanda. Cada punta lleva un rótulo con el destino.
- Objetivos: dos condiciones como máximo, y la cantidad de países siempre 4 o más por debajo de Dominio. Se gana al terminar el turno propio.
- Tiempo: `opciones.tiempo` en segundos para todo el turno (0, sin límite; 150 de fábrica) y 20 s por elección en el reparto. El motor no mira la hora: recibe `tiempo_agotado`, que resuelve lo pendiente y pasa el turno.
- Cartas: una por país. Tras conquistar hay que levantar una antes de pasar el turno (fase `carta`). El +3 se usa una vez, al levantarla o en Refuerzos. Con 5 hay que canjear antes de ubicar o pasar al ataque, pero el +3 se puede usar igual.
- Último jugador en pie: gana en el acto. Partida corta empatada: más tropas; después, quien jugó más tarde.

### Partida local
- Si juega más de una persona, los secretos existen en la página solo durante el turno propio, después del traspaso, y se ven manteniendo apretado. Con una sola persona alcanza con tocar y no hay traspaso.
- Se guarda antes de animar: recargar en medio de un combate no vuelve a tirar los dados. Se guarda una sola partida.
- Los bots juegan a velocidad rápida, salvo cuando atacan: los dados se leen siempre igual. Pausan solo antes de atacar.
- En un dispositivo compartido los compañeros tampoco se ven las cartas: `vistaPara(e, yo, false)`. Tampoco hay pantalla de objetivo en 2 contra 2.
- En un dispositivo compartido nada delata qué carta salió: se levanta boca abajo y el +3 se usa desde "Usar cartas".
- El reloj arranca al tocar "Soy…" y frena con los dados y las animaciones. El aviso de objetivo cumplido está solo dentro de "Cartas y objetivo".
- Una partida guardada con otro mapa no se abre: se avisa y se ofrece empezar otra.
- Una partida nueva recuerda los jugadores (los bots se sortean de nuevo) pero no las opciones: arranca siempre con las de fábrica. La revancha las conserva.

### Partida por sala
- La sala es una `Room` de Colyseus cuyo `roomId` es el código de cuatro letras; se entra solo con `create` y `joinById`. No usa el estado sincronizado (`Schema`): cada jugador ve una mesa distinta, así que a cada uno se le manda la suya por mensaje.
- La reconexión de Colyseus está apagada: se vuelve con la llave propia, que sirve también si se reinició el servidor. Al prender, `servidor.ts` abre una `Room` por cada sala guardada.
- El servidor es el único con el estado completo. Hacia afuera salen solo `vistaPara` y `eventosPara`; `servidor.test.ts` revisa cada mensaje de partidas enteras.
- En 2 contra 2 cada uno ve la mano de su compañero, en la vista y en los eventos; los rivales, nunca.
- Los equipos los arma quien creó la sala, y cada uno puede cambiarse el suyo; los dos primeros en entrar quedan juntos. No empieza sin cuatro lugares y dos por equipo.
- El azar se renueva con el del sistema en cada jugada, y el mazo se mezcla aparte: no se pueden deducir de lo que se ve.
- En la web, `estado` pasa a ser la vista que mandó el servidor (`enLinea`). Los pasos se encolan en `juego.ts`; si se juntan, se ven más rápido y al final instantáneos. Al reconectar llega una `foto`, sin animar.
- Cada jugada lleva el número del último paso visto: sobre una mesa vieja, no vale.
- El lugar es una llave al azar guardada en el navegador, por dirección: quien entró por la IP no lo encuentra en `localhost`.
- El reloj lo lleva el servidor: manda cuánto resta y si corre, y la web solo lo muestra. Descuenta la pausa de los dados y frena si se corta el jugador del turno. `tiempo_agotado` nunca se acepta desde afuera.
- Se guarda antes de avisar a nadie. Las salas sin tocar vencen a la semana.
- Un corte se avisa a los 2,5 s, para que recargar no moleste. Sin nadie conectado, los bots esperan.
- Las personas van antes que los bots: si la sala está llena, quien entra ocupa el lugar de un bot, y puede elegir el color de cualquier bot. El modo y el equipo propio los cambia cualquiera que esté sentado.
- Desde la sala, sin otra persona adentro, "Jugar en este mismo dispositivo" la cierra y pasa la mesa a la partida local, con un lugar más para escribir el nombre. Un dispositivo es un solo lugar de la sala.
- Quien armó la sala es siempre el lugar 0: decide las demás opciones, los bots, reemplazos y revancha. Si la cierra antes de empezar, se cierra para todos; salir de una partida empezada no libera el lugar.
- El objetivo está a la vista durante todo el reparto, así que no hay pantalla previa. En el reparto el cartel dice "está eligiendo".
- El servidor carga el motor al prender y la web se lee del disco: tras tocar el motor hay que reiniciarlo, y probar la sala empezando una partida. Si las versiones no coinciden (`VERSION`), la web lo avisa y no dibuja la mesa. `ui/Rescate.tsx` evita la pantalla vacía ante cualquier error.
- `npm run dev` sirve la web compilada: la de Vite abre su propio WebSocket y, apagado, le trababa la conexión al juego.

### Celular
- "Celular" es una pantalla con dedo y un lado de hasta 520 px (`pantalla.ts`). La partida va siempre acostada; la entrada y la sala, como esté.
- Entrar a la sala, Empezar y Volver a la partida piden pantalla completa y bloquean la orientación. Si no se puede y el celular está parado, `.marco[data-girado]` gira todo 90° por CSS.
- Los tamaños se consultan con `@container marco`, nunca con `@media`, y se miden en `cqw`/`cqh`: girado, el ancho de la pantalla no es el de la interfaz. Todo toque que use coordenadas pasa por `puntoEn`. Las ventanas `<dialog>` quedan fuera del marco y se giran aparte.
- Notch y barras: variables `--seg-*`, que rotan con el giro.
- La jugada va en la columna de la izquierda, igual que en pantallas anchas. Se pliega con el botón de al lado de "ver todo", y vuelve sola cuando hay que decidir. Lo propio es un renglón que se abre sobre el mapa y se cierra al elegir un país o al pelear.
- iPhone no tiene pantalla completa: se ofrece una vez agregarlo a inicio. Desde el ícono es otro navegador, sin el lugar guardado: se entra con el código.
- La música no se oía en el celular porque el arreglo vive entre 50 y 450 Hz y su parlante no llega. `Musica` recibe `chico` y toca la misma partitura con más armónicos; el de la compu no cambia. No era el contexto seguro: el juego no usa nada que lo pida, salvo el portapapeles, que ya tenía alternativa.
- El audio se rearma si el navegador lo corta (llamada, bloqueo, reloj clavado); mientras no suena, un cartel lo avisa. En iPhone se declara como reproducción para que no lo calle el interruptor.

### Visual
- El logo (`tablero/logo.svg`) va escrito con tinta sobre el pergamino, plano y en dos colores: T capitular en lacre, dibujada a pluma ancha, cuyo trazo pasa por debajo de la palabra y termina en punta de lanza; el resto en marrón tinta, con trazados que parten de Uncial Antiqua (licencia OFL) y remates retocados. Sin madera, metal, relieve ni sombras. En la sala, quien la armó lo ve sobre el código; el ícono (`public/`) es la T sola.
- El sistema visual está en `DESIGN.md`; el contrato de dirección, en `apps/web/.impeccable/surfaces/`. Los fija `CAMBIO-MAPA.md`.
- El marco (`.tablero`) va entre el mapa y los controles, quieto y sin recibir toques. El lugar que reserva es `--guarda`, y `--libre-*` ya lo cuenta; se dibuja con `--grueso`, algo mayor. En el celular `--guarda` es 0 y el tablón va dibujado sobre el borde. Los costados usan la misma textura con los ejes cambiados, para que la luz siga viniendo de arriba a la izquierda. `border-image` no ocupa lugar: los paneles miden lo mismo que antes.
- La acción principal es una chapa esmaltada con el color de quien juega; de quién es el turno lo dice la placa al rojo. Lo que se lee es pergamino; lo que se aprieta, metal. En CSS, para sacar la chapa usar `border-image-source: none`: el compilador rompe `border-image: none`. Dentro de `.franja` las variables de tinta se invierten porque se escribe sobre madera.
- El color del país es del continente; el dueño se ve en la ficha (color y emblema) y en el filo interior de la frontera.
- El relieve a pluma es poco a propósito y no puede quedar debajo de una ficha o un nombre ni pisar una frontera: lo mide `capturas.ts`. En el celular va la mitad.
- El mapa va en canvas por baldosas: como SVG, cada zoom congelaba la pantalla medio segundo. Solo se repinta el país que cambia.
- Las animaciones no deciden nada: muestran eventos. Pase lo que pase, al terminar `mesa` = `estado.territorios`.
- Las rutas van en un SVG aparte del lienzo: se resaltan sin redibujar el mapa. `clima` es la condición mostrada, que cambia a mitad de su anuncio.
- El terreno se ve en `mapa/Clima.tsx`: un lienzo entre la tierra y las rutas (`mapa/terreno.ts`), dibujado una vez por cambio, y pocos copos o rachas sueltos (menos en el celular). Nunca debajo de una ficha o un nombre, ni sobre el filo del dueño. En reposo tiene que verse bien igual: con movimiento reducido queda quieto.
- Los equipos son Cobre y Plata: comparten el metal del borde del escudo (cobre con remaches, plata lisa) y un aro igual en sus fichas, que existe solo en 2 contra 2. El color sigue siendo de cada jugador.
- Con pactos, toda la placa se toca (`ui/Pactos.tsx`). El lazo es una soga con los dos colores que se dibuja en la franja según `pactos`; el escenario solo pone el cartel y el sonido. Romper pide confirmar. Una propuesta no frena la jugada.
- Un bot lleva su nombre corto (`nombreCorto`) y la etiqueta "Bot" en la placa, con el estilo donde entra; tocándola se lee entero, con cómo juega. La dificultad se escribe "nivel tranquilo", porque "bot tranquilo, agresivo" se contradice (`decirBot`). La descripción no nombra pactos ni castillos si están apagados.
- La placa del terreno (`ui/Terreno.tsx`) usa la chapa de los jugadores; con cinco o seis en el celular muestra solo los dos dibujos. El peso del terreno en un ataque se escribe con `INFO_TERRENO[..].breve` al lado de la probabilidad y arriba de los dados.
- El castillo son torres que asoman detrás de la ficha, y la catapulta una chapa de madera a su izquierda: se ven también con el mapa entero, porque son públicas. Disparar pide confirmar: un toque errado no gasta el tiro. Con el ataque elegido, en pantallas chicas el botón es solo el dibujo, para que "Terminar ataque" no quede escondido.
- Los disparos se ven siempre a velocidad normal, también los de los bots. Si el blanco queda más cerca por el borde del mapa, la piedra sale por uno y entra por el otro. Cada efecto dura menos de 1,2 s.
- Nieve, barro, arena y mar bravo tienen un sonido de fondo muy bajo; despejado y cosecha, ninguno.
- La música (`animacion/musica.ts`) está compuesta en el código y tocada con osciladores: un ciclo de 40 compases con partes que cambian. Qué intensidad suena sale de `nivel.ts`, que mira solo la fase y los países de cada uno: la tensión reacciona a Dominio, nunca a un objetivo secreto.
- Música y efectos tienen volumen y silencio propios, guardados por dispositivo (`vendaval.audio`). El botón de la franja calla todo.
- Un toque durante la pausa de los dados pasa al choque; "Saltear" termina el combate. La última tirada queda en el panel hasta que una persona juegue otra cosa.
- En pantallas anchas (15/8 o más) y en el celular la jugada va en una columna a la izquierda: abajo le quitaba alto al mapa. La placa del terreno va dentro de la franja.
- Con `prefers-reduced-motion`, tácticas y terreno se avisan con un cartel quieto.
- Los controles le dicen al mapa cuánto espacio ocupan con las variables CSS `--libre-*`.
