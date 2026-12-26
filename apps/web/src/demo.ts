/**
 * Partida de muestra para el hito 2: la juegan los bots hasta un momento interesante.
 * En el hito 3 la reemplaza la partida real. `?jugadores=6` y `?viento=vendaval` sirven para revisar el diseño.
 */
import {
  aplicar, conexion, crearPartida, decidir, jugadorActivo, objetivosDeAtaque, pronosticoAtaque, territoriosDe, vistaPara,
  type Casa, type Estado, type Evento, type Viento, type Vista,
} from '@vendaval/engine'

export interface Escena { vista: Vista; eventos: Evento[]; desde: string; hacia: string }
const NOMBRES = ['Agus', 'Nico', 'Lola', 'Fede', 'Juana', 'Tito']
const ORDEN: Casa[] = ['brasa', 'petrel', 'anzuelo', 'junco', 'nacar', 'nudo']

export function escenaDeMuestra(): Escena {
  const q = new URLSearchParams(location.search)
  const n = Math.min(6, Math.max(2, Number(q.get('jugadores')) || 2))
  const viento = q.get('viento') as Viento | null
  for (let semilla = 1; semilla < 400; semilla++) {
    let { estado } = crearPartida({
      semilla, jugadores: ORDEN.slice(0, n).map((casa, i) => ({ nombre: NOMBRES[i]!, casa, control: 'humano' })),
    })
    const eventos: Evento[] = []
    let k = semilla
    const rnd = (): number => (k = (k * 16807) % 2147483647) / 2147483647
    for (let paso = 0; paso < 1500 && estado.fase !== 'fin'; paso++) {
      const yo = estado.fase === 'ubicacion' ? estado.jugadores.find((j) => !j.listo)!.id : jugadorActivo(estado)
      if (yo === 0 && estado.ronda >= 4 && estado.fase === 'ataque' && !estado.turno.pendiente && estado.turno.conquistas > 0) {
        const final = viento ? { ...estado, viento } : estado
        const plan = buscarAtaque(final)
        if (plan && estado.jugadores[0]!.mano.length >= 3) {
          return { vista: vistaPara(final, 0), eventos, ...plan }
        }
      }
      const r = aplicar(estado, decidir(vistaPara(estado, yo), yo, 'picante', rnd))
      estado = r.estado
      eventos.push(...r.eventos)
    }
  }
  throw new Error('No apareció una escena de muestra')
}

/** Un ataque parejo y, si el viento deja, por mar: es lo que hace distinto al juego. */
function buscarAtaque(e: Estado): { desde: string; hacia: string } | null {
  for (const desde of territoriosDe(e, 0))
    for (const hacia of objetivosDeAtaque(e, 0, desde)) {
      const p = pronosticoAtaque(e, desde, hacia)
      if (e.territorios[hacia]!.dueno > 0 && conexion(e, 0, desde, hacia)?.via === (e.viento === 'vendaval' ? 'tierra' : 'mar') && p > 0.55 && p < 0.92) return { desde, hacia }
    }
  return null
}
