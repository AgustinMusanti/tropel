/** Azar determinístico (mulberry32). El estado es un entero que vive dentro de la partida. */
export interface ConAzar { azar: number }

export function siguiente(e: ConAzar): number {
  e.azar = (e.azar + 0x6d2b79f5) | 0
  let t = Math.imul(e.azar ^ (e.azar >>> 15), 1 | e.azar)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const entero = (e: ConAzar, n: number): number => Math.floor(siguiente(e) * n)
export const dado = (e: ConAzar): number => 1 + entero(e, 6)

export function mezclar<T>(e: ConAzar, lista: readonly T[]): T[] {
  const r = [...lista]
  for (let i = r.length - 1; i > 0; i--) {
    const j = entero(e, i + 1)
    ;[r[i], r[j]] = [r[j]!, r[i]!]
  }
  return r
}
