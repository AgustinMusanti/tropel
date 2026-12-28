import {
  aplicar, crearMazo, crearPartida, IDS, motivoInvalida, NEUTRAL,
  type Accion, type Carta, type Casa, type Estado, type Evento, type Opciones, type Tactica,
} from '../src/index.ts'

export const CASAS: Casa[] = ['petrel', 'anzuelo', 'nacar', 'brasa', 'junco', 'nudo']
export const nueva = (n = 2, semilla = 1, opciones: Partial<Opciones> = {}): Estado =>
  crearPartida({
    // Los tests cubren las reglas completas; el modo tranquilo y el reparto por elección tienen los suyos.
    semilla, opciones: { repartoAlAzar: true, terreno: true, obras: true, tacticas: true, comandante: true, ...opciones },
    jugadores: CASAS.slice(0, n).map((casa, i) => ({ nombre: ['Agus', 'Nico', 'Lola', 'Fede', 'Juana', 'Tito'][i]!, casa, control: 'humano' as const })),
  }).estado

export interface Puesta { [id: string]: [dueno: number, tropas: number] }
/**
 * Partida ya empezada, en fase de ataque del jugador 0, con el tablero que se pida.
 * Lo que no se nombra es neutral con 1 tropa. Los comandantes quedan afuera y el terreno despejado.
 */
export function escena(puesta: Puesta, n = 2, opciones: Partial<Opciones> = {}): Estado {
  const e = nueva(n, 5, opciones)
  e.orden = e.jugadores.map((j) => j.id)
  e.fase = 'ataque'
  e.terreno = 'despejado'
  e.pronostico = 'despejado'
  for (const id of IDS) e.territorios[id] = { dueno: NEUTRAL, tropas: 1, niebla: false, muralla: false, catapulta: false, castillo: false }
  for (const [id, [dueno, tropas]] of Object.entries(puesta)) Object.assign(e.territorios[id]!, { dueno, tropas })
  for (const j of e.jugadores) {
    Object.assign(j, { listo: true, porUbicar: 0, objetivo: 'capitan_de_puerto', comandante: { territorio: null, vuelveEn: 99, reubicable: false } })
  }
  return e
}
export const conComandante = (e: Estado, j: number, territorio: string): Estado => {
  e.jugadores[j]!.comandante = { territorio, vuelveEn: 0, reubicable: false }
  return e
}
/** Cierra el turno levantando la carta si corresponde, sin usarla. */
export function pasarTurno(e: Estado): Estado {
  const jugador = e.orden[e.puesto]!
  e = aplicar(e, { tipo: 'terminar_turno', jugador }).estado
  if (e.fase !== 'carta') return e
  return correr(e, { tipo: 'levantar_carta', jugador }, { tipo: 'terminar_turno', jugador }).e
}
export const cartaDePais = (pais: string): Carta => crearMazo().find((c) => c.pais === pais)!
export const cartaDe = (t: Tactica, copia = 0): Carta => crearMazo().filter((c) => c.tactica === t)[copia]!
export const darCartas = (e: Estado, j: number, ...cartas: Carta[]): Estado => {
  e.jugadores[j]!.mano.push(...cartas)
  e.mazo = e.mazo.filter((c) => !cartas.some((x) => x.id === c.id))
  return e
}
/** Aplica varias acciones seguidas y junta los eventos. */
export function correr(e: Estado, ...acciones: Accion[]): { e: Estado; ev: Evento[] } {
  const ev: Evento[] = []
  for (const a of acciones) {
    const p = aplicar(e, a)
    e = p.estado
    ev.push(...p.eventos)
  }
  return { e, ev }
}
export const de = <T extends Evento['tipo']>(ev: Evento[], tipo: T): Extract<Evento, { tipo: T }>[] =>
  ev.filter((x): x is Extract<Evento, { tipo: T }> => x.tipo === tipo)
export const motivo = motivoInvalida
export const tropasTotales = (e: Estado): number => IDS.reduce((s, id) => s + e.territorios[id]!.tropas, 0)
/** Prueba semillas hasta que el resultado cumpla: así los tests con dados no dependen de una secuencia fija. */
export function conSuerte(e: Estado, a: Accion, vale: (r: { e: Estado; ev: Evento[] }) => boolean): { e: Estado; ev: Evento[] } {
  for (let azar = 1; azar < 5000; azar++) {
    const r = correr({ ...e, azar }, a)
    if (vale(r)) return r
  }
  throw new Error('Ninguna semilla dio ese resultado')
}
