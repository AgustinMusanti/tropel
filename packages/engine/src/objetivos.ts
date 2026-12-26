import { CONFIG } from './config.ts'
import { IDS, MAPA, region } from './mapa.ts'
import type { Tablero } from './tipos.ts'

export type Condicion =
  | { tipo: 'regiones'; regiones: string[] }
  | { tipo: 'entre'; regiones: string[]; cantidad: number }
  | { tipo: 'territorios'; cantidad: number }
  | { tipo: 'guarnicion'; cantidad: number; tropas: number }
  | { tipo: 'rutas'; cantidad: number }
  | { tipo: 'presencia'; porRegion: number }
  | { tipo: 'costa'; cantidad: number }

export interface Objetivo { id: string; titulo: string; condiciones: Condicion[] }

const COSTEROS = new Set(MAPA.rutas.flatMap((r) => r.entre))
const total = (cantidad: number): Condicion => ({ tipo: 'territorios', cantidad })
const completas = (...regiones: string[]): Condicion => ({ tipo: 'regiones', regiones })

/** Los números salen de CONFIG.objetivos, por cantidad de jugadores. */
type Num = (clave: keyof typeof CONFIG.objetivos) => number
const PLANTILLAS: { id: string; titulo: string; armar: (n: Num) => Condicion[] }[] = [
  { id: 'ruta_de_la_seda', titulo: 'La ruta de la seda', armar: (n) => [completas('asia'), total(n('ruta_de_la_seda'))] },
  { id: 'gira_europea', titulo: 'Gira europea', armar: (n) => [completas('europa'), total(n('gira_europea'))] },
  { id: 'vuelta_al_pacifico', titulo: 'Vuelta al Pacífico', armar: (n) => [completas('america_sur', 'oceania'), total(n('vuelta_al_pacifico'))] },
  { id: 'tango_y_safari', titulo: 'Tango y safari', armar: (n) => [completas('america_sur', 'africa'), total(n('tango_y_safari'))] },
  { id: 'alaska_a_ushuaia', titulo: 'De Alaska a Ushuaia', armar: (n) => [completas('america_norte', 'america_sur'), total(n('alaska_a_ushuaia'))] },
  { id: 'orillas_del_atlantico', titulo: 'Las dos orillas', armar: (n) => [{ tipo: 'entre', regiones: ['america_norte', 'africa'], cantidad: n('orillas_del_atlantico_entre') }, total(n('orillas_del_atlantico'))] },
  { id: 'mesa_mediterranea', titulo: 'Mesa mediterránea', armar: (n) => [{ tipo: 'entre', regiones: ['europa', 'africa'], cantidad: n('mesa_mediterranea_entre') }, total(n('mesa_mediterranea'))] },
  { id: 'capitan_de_puerto', titulo: 'Capitán de puerto', armar: (n) => [{ tipo: 'rutas', cantidad: n('capitan_de_puerto') }] },
  { id: 'pasaporte_completo', titulo: 'Pasaporte completo', armar: (n) => [{ tipo: 'presencia', porRegion: n('pasaporte_por_continente') }, total(n('pasaporte_completo'))] },
  { id: 'muelle_propio', titulo: 'Muelle propio', armar: (n) => [{ tipo: 'costa', cantidad: n('muelle_propio') }] },
  { id: 'nadie_desprevenido', titulo: 'Nadie desprevenido', armar: (n) => [{ tipo: 'guarnicion', cantidad: n('nadie_desprevenido'), tropas: 2 }] },
  { id: 'pocos_pero_firmes', titulo: 'Pocos pero firmes', armar: (n) => [{ tipo: 'guarnicion', cantidad: n('pocos_pero_firmes'), tropas: 4 }] },
]
export const IDS_OBJETIVOS: readonly string[] = PLANTILLAS.map((p) => p.id)

const cache = new Map<string, Objetivo>()
export function objetivo(id: string, jugadores: number): Objetivo {
  const k = `${id}${jugadores}`
  const previo = cache.get(k)
  if (previo) return previo
  const p = PLANTILLAS.find((x) => x.id === id)
  if (!p) throw new Error(`No existe el objetivo ${id}`)
  const o = { id, titulo: p.titulo, condiciones: p.armar((k) => CONFIG.objetivos[k]![jugadores - 2]!) }
  cache.set(k, o)
  return o
}

const lista = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`)
export function textoCondicion(c: Condicion): string {
  switch (c.tipo) {
    case 'regiones': return `completar ${lista(c.regiones.map((r) => region(r).nombre))}`
    case 'entre': return `tener ${c.cantidad} países entre ${lista(c.regiones.map((r) => region(r).nombre))}`
    case 'territorios': return `tener ${c.cantidad} países en total`
    case 'guarnicion': return `tener ${c.cantidad} países con ${c.tropas} tropas o más cada uno`
    case 'rutas': return `controlar las dos puntas de ${c.cantidad} rutas marítimas`
    case 'presencia': return `tener al menos ${c.porRegion} ${c.porRegion === 1 ? 'país' : 'países'} en cada uno de los 6 continentes`
    case 'costa': return `tener ${c.cantidad} países de los que salga una ruta marítima`
  }
}
export function textoObjetivo(o: Objetivo): string {
  const t = lista(o.condiciones.map(textoCondicion))
  return `${t[0]!.toUpperCase()}${t.slice(1)}.`
}

export interface Avance { condicion: Condicion; actual: number; meta: number }
/** Avance de cada condición. `suponiendo` simula que ese territorio ya es propio (lo usan los bots). */
export function avanceObjetivo(t: Tablero, j: number, o: Objetivo, suponiendo?: string): Avance[] {
  const mio = (id: string): boolean => id === suponiendo || t.territorios[id]!.dueno === j
  const contar = (ids: Iterable<string>, vale: (id: string) => boolean): number => {
    let n = 0
    for (const id of ids) if (vale(id)) n++
    return n
  }
  return o.condiciones.map((condicion) => {
    const c = condicion
    switch (c.tipo) {
      case 'regiones': {
        const ids = c.regiones.flatMap((r) => region(r).territorios)
        return { condicion, actual: contar(ids, mio), meta: ids.length }
      }
      case 'entre': return { condicion, actual: contar(c.regiones.flatMap((r) => region(r).territorios), mio), meta: c.cantidad }
      case 'territorios': return { condicion, actual: contar(IDS, mio), meta: c.cantidad }
      case 'guarnicion':
        return { condicion, actual: contar(IDS, (id) => t.territorios[id]!.dueno === j && t.territorios[id]!.tropas >= c.tropas), meta: c.cantidad }
      case 'rutas': return { condicion, actual: MAPA.rutas.filter((r) => mio(r.entre[0]) && mio(r.entre[1])).length, meta: c.cantidad }
      case 'presencia':
        return {
          condicion, meta: c.porRegion * MAPA.regiones.length,
          actual: MAPA.regiones.reduce((s, r) => s + Math.min(c.porRegion, contar(r.territorios, mio)), 0),
        }
      case 'costa': return { condicion, actual: contar(COSTEROS, mio), meta: c.cantidad }
    }
  })
}
export const cumpleObjetivo = (t: Tablero, j: number, o: Objetivo): boolean =>
  avanceObjetivo(t, j, o).every(cumplida)
export const cumplida = (a: Avance): boolean => a.actual >= a.meta
/** Lo que falta de una condición, en palabras. null si ya está. */
export function textoFalta({ condicion: c, actual, meta }: Avance): string | null {
  const n = meta - actual
  if (n <= 0) return null
  const cosa = c.tipo === 'rutas' ? (n === 1 ? 'ruta' : 'rutas') : n === 1 ? 'país' : 'países'
  return `Te ${n === 1 ? 'falta' : 'faltan'} ${n} ${cosa}`
}
/** De 0 a 1. */
export const progreso = (avances: Avance[]): number =>
  avances.reduce((s, a) => s + Math.min(1, a.actual / a.meta), 0) / avances.length
