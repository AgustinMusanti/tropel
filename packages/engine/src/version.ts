/** Las partidas guardadas con el viento (versión 3), sin catapultas ni castillos (4), sin equipos ni pactos (5) o sin estilos (6) se siguen jugando, con las reglas con que empezaron: se las pasa al formato de hoy. Las de antes tenían otro mapa y no se puede. */
import { sortearTerreno } from './terreno.ts'
import { VERSION, type Estado, type Evento, type Opciones } from './tipos.ts'

export const seActualiza = (version: unknown): boolean => version === VERSION || version === 3 || version === 4 || version === 5 || version === 6

export function opcionesAlDia(o: Opciones): Opciones {
  if ('equipos' in o) return o
  const { viento, ...resto } = o as Opciones & { viento?: unknown }
  return { ...resto, ...(viento !== undefined && { terreno: viento === true }), obras: resto.obras ?? false, equipos: false, pactos: false }
}
export function estadoAlDia(viejo: Estado): Estado {
  const de = viejo.version as number
  if (de === VERSION) return viejo
  const { viento: _, ...e } = structuredClone(viejo) as Estado & { viento?: unknown }
  Object.assign(e, { version: VERSION, opciones: opcionesAlDia(e.opciones) })
  for (const j of e.jugadores) j.estilo = null
  if (de > 5) return e
  e.pactos = []
  e.turno.cartaDada = false
  for (const j of e.jugadores) j.equipo = null
  if (de > 4) return e
  e.turno.disparos = []
  for (const t of Object.values(e.territorios)) Object.assign(t, { catapulta: false, castillo: false })
  if (de > 3) return e
  Object.assign(e, { terreno: 'despejado', pronostico: 'despejado' })
  e.turno.pasoSecreto = false
  if (e.opciones.terreno) e.pronostico = sortearTerreno(e, 'despejado')
  return e
}
/** Uno por uno, sin sacar ninguno: hay marcas que apuntan a su posición. */
export const eventosAlDia = (evs: readonly Evento[]): Evento[] => evs.map((ev) => {
  const x = ev as { tipo: string; ronda?: number }
  if (x.tipo === 'viento_cambio') return { tipo: 'terreno_cambio', ronda: x.ronda ?? 1, terreno: 'despejado', pronostico: 'despejado' }
  // Lo guardado puede traer menos campos de los que dice el tipo.
  if (ev.tipo === 'dados_tirados') return Object.assign({ nieve: false, freno: null, castillo: false }, ev)
  if (ev.tipo === 'territorio_conquistado') return Object.assign({ castillo: false, catapulta: null }, ev)
  if (ev.tipo === 'turno_iniciado') return Object.assign({ cosecha: 0 }, ev)
  return ev
})
