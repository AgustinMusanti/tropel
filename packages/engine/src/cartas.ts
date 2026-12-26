import { CONFIG } from './config.ts'
import { MAPA } from './mapa.ts'
import type { Carta, Simbolo, Tactica } from './tipos.ts'

export const TACTICAS: readonly Tactica[] = [
  'niebla', 'paso_secreto', 'leva', 'doble_marcha', 'sabotaje', 'espia', 'moral_alta', 'muralla',
]
export const INFO_TACTICA: Record<Tactica, { nombre: string; texto: string }> = {
  niebla: { nombre: 'Niebla', texto: 'Un territorio tuyo no puede ser atacado hasta tu próximo turno.' },
  paso_secreto: { nombre: 'Paso secreto', texto: 'Una ruta marítima cerrada queda abierta para vos este turno.' },
  leva: { nombre: 'Leva', texto: `Sumás ${CONFIG.tropasLeva} tropas en un territorio tuyo.` },
  doble_marcha: { nombre: 'Doble marcha', texto: 'Podés reagrupar una vez más este turno.' },
  sabotaje: { nombre: 'Sabotaje', texto: `Un territorio enemigo vecino pierde ${CONFIG.bajasSabotaje} tropas. Siempre le queda 1.` },
  espia: { nombre: 'Espía', texto: 'Ves la mano de un rival.' },
  moral_alta: { nombre: 'Moral alta', texto: 'En tu próximo combate de este turno ganás los empates.' },
  muralla: { nombre: 'Muralla', texto: 'Un territorio tuyo suma 1 dado de defensa hasta tu próximo turno.' },
}

/** Una carta por país. Los símbolos rotan de continente en continente: quedan 12 de cada uno y parejos en todos. */
export function crearMazo(): Carta[] {
  const simbolos: Simbolo[] = ['faro', 'ancla', 'brujula']
  return MAPA.regiones.flatMap((r) => r.territorios).map((pais, id) => ({
    id, pais, simbolo: simbolos[id % 3]!, tactica: TACTICAS[id % 8]!, usada: false,
  }))
}

/** Tropas que da un trío, o null si las cartas no combinan. */
export function valorCanje(cartas: readonly Carta[], canjesHechos: number): number | null {
  if (cartas.length !== 3 || new Set(cartas.map((c) => c.id)).size !== 3) return null
  const tipos = new Set(cartas.map((c) => c.simbolo)).size
  const { iguales, distintas, incremento, tope } = CONFIG.canje
  const base = tipos === 3 ? distintas : tipos === 1 ? iguales : null
  return base === null ? null : Math.min(tope, base + incremento * canjesHechos)
}

export function mejorCanje(mano: readonly Carta[], canjesHechos: number): Carta[] | null {
  let mejor: Carta[] | null = null, valor = 0
  for (let i = 0; i < mano.length; i++)
    for (let j = i + 1; j < mano.length; j++)
      for (let k = j + 1; k < mano.length; k++) {
        const trio = [mano[i]!, mano[j]!, mano[k]!]
        const v = valorCanje(trio, canjesHechos) ?? 0
        if (v > valor) { valor = v; mejor = trio }
      }
  return mejor
}
