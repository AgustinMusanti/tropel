import { aplicar, crearPartida, decidir, jugadorActivo, vistaPara, type Casa, type Control } from '@vendaval/engine'
import { describe, expect, it } from 'vitest'
import { mostrar } from './mostrar.ts'

describe('lo que se muestra', () => {
  it.each([[1, false], [2, true], [3, false], [4, true]])('siguiendo solo los eventos se llega al mismo mapa que el motor (semilla %i)', (semilla, todo) => {
    let { estado } = crearPartida({
      semilla, opciones: { terreno: todo, tacticas: todo, comandante: todo, obras: semilla !== 3 },
      jugadores: (['brasa', 'petrel', 'junco'] as Casa[]).map((casa) => ({ nombre: casa, casa, control: 'bot' as Control })),
    })
    let k = semilla
    const rnd = (): number => (k = (k * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 760 && estado.fase !== 'fin'; i++) {
      const yo = estado.fase === 'ubicacion' ? estado.jugadores.find((j) => !j.listo)!.id : jugadorActivo(estado)
      const accion = decidir(vistaPara(estado, yo), yo, 'picante', rnd)
      const paso = aplicar(estado, accion)
      const mesa = paso.eventos.reduce(mostrar, estado.territorios)
      const corto = (t: typeof mesa): string => Object.entries(t).map(([id, x]) => `${id}:${x.dueno}:${x.tropas}:${x.niebla}:${x.muralla}:${x.catapulta}:${x.castillo}`).join(' ')
      expect(corto(mesa), JSON.stringify([accion, paso.eventos])).toBe(corto(paso.estado.territorios))
      estado = paso.estado
    }
  })
})
