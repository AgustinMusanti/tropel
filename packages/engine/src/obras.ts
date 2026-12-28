/** Catapultas y castillos: qué son y por qué no se puede construir o disparar. Sirve igual para el estado completo y para una vista. */
import { CONFIG } from './config.ts'
import { existe, IDS, nombre } from './mapa.ts'
import { motivoDePaz } from './alianzas.ts'
import { alcanzables } from './tablero.ts'
import type { Blanco, Obra, Tablero } from './tipos.ts'

const { catapulta: K, castillo: C } = CONFIG.obras
export const OBRAS: readonly Obra[] = ['catapulta', 'castillo']
export const INFO_OBRA: Record<Obra, { nombre: string; plural: string; texto: string }> = {
  catapulta: { nombre: 'Catapulta', plural: 'catapultas', texto: `Un disparo por turno, hasta ${K.alcance} países de distancia: quita ${K.bajas} tropas o destruye un castillo.` },
  castillo: { nombre: 'Castillo', plural: 'castillos', texto: `Quien defiende tira ${C.dados} dado más, hasta ${C.tope}. Si toman el país, se destruye.` },
}

export const obrasDe = (t: Tablero, j: number, obra: Obra): string[] => IDS.filter((id) => t.territorios[id]!.dueno === j && t.territorios[id]![obra])

const ALCANCE = new Map<string, readonly string[]>()
/** Países a tiro de una catapulta, por tierra o por mar, sin contar el suyo. */
export function aTiro(desde: string): readonly string[] {
  let r = ALCANCE.get(desde)
  if (!r) {
    const visto = new Set([desde])
    let borde = [desde]
    for (let i = 0; i < K.alcance; i++) borde = borde.flatMap((id) => alcanzables(id).filter((v) => !visto.has(v) && visto.add(v)))
    visto.delete(desde)
    ALCANCE.set(desde, r = [...visto])
  }
  return r
}

/** Por qué no se puede construir ahí, en palabras para el jugador. null si se puede. */
export function motivoNoConstruir(t: Tablero, j: number, id: string, obra: Obra): string | null {
  const { costo, porJugador } = CONFIG.obras[obra]
  if (!existe(id)) return 'Ese territorio no existe.'
  const x = t.territorios[id]!
  if (x.dueno !== j) return `${nombre(id)} no es tuyo.`
  if (x[obra]) return `${nombre(id)} ya tiene ${obra === 'catapulta' ? 'una catapulta' : 'un castillo'}.`
  if (obrasDe(t, j, obra).length >= porJugador) return `Ya tenés ${porJugador} ${INFO_OBRA[obra].plural}: es el máximo.`
  if (x.tropas <= costo) return `Cuesta ${costo} tropas y tiene que quedar una: en ${nombre(id)} hay ${x.tropas}.`
  return null
}

/** Por qué esa catapulta no puede disparar este turno, sin mirar a dónde. */
export function motivoNoCargar(t: Tablero, j: number, desde: string): string | null {
  if (!existe(desde)) return 'Ese territorio no existe.'
  const o = t.territorios[desde]!
  if (o.dueno !== j) return `${nombre(desde)} no es tuyo.`
  if (!o.catapulta) return `En ${nombre(desde)} no hay catapulta.`
  return t.turno.disparos.includes(desde) ? `La catapulta de ${nombre(desde)} ya disparó este turno.` : null
}
export function motivoNoDisparar(t: Tablero, j: number, desde: string, hacia: string, blanco: Blanco): string | null {
  const no = motivoNoCargar(t, j, desde)
  if (no) return no
  if (!existe(hacia)) return 'Ese territorio no existe.'
  const d = t.territorios[hacia]!
  if (d.dueno === j) return `${nombre(hacia)} es tuyo.`
  const paz = motivoDePaz(t, j, hacia)
  if (paz) return paz
  if (!aTiro(desde).includes(hacia)) return `${nombre(hacia)} queda a más de ${K.alcance} países de ${nombre(desde)}.`
  if (d.niebla) return `${nombre(hacia)} está cubierto de niebla: no se puede apuntar.`
  if (blanco === 'castillo') return d.castillo ? null : `En ${nombre(hacia)} no hay castillo.`
  return d.tropas < 2 ? `En ${nombre(hacia)} queda una sola tropa: la catapulta no conquista.` : null
}
/** Países a los que esa catapulta les puede hacer algo ahora. */
export const blancosDe = (t: Tablero, j: number, desde: string): string[] =>
  aTiro(desde).filter((h) => motivoNoDisparar(t, j, desde, h, 'tropas') === null || motivoNoDisparar(t, j, desde, h, 'castillo') === null)
/** Catapultas propias que todavía tienen a qué tirarle. */
export const catapultasListas = (t: Tablero, j: number): string[] =>
  obrasDe(t, j, 'catapulta').filter((id) => motivoNoCargar(t, j, id) === null && blancosDe(t, j, id).length > 0)
