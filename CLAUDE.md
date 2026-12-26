# Vendaval

Juego web de conquista por turnos. La especificación está en `PROMPT.md`; `CAMBIO-MAPA.md` la reemplaza en lo que la contradiga (mapa del mundo real, atlas antiguo, modo tranquilo, combates animados). Interfaz, código y mensajes en español rioplatense.

**Hito actual: 2 rehecho según `CAMBIO-MAPA.md`, a la espera de la aprobación del usuario (✋).** Cerrado: 1. Al aprobarse: correr `document` de Impeccable (genera `DESIGN.md`) y la revisión final del skill, y seguir con el hito 3.

## Comandos
- `npm test` · `npm run cobertura` · `npm run tipos`
- `npm run simular -- 2000 --doc`: balance con bots; reescribe `docs/balance.md`. Para explorar sin tocar archivos: `-- 1000 --breve --solo=2 "--cfg=dominio.2=26;refuerzoDivisor=3"`.
- `npm run mapa`: regenera `packages/engine/src/mapa.datos.ts` y las líneas de agua de la web a partir de Natural Earth. Países, fichas y rutas se editan en `packages/engine/scripts/mundo.ts`.
- `npm run dev -w @vendaval/web`: interfaz en el puerto 5173. `?jugadores=6` y `?completo&viento=pampero` cambian la escena de muestra. `/demo-combate`: un botón por cada animación.
- `npm run capturas -w @vendaval/web`: con el servidor levantado, captura 9 tamaños en `docs/capturas/`, corre todos los combates y falla si algo queda cortado, encimado, con menos de 44 px o si "a fondo" pasa de 3 s.

## Arquitectura
- `packages/engine`: motor puro. Node corre los `.ts` directo, así que los imports llevan extensión y no hay sintaxis que no se pueda borrar (enums, etc.).
  - `config.ts` todos los números · `motor.ts` `aplicar(estado, acción) → { estado, eventos }` · `tablero.ts` consultas y motivos ("La ruta está cerrada por Pampero") · `combate.ts` dados y probabilidad exacta · `vista.ts` lo único que puede salir hacia un jugador · `bots.ts` deciden con una `Vista`, no con el estado.
  - Una acción inválida lanza `AccionInvalida` con un mensaje listo para mostrar.
- `sim/`: partidas entre bots y simulador en paralelo.
- `apps/web`: `juego.ts` estado de la partida (`estado` del motor y `mesa` mostrada, que va un paso atrás mientras se anima) · `mapa/` (`lamina.ts` dibuja el mapa en canvas, `camara.ts` zoom) · `animacion/` (`escenario.ts` pone en escena los eventos, `figuras.ts`, `sonido.ts`, `mostrar.ts` evento → mesa) · `ui/` paneles · `demo.ts` escena de muestra, se va en el hito 3.

## Decisiones
- `opciones.viento/tacticas/comandante` vienen apagadas; apagadas no aparecen en pantalla y el motor rechaza sus acciones.
- Balance (modo tranquilo): refuerzos territorios/3, neutrales con 4 tropas, dominio 28/24/20/18/18, tropas extra por puesto 3/3/1/1/1. Detalle en `docs/balance.md`.
- Al conquistar entra 1 tropa sola y `ocupar` mueve el resto: ningún territorio queda en 0. Si no hay nada que elegir, no pregunta.
- "Combate" = asaltos seguidos entre el mismo origen y destino. Define Moral alta y el +1 del comandante defensor.
- Relance a fondo: automático, solo si mejora el resultado esperado. La probabilidad mostrada usa la misma regla.
- Muralla suma un dado aunque haya 1 tropa; las bajas nunca superan las tropas.
- El comandante vuelve al territorio propio con más tropas y se puede reubicar durante esos refuerzos. Al inicio también se elige.
- Sabotaje alcanza también a neutrales. Niebla no frena el Sabotaje.
- Con 6 cartas al cerrar el turno se puede canjear; esas tropas se ubican ahí mismo.
- Último jugador en pie: gana en el acto. Partida corta empatada: más tropas; después, quien jugó más tarde.

### Visual
- El contrato de dirección está en `apps/web/.impeccable/surfaces/`. La fija `CAMBIO-MAPA.md`.
- El color del país es del continente; el dueño se ve en la ficha (color y emblema) y en el filo interior de la frontera.
- El mapa va en canvas por baldosas: como SVG, cada zoom congelaba la pantalla medio segundo. Solo se repinta el país que cambia.
- Las animaciones no deciden nada: muestran eventos. Pase lo que pase, al terminar `mesa` = `estado.territorios`.
- Los controles le dicen al mapa cuánto espacio ocupan con las variables CSS `--libre-*`.
