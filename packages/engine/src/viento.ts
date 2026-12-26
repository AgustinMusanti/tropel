import { siguiente, type ConAzar } from './azar.ts'
import { CONFIG } from './config.ts'
import type { RutaMapa } from './mapa.ts'
import type { Viento } from './tipos.ts'

export const NOMBRE_VIENTO: Record<Viento, string> = {
  calma: 'Calma', sudestada: 'Sudestada', pampero: 'Pampero', popa: 'Viento de popa', vendaval: 'Vendaval',
}

export function sortearViento(e: ConAzar, anterior: Viento | null): Viento {
  const pesos = (Object.entries(CONFIG.vientos) as [Viento, number][])
    .filter(([v]) => !(v === 'vendaval' && anterior === 'vendaval'))
  let x = siguiente(e) * pesos.reduce((s, [, p]) => s + p, 0)
  for (const [v, p] of pesos) if ((x -= p) < 0) return v
  return pesos[0]![0]
}

export function vientoAbre(v: Viento, r: RutaMapa): boolean {
  if (v === 'vendaval') return false
  if (v === 'sudestada') return r.eje === 'NS'
  if (v === 'pampero') return r.eje === 'EO'
  return true
}
