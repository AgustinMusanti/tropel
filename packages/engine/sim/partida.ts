import { aplicar, crearPartida, decidir, jugadorActivo, vistaPara, type Casa, type Estado, type Opciones } from '../src/index.ts'
import { siguiente } from '../src/azar.ts'
import type { Nivel } from '../src/bots.ts'

const CASAS: Casa[] = ['petrel', 'anzuelo', 'nacar', 'brasa', 'junco', 'nudo']
export interface Final { estado: Estado; acciones: number; trabada: boolean }

/** Juega una partida completa entre bots. Cada bot recibe solo su vista. */
export function jugar(
  semilla: number, niveles: Nivel[], opciones: Partial<Opciones> = {}, alPaso?: (e: Estado) => void, maxRondas = 80,
): Final {
  let { estado } = crearPartida({
    semilla, opciones, jugadores: niveles.map((control, i) => ({ nombre: `Bot ${i + 1}`, casa: CASAS[i]!, control })),
  })
  const az = { azar: semilla ^ 0x5bd1e995 }
  const rnd = (): number => siguiente(az)
  let acciones = 0
  while (estado.fase !== 'fin' && estado.ronda <= maxRondas) {
    if (acciones > 40_000) throw new Error(`Partida ${semilla}: los bots no avanzan`)
    const yo = estado.fase === 'ubicacion' ? estado.jugadores.find((j) => !j.listo)!.id : jugadorActivo(estado)
    estado = aplicar(estado, decidir(vistaPara(estado, yo), yo, niveles[yo]!, rnd)).estado
    acciones++
    alPaso?.(estado)
  }
  return { estado, acciones, trabada: estado.fase !== 'fin' }
}
