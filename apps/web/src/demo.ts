/**
 * Partida de muestra para el hito 2: la juegan los bots hasta un momento interesante.
 * En el hito 3 la reemplaza la partida real. `?jugadores=6` y `?completo` (viento, tácticas y comandante) sirven para revisar el diseño.
 */
import {
  aplicar, conexion, crearPartida, decidir, jugadorActivo, objetivosDeAtaque, pronosticoAtaque, territoriosDe, vistaPara,
  type Casa, type Estado, type Evento, type Opciones, type Viento,
} from '@vendaval/engine'

export interface Escena { estado: Estado; eventos: Evento[]; desde: string; hacia: string }
export const NOMBRES = ['Agus', 'Nico', 'Lola', 'Fede', 'Juana', 'Tito']
export const ORDEN: Casa[] = ['brasa', 'petrel', 'anzuelo', 'junco', 'nacar', 'nudo']
let vuelta = 0

export function escenaDeMuestra(opciones?: Partial<Opciones>): Escena {
  const q = new URLSearchParams(location.search)
  const n = Math.min(6, Math.max(2, Number(q.get('jugadores')) || 2))
  const todo = q.has('completo')
  const op = opciones ?? { viento: todo, tacticas: todo, comandante: todo }
  const viento = op.viento ? (q.get('viento') as Viento | null) : null
  const inicio = 1 + vuelta++ * 400
  for (let semilla = inicio; semilla < inicio + 400; semilla++) {
    let { estado } = crearPartida({
      semilla, opciones: op, jugadores: ORDEN.slice(0, n).map((casa, i) => ({ nombre: NOMBRES[i]!, casa, control: 'humano' })),
    })
    const eventos: Evento[] = []
    let k = semilla
    const rnd = (): number => (k = (k * 16807) % 2147483647) / 2147483647
    for (let paso = 0; paso < 1500 && estado.fase !== 'fin'; paso++) {
      const yo = estado.fase === 'ubicacion' ? estado.jugadores.find((j) => !j.listo)!.id : jugadorActivo(estado)
      if (yo === 0 && territoriosDe(estado, 0).length >= 24 / n && estado.ronda >= 3 && estado.fase === 'ataque' && !estado.turno.pendiente) {
        const final = viento ? { ...estado, viento } : estado
        const plan = buscarAtaque(final)
        if (plan && estado.jugadores[0]!.mano.length >= 2) return { estado: final, eventos, ...plan }
      }
      const r = aplicar(estado, decidir(vistaPara(estado, yo), yo, 'picante', rnd))
      estado = r.estado
      eventos.push(...r.eventos)
    }
  }
  throw new Error('No apareció una escena de muestra')
}

/** Un ataque por tierra, contra otro jugador y con final abierto. */
function buscarAtaque(e: Estado): { desde: string; hacia: string } | null {
  for (const desde of territoriosDe(e, 0))
    for (const hacia of objetivosDeAtaque(e, 0, desde)) {
      const p = pronosticoAtaque(e, desde, hacia)
      if (e.territorios[hacia]!.dueno > 0 && e.territorios[desde]!.tropas >= 5 && e.territorios[hacia]!.tropas >= 2 && conexion(e, 0, desde, hacia)?.via === 'tierra' && p > 0.55 && p < 0.95) return { desde, hacia }
    }
  return null
}
