import { DATOS_MAPA } from './mapa.datos.ts'
import type { Eje } from './tipos.ts'

export interface TerritorioMapa {
  id: string; nombre: string; region: string; path: string
  ficha: [number, number]
  /** La ficha está en el mar: hasta dónde llega su línea guía. */
  guia?: [number, number]
  radio: number; area: number; vecinos: string[]
}
export interface RegionMapa { id: string; nombre: string; bono: number; rotulo: [number, number]; contorno: string; territorios: string[] }
export interface RutaMapa {
  id: string; entre: [string, string]; eje: Eje; path: string; medio: [number, number]; largo: number
  /** Sale por el borde izquierdo del mapa y entra por el derecho, a esta altura: `path` tiene dos tramos. */
  borde?: number
}
export interface Mapa {
  ancho: number; alto: number
  regiones: RegionMapa[]; territorios: TerritorioMapa[]; rutas: RutaMapa[]
  costas: { masa: string; path: string }[]
  fronteras: { entre: [string, string]; regional: boolean; path: string }[]
  /** Límites entre países de un mismo territorio y tierra que no se juega: solo se dibujan. */
  internas: string; fondo: string
}

export const MAPA = DATOS_MAPA as Mapa
export const IDS: readonly string[] = MAPA.territorios.map((t) => t.id)

const porId = new Map(MAPA.territorios.map((t) => [t.id, t]))
const regiones = new Map(MAPA.regiones.map((r) => [r.id, r]))
const rutas = new Map(MAPA.rutas.map((r) => [r.id, r]))
const rutasDe = new Map(IDS.map((id) => [id, MAPA.rutas.filter((r) => r.entre.includes(id))]))

export const existe = (id: string): boolean => porId.has(id)
export function territorio(id: string): TerritorioMapa {
  const t = porId.get(id)
  if (!t) throw new Error(`No existe el territorio ${id}`)
  return t
}
export function region(id: string): RegionMapa {
  const r = regiones.get(id)
  if (!r) throw new Error(`No existe la región ${id}`)
  return r
}
export const ruta = (id: string): RutaMapa | undefined => rutas.get(id)
export const rutasDesde = (id: string): readonly RutaMapa[] => rutasDe.get(id) ?? []
export const otraPunta = (r: RutaMapa, id: string): string => (r.entre[0] === id ? r.entre[1] : r.entre[0])
export const nombre = (id: string): string => territorio(id).nombre
