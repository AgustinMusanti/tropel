import { aplicar, crearPartida, decidir, jugadorActivo, vistaPara, type Casa, type Estado, type Estilo, type Evento, type Opciones } from '../src/index.ts'
import { siguiente } from '../src/azar.ts'
import type { Nivel } from '../src/bots.ts'

const CASAS: Casa[] = ['petrel', 'anzuelo', 'nacar', 'brasa', 'junco', 'nudo']
export interface Final { estado: Estado; acciones: number; trabada: boolean }

/** Juega una partida completa entre bots. Cada bot recibe solo su vista. */
export function jugar(
  semilla: number, niveles: Nivel[], opciones: Partial<Opciones> = {}, alPaso?: (e: Estado, ev: Evento[]) => void, maxRondas = 80, sinObras: (jugador: number) => boolean = () => false,
  estilos: (Estilo | null)[] = [],
): Final {
  let { estado } = crearPartida({
    semilla, opciones, jugadores: niveles.map((control, i) => ({ nombre: `Bot ${i + 1}`, casa: CASAS[i]!, control, estilo: estilos[i] ?? null, ...(opciones.equipos && { equipo: i % 2 }) })),
  })
  const az = { azar: semilla ^ 0x5bd1e995 }
  const rnd = (): number => siguiente(az)
  let acciones = 0
  while (estado.fase !== 'fin' && estado.ronda <= maxRondas) {
    if (acciones > 40_000) throw new Error(`Partida ${semilla}: los bots no avanzan`)
    const yo = estado.fase === 'ubicacion' ? estado.jugadores.find((j) => !j.listo)!.id : jugadorActivo(estado)
    // Para medir si conviene construir: a algunos se les esconde que se puede.
    const vista = vistaPara(estado, yo)
    const paso = aplicar(estado, decidir(sinObras(yo) ? { ...vista, opciones: { ...vista.opciones, obras: false } } : vista, yo, niveles[yo]!, rnd))
    estado = paso.estado
    acciones++
    alPaso?.(estado, paso.eventos)
  }
  return { estado, acciones, trabada: estado.fase !== 'fin' }
}
