import { CONFIG } from './config.ts'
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

/** 8 tácticas × 5 copias; los símbolos van rotando para que ninguna táctica quede atada a uno solo. */
export function crearMazo(): Carta[] {
  const simbolos: Simbolo[] = ['faro', 'ancla', 'brujula']
  return Array.from({ length: 40 }, (_, id) => ({
    id,
    tactica: TACTICAS[id % 8]!,
    simbolo: id === 39 ? 'comodin' : simbolos[id % 3]!,
  }))
}

/** Tropas que da un trío, o null si las cartas no combinan. El comodín vale por cualquier símbolo. */
export function valorCanje(cartas: readonly Carta[], canjesHechos: number): number | null {
  if (cartas.length !== 3 || new Set(cartas.map((c) => c.id)).size !== 3) return null
  const comunes = cartas.filter((c) => c.simbolo !== 'comodin').map((c) => c.simbolo)
  const tipos = new Set(comunes).size
  const { iguales, distintas, incremento, tope } = CONFIG.canje
  const base = tipos === comunes.length ? distintas : tipos === 1 ? iguales : null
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
