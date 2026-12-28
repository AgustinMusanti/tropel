/** Todo lo que llega de afuera pasa por acá: se arma de nuevo campo por campo y lo que no se entiende se tira. */
import { CONFIG, IDS, type Accion, type Casa, type Opciones } from '@vendaval/engine'
import type { AlServidor } from './protocolo.ts'

const CASAS: readonly string[] = ['petrel', 'anzuelo', 'nacar', 'brasa', 'junco', 'nudo'] satisfies Casa[]
const TIPOS: readonly string[] = [
  'elegir_pais', 'ubicar', 'ubicar_comandante', 'repartir_por_mi', 'confirmar_ubicacion', 'canjear', 'jugar_tactica', 'terminar_refuerzos', 'atacar',
  'relanzar', 'ocupar', 'terminar_ataque', 'reagrupar', 'terminar_turno', 'levantar_carta', 'usar_bono', 'deshacer', 'construir', 'disparar', 'dar_carta', 'proponer_pacto', 'responder_pacto', 'romper_pacto',
] satisfies Accion['tipo'][]
// `tiempo_agotado` no está en la lista a propósito: el reloj lo maneja el servidor.
type Suelto = Record<string, unknown>
const entero = (x: unknown): boolean => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 999
const pais = (x: unknown): boolean => typeof x === 'string' && IDS.includes(x)
const siONo = (x: unknown): boolean => typeof x === 'boolean'
const CAMPOS: Record<string, (x: unknown) => boolean> = {
  territorio: pais, desde: pais, hacia: pais, cantidad: entero, tropas: entero, carta: entero, rival: entero, hastaQuedar: entero,
  comandante: siONo, usar: siONo, acepta: siONo, usarComandante: siONo,
  modo: (x) => x === 'asalto' || x === 'a_fondo',
  obra: (x) => x === 'catapulta' || x === 'castillo', blanco: (x) => x === 'tropas' || x === 'castillo',
  cartas: (x) => Array.isArray(x) && x.length === 3 && x.every(entero),
}
/** El jugador lo pone el servidor: nadie puede jugar por otro. */
export function leerAccion(x: unknown, jugador: number): Accion | null {
  if (!x || typeof x !== 'object' || !TIPOS.includes((x as Suelto).tipo as string)) return null
  const a: Suelto = { tipo: (x as Suelto).tipo, jugador }
  for (const [k, vale] of Object.entries(CAMPOS)) {
    const v = Object.hasOwn(x, k) ? (x as Suelto)[k] : undefined
    if (v === undefined) continue
    if (!vale(v)) return null
    a[k] = v
  }
  return a as Accion
}
export function leerOpciones(x: unknown): Partial<Opciones> {
  const o = (x && typeof x === 'object' ? x : {}) as Suelto
  return Object.fromEntries(Object.keys(CONFIG.opciones).filter((k) => (k === 'tiempo' ? CONFIG.tiempos.includes(o[k] as number) : siONo(o[k]))).map((k) => [k, o[k]]))
}
export const leerNombre = (x: unknown): string => (typeof x === 'string' ? x.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 12).trim() : '')
export const leerCasa = (x: unknown): Casa | null => (CASAS.includes(x as string) ? (x as Casa) : null)
export const leerCodigo = (x: unknown): string => (typeof x === 'string' ? x.toUpperCase().slice(0, 4) : '')

export function leerMensaje(crudo: string): (Suelto & { t: AlServidor['t'] }) | null {
  try {
    const m = JSON.parse(crudo) as unknown
    return m && typeof m === 'object' && typeof (m as Suelto).t === 'string' ? (m as Suelto & { t: AlServidor['t'] }) : null
  } catch { return null }
}
