# Vendaval

Juego web de conquista por turnos. La especificación completa está en `PROMPT.md`. Interfaz, código y mensajes en español rioplatense.

**Hito actual: 2 (mapa y dirección visual).** Cerrado: 1.

## Comandos
- `npm test` · `npm run cobertura` · `npm run tipos`
- `npm run simular -- 2000 --doc`: balance con bots; reescribe `docs/balance.md`. Para explorar sin tocar archivos: `-- 1000 --breve --solo=2 "--cfg=dominio.2=26;refuerzoDivisor=3"`.
- `npm run mapa`: regenera `packages/engine/src/mapa.datos.ts` (semilla fija).

## Arquitectura
- `packages/engine`: motor puro. Node corre los `.ts` directo, así que los imports llevan extensión y no hay sintaxis que no se pueda borrar (enums, etc.).
  - `config.ts` todos los números · `motor.ts` `aplicar(estado, acción) → { estado, eventos }` · `tablero.ts` consultas y motivos ("La ruta está cerrada por Pampero") · `combate.ts` dados y probabilidad exacta · `vista.ts` lo único que puede salir hacia un jugador · `bots.ts` deciden con una `Vista`, no con el estado.
  - Una acción inválida lanza `AccionInvalida` con un mensaje listo para mostrar.
- `sim/`: partidas entre bots y simulador en paralelo.

## Decisiones
- El generador del mapa se hizo en el hito 1: sin adyacencias reales no se puede balancear.
- Balance: con los números originales el primero ganaba el 73 % y la mediana era de 4 rondas (2 jugadores). Cambiaron: refuerzos territorios/3 (era /2), neutrales con 4 tropas (eran 2), dominio 28/24/20/18/18 (era 24/20/18/16/16) y tropas extra por puesto 5/4/2/2/2 (era 1). El resto sigue igual al documento.
- Al conquistar entra 1 tropa sola y `ocupar` mueve el resto: ningún territorio queda en 0. Si no hay nada que elegir, no pregunta.
- "Combate" = asaltos seguidos entre el mismo origen y destino. Define Moral alta y el +1 del comandante defensor.
- Relance a fondo: automático, solo si mejora el resultado esperado. La probabilidad mostrada usa la misma regla.
- Muralla suma un dado aunque haya 1 tropa; las bajas nunca superan las tropas.
- El comandante vuelve al territorio propio con más tropas y se puede reubicar durante esos refuerzos. Al inicio también se elige.
- Sabotaje alcanza también a Clanes Libres. Niebla no frena el Sabotaje.
- Con 6 cartas al cerrar el turno se puede canjear; esas tropas se ubican ahí mismo.
- Último jugador en pie: gana en el acto. Partida corta empatada: más tropas; después, quien jugó más tarde.
