/** Las partidas guardadas con el viento (versión 3) se siguen jugando: se las pasa al formato de hoy. Las de antes tenían otro mapa y no se puede. */
import { sortearTerreno } from './terreno.ts'
import { VERSION, type Estado, type Evento, type Opciones } from './tipos.ts'

export const seActualiza = (version: unknown): boolean => version === VERSION || version === 3

export function opcionesAlDia(o: Opciones): Opciones {
  if (!('viento' in o)) return o
  const { viento, ...resto } = o as Opciones & { viento: unknown }
  return { ...resto, terreno: viento === true }
}
export function estadoAlDia(viejo: Estado): Estado {
  if ((viejo.version as number) !== 3) return viejo
  const { viento: _, ...e } = structuredClone(viejo) as Estado & { viento: unknown }
  Object.assign(e, { version: VERSION, opciones: opcionesAlDia(e.opciones), terreno: 'despejado', pronostico: 'despejado' })
  e.turno.pasoSecreto = false
  if (e.opciones.terreno) e.pronostico = sortearTerreno(e, 'despejado')
  return e
}
/** Uno por uno, sin sacar ninguno: hay marcas que apuntan a su posición. */
export const eventosAlDia = (evs: readonly Evento[]): Evento[] => evs.map((ev) => {
  const x = ev as { tipo: string; ronda?: number }
  if (x.tipo === 'viento_cambio') return { tipo: 'terreno_cambio', ronda: x.ronda ?? 1, terreno: 'despejado', pronostico: 'despejado' }
  // Lo guardado puede traer menos campos de los que dice el tipo.
  if (ev.tipo === 'dados_tirados') return Object.assign({ nieve: false, freno: null }, ev)
  if (ev.tipo === 'turno_iniciado') return Object.assign({ cosecha: 0 }, ev)
  return ev
})
