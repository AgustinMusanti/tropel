import { CONFIG } from './config.ts'
import { conexion } from './tablero.ts'
import type { Tablero } from './tipos.ts'

export interface Condiciones {
  ferrea: boolean
  muralla: boolean
  popa: boolean
  moralAlta: boolean
  /** El comandante defensor suma en el primer asalto. */
  comandanteDefiende: boolean
}
const desc = (a: number, b: number): number => b - a

export const dadosDelAtaque = (tropas: number): number => Math.min(CONFIG.dadosAtaque, tropas - 1)
export const dadosDeLaDefensa = (tropas: number, c: Condiciones): number =>
  Math.min(tropas, c.ferrea ? CONFIG.dadosDefensaFerrea : CONFIG.dadosDefensa) + (c.muralla ? CONFIG.dadosMuralla : 0)

export interface Comparacion { dadosAtaque: number[]; dadosDefensa: number[]; bajasAtaque: number; bajasDefensa: number }
/** Ordena, suma bonos y compara de a pares. El empate es del defensor, salvo Moral alta. */
export function comparar(ataque: readonly number[], defensa: readonly number[], c: Condiciones): Comparacion {
  const a = [...ataque].sort(desc), d = [...defensa].sort(desc)
  if (c.popa) a[0]! += CONFIG.bonoPopa
  if (c.comandanteDefiende) d[0]! += CONFIG.bonoComandante
  let bajasAtaque = 0, bajasDefensa = 0
  for (let i = 0; i < Math.min(a.length, d.length); i++)
    if (a[i]! > d[i]! || (c.moralAlta && a[i] === d[i])) bajasDefensa++
    else bajasAtaque++
  return { dadosAtaque: a, dadosDefensa: d, bajasAtaque, bajasDefensa }
}

export function relanzarMenor(ataque: readonly number[], nuevo: number): number[] {
  const a = [...ataque].sort(desc)
  a[a.length - 1] = nuevo
  return a.sort(desc)
}
/** Regla del relance automático: solo si mejora la diferencia de bajas esperada. */
export function convieneRelanzar(ataque: readonly number[], defensa: readonly number[], c: Condiciones): boolean {
  const neto = (r: Comparacion): number => r.bajasDefensa - r.bajasAtaque
  let suma = 0
  for (let x = 1; x <= 6; x++) suma += neto(comparar(relanzarMenor(ataque, x), defensa, c))
  return suma > 6 * neto(comparar(ataque, defensa, c))
}

/** Condiciones del próximo asalto entre dos territorios, según lo que hay en la mesa. */
export function condicionesDe(t: Tablero, desde: string, hacia: string): Condiciones {
  const d = t.territorios[hacia]!
  const c = conexion(t, t.territorios[desde]!.dueno, desde, hacia)
  const enCurso = t.turno.combate?.desde === desde && t.turno.combate.hacia === hacia
  return {
    ferrea: t.opciones.defensaFerrea,
    muralla: d.muralla,
    popa: t.viento === 'popa' && c?.via === 'mar',
    moralAlta: t.turno.moralAlta === 'lista' || (t.turno.moralAlta === 'en_uso' && enCurso),
    comandanteDefiende: d.dueno >= 0 && !enCurso && t.jugadores[d.dueno]!.comandante.territorio === hacia,
  }
}

// ---------- Probabilidad exacta ----------

interface Salida { bajasAtaque: number; bajasDefensa: number; relanzo: boolean; p: number }
const claveCond = (c: Condiciones): number =>
  +c.ferrea | (+c.muralla << 1) | (+c.popa << 2) | (+c.moralAlta << 3) | (+c.comandanteDefiende << 4)

/** Tiradas de n dados ordenadas, con cuántas combinaciones llevan a cada una. */
const tiradas = [0, 1, 2, 3, 4].map((n) => {
  const m = new Map<string, { dados: number[]; veces: number }>()
  for (let k = 0; k < 6 ** n; k++) {
    const dados = Array.from({ length: n }, (_, i) => 1 + (Math.floor(k / 6 ** i) % 6)).sort(desc)
    const e = m.get(dados.join())
    if (e) e.veces++
    else m.set(dados.join(), { dados, veces: 1 })
  }
  return [...m.values()]
})
const cacheSalidas = new Map<number, Salida[]>()
function salidas(nA: number, nD: number, c: Condiciones, relance: boolean): Salida[] {
  const k = claveCond(c) | (nA << 5) | (nD << 7) | (+relance << 10)
  const previa = cacheSalidas.get(k)
  if (previa) return previa
  const m = new Map<string, Salida>()
  const sumar = (r: Comparacion, relanzo: boolean, p: number): void => {
    const q = `${r.bajasAtaque},${r.bajasDefensa},${relanzo}`
    const s = m.get(q)
    if (s) s.p += p
    else m.set(q, { bajasAtaque: r.bajasAtaque, bajasDefensa: r.bajasDefensa, relanzo, p })
  }
  for (const a of tiradas[nA]!)
    for (const d of tiradas[nD]!) {
      const p = (a.veces * d.veces) / 6 ** (nA + nD)
      if (relance && convieneRelanzar(a.dados, d.dados, c))
        for (let x = 1; x <= 6; x++) sumar(comparar(relanzarMenor(a.dados, x), d.dados, c), true, p / 6)
      else sumar(comparar(a.dados, d.dados, c), false, p)
    }
  const r = [...m.values()]
  cacheSalidas.set(k, r)
  return r
}

const cacheProb = new Map<string, Map<number, number>>()
/**
 * Probabilidad exacta de conquistar atacando a fondo, frenando cuando en el origen quedan `hastaQuedar` tropas.
 * Usa la misma regla de relance que el motor, así que lo que se muestra es lo que se juega.
 */
export function probabilidadConquista(
  tropasOrigen: number, tropasDefensa: number, cond: Condiciones, hastaQuedar = 1, relance = false,
): number {
  const k = `${claveCond({ ...cond, comandanteDefiende: false })}|${hastaQuedar}`
  let memo = cacheProb.get(k)
  if (!memo) cacheProb.set(k, (memo = new Map()))
  const m = memo
  const resto: Condiciones = { ...cond, comandanteDefiende: false }
  const f = (a: number, d: number, primero: boolean, rel: boolean): number => {
    if (d <= 0) return 1
    if (a <= Math.max(1, hastaQuedar)) return 0
    const q = (a * 512 + d) * 4 + (primero ? 2 : 0) + (rel ? 1 : 0)
    const v = m.get(q)
    if (v !== undefined) return v
    const c = primero ? cond : resto
    let p = 0
    for (const s of salidas(dadosDelAtaque(a), dadosDeLaDefensa(d, c), c, rel))
      p += s.p * f(a - s.bajasAtaque, d - s.bajasDefensa, false, rel && !s.relanzo)
    m.set(q, p)
    return p
  }
  return f(tropasOrigen, tropasDefensa, cond.comandanteDefiende, relance)
}

/** La cuenta que se le muestra al jugador antes de confirmar un ataque a fondo. */
export function pronosticoAtaque(t: Tablero, desde: string, hacia: string, hastaQuedar = 1, usarComandante = false): number {
  const o = t.territorios[desde]!
  const relance = usarComandante && !t.turno.relanceUsado && t.jugadores[o.dueno]!.comandante.territorio === desde
  return probabilidadConquista(o.tropas, t.territorios[hacia]!.tropas, condicionesDe(t, desde, hacia), hastaQuedar, relance)
}
