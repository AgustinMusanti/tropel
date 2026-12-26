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
  { id: 'sal_y_bruma', titulo: 'Sal y bruma', armar: (n) => [completas('cardal', 'bruma'), total(n('sal_y_bruma'))] },
  { id: 'costa_del_poniente', titulo: 'La costa del poniente', armar: (n) => [completas('cardal', 'marejada'), total(n('costa_del_poniente'))] },
  { id: 'humo_en_el_agua', titulo: 'Humo en el agua', armar: (n) => [completas('bruma', 'ferral'), total(n('humo_en_el_agua'))] },
  { id: 'hierro_y_marea', titulo: 'Hierro y marea', armar: (n) => [{ tipo: 'entre', regiones: ['ferral', 'marejada'], cantidad: n('hierro_y_marea_entre') }, total(n('hierro_y_marea'))] },
  { id: 'vidrio_soplado', titulo: 'Vidrio soplado', armar: (n) => [completas('vidrial'), total(n('vidrio_soplado'))] },
  { id: 'techo_del_viento', titulo: 'El techo del viento', armar: (n) => [completas('corona'), total(n('techo_del_viento'))] },
  { id: 'nudos_marineros', titulo: 'Nudos marineros', armar: (n) => [{ tipo: 'rutas', cantidad: n('nudos_marineros') }] },
  { id: 'guardia_alta', titulo: 'Guardia alta', armar: (n) => [{ tipo: 'guarnicion', cantidad: n('guardia_alta'), tropas: 2 }] },
  { id: 'puno_cerrado', titulo: 'Puño cerrado', armar: (n) => [{ tipo: 'guarnicion', cantidad: n('puno_cerrado'), tropas: 4 }] },
  { id: 'un_pie_en_cada_isla', titulo: 'Un pie en cada isla', armar: (n) => [{ tipo: 'presencia', porRegion: n('un_pie_por_region') }, total(n('un_pie_en_cada_isla'))] },
  { id: 'llave_de_los_muelles', titulo: 'La llave de los muelles', armar: (n) => [{ tipo: 'costa', cantidad: n('llave_de_los_muelles') }] },
  { id: 'fragua_propia', titulo: 'Fragua propia', armar: (n) => [completas('ferral'), { tipo: 'rutas', cantidad: n('fragua_rutas') }, total(n('fragua_propia'))] },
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
    case 'entre': return `tener ${c.cantidad} territorios entre ${lista(c.regiones.map((r) => region(r).nombre))}`
    case 'territorios': return `tener ${c.cantidad} territorios en total`
    case 'guarnicion': return `tener ${c.cantidad} territorios con ${c.tropas} tropas o más cada uno`
    case 'rutas': return `controlar las dos puntas de ${c.cantidad} rutas marítimas`
    case 'presencia': return `tener al menos ${c.porRegion} ${c.porRegion === 1 ? 'territorio' : 'territorios'} en cada una de las 6 regiones`
    case 'costa': return `tener ${c.cantidad} territorios donde amarre una ruta marítima`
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
  avanceObjetivo(t, j, o).every((a) => a.actual >= a.meta)
/** De 0 a 1. */
export const progreso = (avances: Avance[]): number =>
  avances.reduce((s, a) => s + Math.min(1, a.actual / a.meta), 0) / avances.length
