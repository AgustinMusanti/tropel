import { describe, expect, it } from 'vitest'
import {
  comparar, condicionesDe, convieneRelanzar, dadosDelAtaque, dadosDeLaDefensa, probabilidadConquista, pronosticoAtaque,
  relanzarMenor, type Condiciones,
} from '../src/index.ts'
import { siguiente } from '../src/azar.ts'
import { conComandante, escena } from './ayuda.ts'

const NADA: Condiciones = { ferrea: false, muralla: false, popa: false, moralAlta: false, comandanteDefiende: false }

describe('dados', () => {
  it('el ataque tira tropas menos 1, hasta 3', () => expect([2, 3, 4, 9].map(dadosDelAtaque)).toEqual([1, 2, 3, 3]))
  it('la defensa tira hasta 2, 3 con Defensa férrea y 1 más con Muralla', () => {
    expect([1, 2, 5].map((t) => dadosDeLaDefensa(t, NADA))).toEqual([1, 2, 2])
    expect([1, 2, 5].map((t) => dadosDeLaDefensa(t, { ...NADA, ferrea: true }))).toEqual([1, 2, 3])
    expect([1, 2, 5].map((t) => dadosDeLaDefensa(t, { ...NADA, muralla: true }))).toEqual([2, 3, 3])
  })
  it('compara de mayor a menor y el empate es del defensor', () => {
    expect(comparar([2, 6, 5], [5, 5], NADA)).toEqual({ dadosAtaque: [6, 5, 2], dadosDefensa: [5, 5], bajasAtaque: 1, bajasDefensa: 1 })
  })
  it('Moral alta da los empates al atacante', () => {
    expect(comparar([4], [4], { ...NADA, moralAlta: true })).toMatchObject({ bajasAtaque: 0, bajasDefensa: 1 })
  })
  it('Viento de popa y comandante suman 1 al dado más alto', () => {
    expect(comparar([4, 1], [4, 3], { ...NADA, popa: true }).dadosAtaque).toEqual([5, 1])
    expect(comparar([6], [6, 2], { ...NADA, comandanteDefiende: true }).dadosDefensa).toEqual([7, 2])
  })
  it('el relance cambia solo el dado más bajo', () => {
    expect(relanzarMenor([6, 1, 3], 5)).toEqual([6, 5, 3])
    expect(convieneRelanzar([1], [3], NADA)).toBe(true)
    expect(convieneRelanzar([6, 6, 6], [2, 2], NADA)).toBe(false)
  })
})

describe('probabilidad exacta', () => {
  it('coincide con las cuentas conocidas de un solo dado', () => {
    expect(probabilidadConquista(2, 1, NADA)).toBeCloseTo(15 / 36, 12)
    // 3 dados contra 1: 855 de 1296.
    expect(probabilidadConquista(4, 1, NADA, 3)).toBeCloseTo(855 / 1296, 12)
    // 3 contra 2, un solo asalto: el atacante gana los dos en 2890 de 7776.
    expect(probabilidadConquista(4, 2, NADA, 3)).toBeCloseTo(2890 / 7776, 12)
  })
  it('vale 0 sin tropas para atacar y 1 sin defensa', () => {
    expect(probabilidadConquista(1, 3, NADA)).toBe(0)
    expect(probabilidadConquista(5, 3, NADA, 5)).toBe(0)
    expect(probabilidadConquista(5, 0, NADA)).toBe(1)
  })
  it('cada ventaja mueve la cuenta para su lado', () => {
    const p = probabilidadConquista(6, 4, NADA)
    expect(probabilidadConquista(6, 4, { ...NADA, popa: true })).toBeGreaterThan(p)
    expect(probabilidadConquista(6, 4, { ...NADA, moralAlta: true })).toBeGreaterThan(p)
    expect(probabilidadConquista(6, 4, NADA, 1, true)).toBeGreaterThan(p)
    expect(probabilidadConquista(6, 4, { ...NADA, ferrea: true })).toBeLessThan(p)
    expect(probabilidadConquista(6, 4, { ...NADA, muralla: true })).toBeLessThan(p)
    expect(probabilidadConquista(6, 4, { ...NADA, comandanteDefiende: true })).toBeLessThan(p)
    expect(probabilidadConquista(6, 4, NADA, 3)).toBeLessThan(p)
  })
  it.each([
    ['sin nada', NADA, false],
    ['con popa, muralla y relance', { ...NADA, popa: true, muralla: true }, true],
    ['con comandante, férrea y moral', { ...NADA, comandanteDefiende: true, ferrea: true, moralAlta: true }, false],
  ] as const)('coincide con tirar los dados 40.000 veces (%s)', (_, cond, relance) => {
    const az = { azar: 99 }
    const d6 = (): number => 1 + Math.floor(siguiente(az) * 6)
    let gana = 0
    const N = 40_000
    for (let i = 0; i < N; i++) {
      let a = 7, d = 5, c: Condiciones = cond, rel: boolean = relance
      while (a > 1 && d > 0) {
        let at = Array.from({ length: dadosDelAtaque(a) }, d6)
        const df = Array.from({ length: dadosDeLaDefensa(d, c) }, d6)
        if (rel && convieneRelanzar(at, df, c)) { at = relanzarMenor(at, d6()); rel = false }
        const r = comparar(at, df, c)
        a -= r.bajasAtaque
        d -= r.bajasDefensa
        c = { ...c, comandanteDefiende: false }
      }
      if (d <= 0) gana++
    }
    // Más de 4 desvíos estándar sería un error de la fórmula, no mala suerte.
    expect(Math.abs(gana / N - probabilidadConquista(7, 5, cond, 1, relance))).toBeLessThan(0.0101)
  })
})

describe('condiciones en la mesa', () => {
  it('Viento de popa solo cuenta por mar', () => {
    const e = escena({ sauceda: [0, 5], escoria: [1, 3], velo_alto: [1, 2] })
    e.viento = 'popa'
    expect(condicionesDe(e, 'sauceda', 'escoria').popa).toBe(true)
    expect(condicionesDe(e, 'sauceda', 'velo_alto').popa).toBe(false)
  })
  it('el comandante defensor cuenta solo en el primer asalto del combate', () => {
    const e = conComandante(escena({ sauceda: [0, 5], velo_alto: [1, 3] }), 1, 'velo_alto')
    expect(condicionesDe(e, 'sauceda', 'velo_alto').comandanteDefiende).toBe(true)
    e.turno.combate = { desde: 'sauceda', hacia: 'velo_alto', asaltos: 1, bajasAtaque: 0, bajasDefensa: 0 }
    expect(condicionesDe(e, 'sauceda', 'velo_alto').comandanteDefiende).toBe(false)
  })
  it('el pronóstico usa el relance solo si el comandante está ahí y no lo gastó', () => {
    const e = escena({ sauceda: [0, 5], velo_alto: [1, 3] })
    const base = pronosticoAtaque(e, 'sauceda', 'velo_alto', 1, true)
    expect(base).toBe(pronosticoAtaque(e, 'sauceda', 'velo_alto'))
    conComandante(e, 0, 'sauceda')
    expect(pronosticoAtaque(e, 'sauceda', 'velo_alto', 1, true)).toBeGreaterThan(base)
    e.turno.relanceUsado = true
    expect(pronosticoAtaque(e, 'sauceda', 'velo_alto', 1, true)).toBe(base)
  })
})
