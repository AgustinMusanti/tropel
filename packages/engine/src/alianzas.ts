/** Equipos (2 contra 2) y pactos de no agresión: quién está con quién. Sirve igual para el estado completo y para una vista. */
import { CONFIG } from './config.ts'
import { existe, IDS, nombre } from './mapa.ts'
import type { Pacto, Tablero } from './tipos.ts'

// ---------- Equipos ----------

/** Juegan juntos dos jugadores distintos. Un neutral no es de nadie. */
export const sonCompaneros = (t: Tablero, a: number, b: number): boolean =>
  a !== b && a >= 0 && b >= 0 && t.jugadores[a]!.equipo !== null && t.jugadores[a]!.equipo === t.jugadores[b]!.equipo
/** Los que ganan y pierden juntos: el propio jugador y, de a dos, su compañero. */
export const equipoDe = (t: Tablero, j: number): number[] => t.jugadores.filter((x) => x.id === j || sonCompaneros(t, j, x.id)).map((x) => x.id)
export const companeroDe = (t: Tablero, j: number): number | null => t.jugadores.find((x) => sonCompaneros(t, j, x.id))?.id ?? null

/** Países que cuentan para el Dominio: los propios y, en equipos, los del compañero. `suponiendo`: como si ese ya fuera suyo. */
export function dominioDe(t: Tablero, j: number, suponiendo?: string): number {
  const suyos = equipoDe(t, j)
  let n = 0
  for (const id of IDS) if (id === suponiendo || suyos.includes(t.territorios[id]!.dueno)) n++
  return n
}
/** Cuántos países hacen falta para ganar por Dominio. */
export const metaDominio = (t: Tablero): number => (t.opciones.equipos ? CONFIG.equipos.dominio : CONFIG.dominio[t.jugadores.length]!)
export const quienesGanaron = (t: Tablero): number[] => (t.resultado ? equipoDe(t, t.resultado.ganador) : [])

/** Por qué no se le puede dar una carta al compañero. */
export function motivoNoDarCarta(t: Tablero, j: number): string | null {
  const c = companeroDe(t, j)
  if (c === null) return 'En esta partida no hay equipos.'
  const x = t.jugadores[c]!
  if (!x.vivo) return `${x.nombre} ya quedó afuera.`
  if (t.turno.cartaDada) return 'Ya le diste una carta este turno.'
  const suyas = 'cantidadCartas' in x ? (x.cantidadCartas as number) : (x as unknown as { mano: unknown[] }).mano.length
  return suyas >= CONFIG.manoMaxima ? `${x.nombre} ya tiene ${CONFIG.manoMaxima} cartas.` : null
}

// ---------- Pactos ----------

const vivos = (t: Tablero): number => t.jugadores.filter((x) => x.vivo).length
/** Pactos en juego: prendidos, todos contra todos, desde cuatro jugadores y mientras queden más de dos. */
export const hayPactos = (t: Tablero): boolean =>
  t.opciones.pactos && !t.opciones.equipos && t.jugadores.length >= CONFIG.pactos.jugadoresMin && vivos(t) > 2
export const otraParte = (p: Pacto, j: number): number => (p.de === j ? p.a : p.de)
/** El pacto firmado de un jugador, también si lo rompieron en este turno: hasta que termine, sigue atando. */
export const pactoDe = (t: Tablero, j: number): Pacto | null => t.pactos.find((p) => p.estado !== 'propuesto' && (p.de === j || p.a === j)) ?? null
export const pactoEntre = (t: Tablero, a: number, b: number): Pacto | null => { const p = pactoDe(t, a); return p && otraParte(p, a) === b ? p : null }
/** Lo que propuso y todavía no le contestaron. */
export const propuestaDe = (t: Tablero, j: number): Pacto | null => t.pactos.find((p) => p.estado === 'propuesto' && p.de === j) ?? null
export const propuestasPara = (t: Tablero, j: number): Pacto[] => t.pactos.filter((p) => p.estado === 'propuesto' && p.a === j)

const NEGOCIA: readonly string[] = ['refuerzos', 'ataque', 'reagrupar']
function motivoNoNegociar(t: Tablero): string | null {
  if (!hayPactos(t)) return t.opciones.pactos && !t.opciones.equipos && t.jugadores.length >= CONFIG.pactos.jugadoresMin ? 'Quedan dos jugadores: ya no hay pactos.' : 'En esta partida no hay pactos.'
  return NEGOCIA.includes(t.fase) ? null : 'Los pactos se tratan durante tu turno.'
}
export function motivoNoProponer(t: Tablero, j: number, rival: number): string | null {
  const no = motivoNoNegociar(t), r = t.jugadores[rival]
  if (no) return no
  if (!r || rival === j) return 'Elegí con quién.'
  if (!r.vivo) return `${r.nombre} ya quedó afuera.`
  const mio = pactoDe(t, j), suyo = pactoDe(t, rival), dicha = propuestaDe(t, j)
  if (mio) return `Ya tenés un pacto con ${t.jugadores[otraParte(mio, j)]!.nombre}: se puede uno por vez.`
  if (suyo) return `${r.nombre} ya tiene un pacto con ${t.jugadores[otraParte(suyo, rival)]!.nombre}.`
  if (dicha) return `Ya le propusiste un pacto a ${t.jugadores[dicha.a]!.nombre}: falta que conteste.`
  return propuestasPara(t, j).some((p) => p.de === rival) ? `${r.nombre} ya te propuso uno: contestale.` : null
}
export function motivoNoResponder(t: Tablero, j: number, rival: number): string | null {
  return motivoNoNegociar(t) ?? (propuestasPara(t, j).some((p) => p.de === rival) ? null : 'Esa propuesta ya no está.')
}
export function motivoNoRomper(t: Tablero, j: number): string | null {
  const p = pactoDe(t, j)
  return motivoNoNegociar(t) ?? (!p ? 'No tenés ningún pacto.' : p.estado === 'roto' ? 'Ese pacto ya está roto.' : null)
}
/** Rondas que le quedan al pacto, contando la de ahora. */
export const rondasDePacto = (t: Tablero, p: Pacto): number => Math.max(1, p.ronda + CONFIG.pactos.rondas - t.ronda)

/** Por qué no se le puede hacer daño a ese país, más allá de la distancia: es del compañero o hay un pacto. null si se puede. */
export function motivoDePaz(t: Tablero, j: number, id: string): string | null {
  if (!existe(id)) return null
  const d = t.territorios[id]!.dueno
  if (d < 0 || d === j) return null
  if (sonCompaneros(t, j, d)) return `${nombre(id)} es de ${t.jugadores[d]!.nombre}, que juega con vos.`
  const p = pactoEntre(t, j, d)
  if (!p) return null
  return p.estado === 'roto' ? `El pacto con ${t.jugadores[d]!.nombre} se termina de romper al cerrar este turno.` : `Tenés un pacto con ${t.jugadores[d]!.nombre}.`
}
