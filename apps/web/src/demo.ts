/**
 * Mesa de muestra para revisar el diseño en `/demo-mesa`: la juegan los bots hasta un momento interesante.
 * `?jugadores=6` y `?completo` (tácticas y comandante) cambian la escena; `?eliminado` deja afuera a quien juega último; `?terreno=nieve` elige la condición (despejado, nieve, barro, arena, mar_bravo, cosecha); `?bots` sienta bots con los nombres más largos; `?obras` pone una catapulta y un castillo donde se ataca; `?refuerzos` vuelve al momento de construir; `?equipos` juega 2 contra 2; con cuatro o más, `?pacto` muestra uno firme y otro roto, y `?propuesta`, algo para contestar.
 */
import {
  aplicar, conexion, crearPartida, decidir, jugadorActivo, objetivosDeAtaque, PERSONAJES, pronosticoAtaque, territoriosDe, vistaPara,
  type Estado, type Evento, type Terreno, TERRENOS,
} from '@vendaval/engine'
import { NOMBRES, ORDEN } from './nombres.ts'

/** Los nombres más largos, para ver que entren. */
const LARGOS = ['Ricardo Corazón de León', 'Julio César', 'Juana de Arco', 'Gengis Kan', 'Juana Azurduy']

export interface Escena { estado: Estado; eventos: Evento[]; desde: string; hacia: string }

export function escenaDeMuestra(): Escena {
  const q = new URLSearchParams(location.search)
  const equipos = q.has('equipos'), n = equipos ? 4 : Math.min(6, Math.max(2, Number(q.get('jugadores')) || 2))
  const todo = q.has('completo')
  const op = { tacticas: todo, comandante: todo, equipos }
  const terreno = TERRENOS.find((t) => t === (q.get('terreno') as Terreno | null)) ?? 'despejado'
  for (let semilla = 1; semilla < 400; semilla++) {
    let { estado } = crearPartida({
      semilla, opciones: op, jugadores: ORDEN.slice(0, n).map((casa, i) => ({ ...(q.has('bots') && i ? { nombre: LARGOS[i - 1]!, control: 'picante' as const, estilo: PERSONAJES.find((p) => p.nombre === LARGOS[i - 1])!.estilo } : { nombre: NOMBRES[i]!, control: 'humano' as const }), casa, ...(equipos && { equipo: i % 2 }) })),
    })
    const eventos: Evento[] = []
    let k = semilla
    const rnd = (): number => (k = (k * 16807) % 2147483647) / 2147483647
    for (let paso = 0; paso < 1500 && estado.fase !== 'fin'; paso++) {
      const yo = estado.fase === 'ubicacion' ? estado.jugadores.find((j) => !j.listo)!.id : jugadorActivo(estado)
      if (yo === 0 && territoriosDe(estado, 0).length >= 24 / n && estado.ronda >= 3 && estado.fase === 'ataque' && !estado.turno.pendiente) {
        const final = { ...estado, terreno }
        if (q.has('eliminado')) dejarAfuera(final)
        // Los pactos que hicieron los bots no cuentan: se muestran solo los de la escena.
        const [, a, b, c] = estado.orden.filter((x) => x !== 0), otro = estado.orden.find((x) => x !== 0 && estado.jugadores[x]!.vivo)!
        final.pactos = q.has('pacto') ? [{ de: 0, a: a!, estado: 'firme', ronda: estado.ronda }, ...(b !== undefined ? [{ de: otro, a: c ?? b, estado: 'roto' as const, ronda: estado.ronda }] : [])] : q.has('propuesta') ? [{ de: otro, a: 0, estado: 'propuesto', ronda: estado.ronda }] : []
        const plan = buscarAtaque(final)
        if (plan && q.has('obras')) { final.territorios[plan.desde]!.catapulta = true; final.territorios[plan.hacia]!.castillo = true }
        if (plan && q.has('refuerzos')) { final.fase = 'refuerzos'; final.jugadores[0]!.porUbicar = 5 }
        if (plan && estado.jugadores[0]!.mano.length >= 2) return { estado: final, eventos, ...plan }
      }
      const r = aplicar(estado, decidir(vistaPara(estado, yo), yo, 'picante', rnd))
      estado = r.estado
      eventos.push(...r.eventos)
    }
  }
  throw new Error('No apareció una escena de muestra')
}

/** Sus países pasan al primer rival: solo para ver cómo queda el escudo. */
function dejarAfuera(e: Estado): void {
  const id = e.orden.at(-1)!, hereda = e.orden.find((x) => x !== id && x !== 0)!
  e.jugadores[id]!.vivo = false
  for (const t of territoriosDe(e, id)) e.territorios[t]!.dueno = hereda
}

/** Un ataque por tierra, contra otro jugador y con final abierto. */
function buscarAtaque(e: Estado): { desde: string; hacia: string } | null {
  for (const desde of territoriosDe(e, 0))
    for (const hacia of objetivosDeAtaque(e, 0, desde)) {
      const p = pronosticoAtaque(e, desde, hacia)
      if (e.territorios[hacia]!.dueno > 0 && e.territorios[desde]!.tropas >= 5 && e.territorios[hacia]!.tropas >= 2 && conexion(desde, hacia)?.via === 'tierra' && p > 0.55 && p < 0.95) return { desde, hacia }
    }
  return null
}
