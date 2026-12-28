/** Consultas sobre lo que está a la vista. Sirven igual para el estado completo y para una vista. */
import { CONFIG } from './config.ts'
import { IDS, MAPA, existe, nombre, otraPunta, region, rutasDesde, territorio, type RutaMapa } from './mapa.ts'
import { motivoDePaz, sonCompaneros } from './alianzas.ts'
import { NEUTRAL, type Carta, type Tablero } from './tipos.ts'

export const jugadorActivo = (t: Tablero): number => t.orden[t.puesto]!
export const territoriosDe = (t: Tablero, j: number): string[] => IDS.filter((id) => t.territorios[id]!.dueno === j)
export const cuantosTiene = (t: Tablero, j: number): number => {
  let n = 0
  for (const id of IDS) if (t.territorios[id]!.dueno === j) n++
  return n
}
export const regionCompleta = (t: Tablero, r: string, j: number): boolean =>
  region(r).territorios.every((id) => t.territorios[id]!.dueno === j)
export const regionesDe = (t: Tablero, j: number): string[] =>
  MAPA.regiones.filter((r) => regionCompleta(t, r.id, j)).map((r) => r.id)

export function refuerzosDe(t: Tablero, j: number): { base: number; bonos: { region: string; tropas: number }[]; cosecha: number; total: number } {
  const base = Math.max(CONFIG.refuerzoMinimo, Math.floor(cuantosTiene(t, j) / CONFIG.refuerzoDivisor))
  const bonos = regionesDe(t, j).map((r) => ({ region: r, tropas: region(r).bono }))
  const cosecha = t.terreno === 'cosecha' ? CONFIG.terreno.tropasCosecha : 0
  return { base, bonos, cosecha, total: base + cosecha + bonos.reduce((s, b) => s + b.tropas, 0) }
}
export const puntosDe = (t: Tablero, j: number): number =>
  cuantosTiene(t, j) + regionesDe(t, j).reduce((s, r) => s + region(r).bono, 0)

export type Conexion = { via: 'tierra' } | { via: 'mar'; ruta: RutaMapa }
export function conexion(a: string, b: string): Conexion | null {
  if (territorio(a).vecinos.includes(b)) return { via: 'tierra' }
  const r = rutasDesde(a).find((x) => otraPunta(x, a) === b)
  return r ? { via: 'mar', ruta: r } : null
}

const VECINOS = new Map(IDS.map((id) => [id, [...territorio(id).vecinos, ...rutasDesde(id).map((r) => otraPunta(r, id))]]))
/** Vecinos por tierra o por mar. Las rutas están siempre abiertas. */
export const alcanzables = (desde: string): readonly string[] => VECINOS.get(desde)!

/** Territorios propios unidos a `desde` por una cadena propia (sin incluirlo). */
export function cadenaPropia(t: Tablero, j: number, desde: string): Set<string> {
  const visto = new Set([desde]), cola = [desde]
  while (cola.length)
    for (const v of alcanzables(cola.pop()!))
      if (!visto.has(v) && t.territorios[v]!.dueno === j) { visto.add(v); cola.push(v) }
  visto.delete(desde)
  return visto
}

/** Por qué no se puede atacar, en palabras para el jugador. null si se puede. */
export function motivoNoAtacar(t: Tablero, j: number, desde: string, hacia: string): string | null {
  if (!existe(desde) || !existe(hacia)) return 'Ese territorio no existe.'
  const o = t.territorios[desde]!, d = t.territorios[hacia]!
  if (o.dueno !== j) return `${nombre(desde)} no es tuyo.`
  if (d.dueno === j) return `${nombre(hacia)} ya es tuyo.`
  const paz = motivoDePaz(t, j, hacia)
  if (paz) return paz
  if (o.tropas < 2) return `En ${nombre(desde)} hay una sola tropa: tiene que quedarse.`
  if (!conexion(desde, hacia)) return `${nombre(hacia)} no limita con ${nombre(desde)}.`
  if (d.niebla) return `${nombre(hacia)} está cubierto de niebla: no se lo puede atacar.`
  return null
}
export const objetivosDeAtaque = (t: Tablero, j: number, desde: string): string[] =>
  alcanzables(desde).filter((h) => motivoNoAtacar(t, j, desde, h) === null)

export function motivoNoReagrupar(t: Tablero, j: number, desde: string, hacia: string): string | null {
  if (!existe(desde) || !existe(hacia)) return 'Ese territorio no existe.'
  if (desde === hacia) return 'Elegí dos territorios distintos.'
  if (t.territorios[desde]!.dueno !== j) return `${nombre(desde)} no es tuyo.`
  const regalo = sonCompaneros(t, j, t.territorios[hacia]!.dueno)
  if (t.territorios[hacia]!.dueno !== j && !regalo) return `${nombre(hacia)} no es tuyo.`
  if (t.turno.reagrupesRestantes < 1) return 'Ya reagrupaste este turno.'
  if (t.territorios[desde]!.tropas < 2) return `En ${nombre(desde)} hay una sola tropa: tiene que quedarse.`
  if (regalo) return conexion(desde, hacia) ? null : `Para pasarle tropas a ${t.jugadores[t.territorios[hacia]!.dueno]!.nombre}, ${nombre(hacia)} tiene que limitar con ${nombre(desde)}.`
  if (!cadenaPropia(t, j, desde).has(hacia)) return `No hay un camino tuyo entre ${nombre(desde)} y ${nombre(hacia)}.`
  return null
}

/** A dónde pueden ir las tropas de ese país al reagrupar: la cadena propia y los vecinos del compañero. */
export const destinosDe = (t: Tablero, j: number, desde: string): string[] =>
  [...cadenaPropia(t, j, desde), ...alcanzables(desde).filter((id) => sonCompaneros(t, j, t.territorios[id]!.dueno))]

export const motivoNoPasoSecreto = (t: Tablero): string | null =>
  t.terreno !== 'mar_bravo' ? 'Paso secreto sirve cuando hay Mar bravo. Guardala para otra ronda.' : t.turno.pasoSecreto ? 'Ya tenés el paso.' : null
export function motivoNoSabotear(t: Tablero, j: number, id: string): string | null {
  if (!existe(id)) return 'Ese territorio no existe.'
  const d = t.territorios[id]!
  if (d.dueno === j) return 'No podés sabotearte a vos.'
  const paz = motivoDePaz(t, j, id)
  if (paz) return paz
  if (!alcanzables(id).some((v) => t.territorios[v]!.dueno === j)) return `${nombre(id)} no limita con ningún territorio tuyo.`
  return d.tropas < 2 ? `En ${nombre(id)} queda una sola tropa: no hay nada que sabotear.` : null
}
export const nombreDueno = (t: Tablero, j: number): string => (j === NEUTRAL ? 'neutral' : t.jugadores[j]!.nombre)

/** Por qué no se puede elegir ese país en el reparto inicial. */
export function motivoNoElegir(t: Tablero, j: number, id: string): string | null {
  if (!existe(id)) return 'Ese territorio no existe.'
  const d = t.territorios[id]!.dueno
  if (d !== NEUTRAL) return d === j ? `${nombre(id)} ya es tuyo.` : `${nombre(id)} ya es de ${t.jugadores[d]!.nombre}.`
  const r = region(territorio(id).region)
  if (r.territorios.every((x) => x === id || t.territorios[x]!.dueno === j)) return `Con ese completás ${r.nombre}. En el reparto no se puede.`
  return null
}
export const elegibles = (t: Tablero, j: number): string[] => IDS.filter((id) => motivoNoElegir(t, j, id) === null)
export const cupoDe = (t: Tablero): number => CONFIG.preparacion[t.jugadores.length]!.territorios

/** Por qué esa carta no da hoy sus tropas de país. null si las da. */
export function motivoNoBono(t: Tablero, j: number, c: Carta): string | null {
  if (c.usada) return `${nombre(c.pais)} ya te dio sus tropas. Todavía sirve para canjear.`
  if (t.fase !== 'refuerzos' && t.fase !== 'carta') return 'Las tropas de país se suman al levantar la carta o en tus refuerzos.'
  if (t.fase === 'carta' && !t.turno.levantadas.includes(c.id)) return 'Ahora solo podés usar la carta que levantaste.'
  if (t.territorios[c.pais]!.dueno !== j) return `${nombre(c.pais)} no es tuyo.`
  return null
}
/** Mano llena al empezar el turno: hay que canjear antes que nada. */
export const debeCanjear = (t: Tablero, cartas: number): boolean => t.fase === 'refuerzos' && cartas >= CONFIG.manoMaxima

/** A quién le toca. En la ubicación inicial, el primero del orden que no confirmó. */
export const turnoDe = (t: Tablero): number => (t.fase === 'ubicacion' ? t.orden.find((id) => !t.jugadores[id]!.listo) ?? t.orden[0]! : jugadorActivo(t))

// ---------- Reloj: cuánto hay y para qué. La hora la lleva quien maneja la partida. ----------

/** Segundos para lo que toca jugar ahora; 0 si se juega sin límite. */
export const segundosDe = (t: Tablero): number => (!t.opciones.tiempo || t.fase === 'fin' ? 0 : t.fase === 'eleccion' ? CONFIG.segundosEleccion : t.opciones.tiempo)
/** Cambia cuando el reloj tiene que arrancar de nuevo: otro turno, otra vuelta u otra elección. */
export const claveDelReloj = (t: Tablero): string =>
  `${t.fase === 'eleccion' ? `e${IDS.length - territoriosDe(t, NEUTRAL).length}` : t.fase === 'ubicacion' ? `u${t.vuelta}` : `r${t.ronda}`}-${turnoDe(t)}`
