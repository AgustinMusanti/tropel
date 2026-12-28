import { describe, expect, it } from 'vitest'
import {
  comparar, condicionesDe, convieneRelanzar, dadosDelAtaque, dadosDeLaDefensa, probabilidadConquista, pronosticoAtaque,
  relanzarMenor, type Condiciones, type Terreno,
} from '../src/index.ts'
import { siguiente } from '../src/azar.ts'
import { conComandante, escena } from './ayuda.ts'

const NADA: Condiciones = { ferrea: false, muralla: false, castillo: false, nieve: false, freno: null, moralAlta: false, comandanteDefiende: false }

describe('dados', () => {
  it('el ataque tira tropas menos 1, hasta 3', () => expect([2, 3, 4, 9].map((t) => dadosDelAtaque(t, NADA))).toEqual([1, 2, 3, 3]))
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
  it('frenado, el ataque tira 2 como máximo', () => expect([2, 3, 4, 9].map((t) => dadosDelAtaque(t, { ...NADA, freno: 'barro' }))).toEqual([1, 2, 2, 2]))
  it('nieve y comandante suman 1 al dado más alto del defensor, y se juntan', () => {
    expect(comparar([5, 1], [4, 3], { ...NADA, nieve: true })).toMatchObject({ dadosAtaque: [5, 1], dadosDefensa: [5, 3], bajasAtaque: 2 })
    expect(comparar([6], [5], { ...NADA, nieve: true, comandanteDefiende: true }).dadosDefensa).toEqual([7])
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
    expect(probabilidadConquista(6, 4, { ...NADA, nieve: true })).toBeLessThan(p)
    expect(probabilidadConquista(6, 4, { ...NADA, freno: 'arena' })).toBeLessThan(p)
    expect(probabilidadConquista(6, 4, { ...NADA, moralAlta: true })).toBeGreaterThan(p)
    expect(probabilidadConquista(6, 4, NADA, 1, true)).toBeGreaterThan(p)
    expect(probabilidadConquista(6, 4, { ...NADA, ferrea: true })).toBeLessThan(p)
    expect(probabilidadConquista(6, 4, { ...NADA, muralla: true })).toBeLessThan(p)
    expect(probabilidadConquista(6, 4, { ...NADA, comandanteDefiende: true })).toBeLessThan(p)
    expect(probabilidadConquista(6, 4, NADA, 3)).toBeLessThan(p)
  })
  it.each([
    ['sin nada', NADA, false],
    ['con nieve, muralla y relance', { ...NADA, nieve: true, muralla: true }, true],
    ['frenado y con nieve', { ...NADA, freno: 'mar_bravo', nieve: true }, false],
    ['con comandante, férrea y moral', { ...NADA, comandanteDefiende: true, ferrea: true, moralAlta: true }, false],
  ] as const)('coincide con tirar los dados 40.000 veces (%s)', (_, cond, relance) => {
    const az = { azar: 99 }
    const d6 = (): number => 1 + Math.floor(siguiente(az) * 6)
    let gana = 0
    const N = 40_000
    for (let i = 0; i < N; i++) {
      let a = 7, d = 5, c: Condiciones = cond, rel: boolean = relance
      while (a > 1 && d > 0) {
        let at = Array.from({ length: dadosDelAtaque(a, c) }, d6)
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
  const con = (terreno: Terreno, desde: string, hacia: string): Partial<Condiciones> => {
    const e = escena({ [desde]: [0, 5], [hacia]: [1, 3] })
    e.terreno = terreno
    const { nieve, freno } = condicionesDe(e, desde, hacia)
    return { nieve, freno }
  }
  it('cada terreno afecta solo lo suyo', () => {
    const nada = { nieve: false, freno: null }
    for (const t of ['despejado', 'cosecha'] as const) expect(con(t, 'brasil', 'nigeria'), t).toEqual(nada)
    for (const frio of ['canada', 'groenlandia', 'suecia', 'polonia', 'rusia', 'kamchatka']) expect(con('nieve', 'brasil', frio), frio).toEqual({ nieve: true, freno: null })
    // Defiende el frío, no se ataca mejor desde él.
    expect(con('nieve', 'canada', 'estados_unidos')).toEqual(nada)
    for (const seco of ['argelia', 'egipto', 'arabia_saudita', 'iran', 'australia']) expect(con('arena', 'brasil', seco), seco).toEqual({ nieve: false, freno: 'arena' })
    expect(con('arena', 'egipto', 'grecia')).toEqual(nada)
    expect(con('barro', 'brasil', 'argentina').freno).toBe('barro')
    expect(con('barro', 'brasil', 'nigeria').freno).toBeNull()
    expect(con('mar_bravo', 'brasil', 'nigeria').freno).toBe('mar_bravo')
    expect(con('mar_bravo', 'brasil', 'argentina').freno).toBeNull()
  })
  it('la probabilidad que se muestra ya lo incluye', () => {
    const e = escena({ brasil: [0, 7], nigeria: [1, 4] }), antes = pronosticoAtaque(e, 'brasil', 'nigeria')
    e.terreno = 'mar_bravo'
    expect(pronosticoAtaque(e, 'brasil', 'nigeria')).toBeLessThan(antes)
    e.turno.pasoSecreto = true
    expect(pronosticoAtaque(e, 'brasil', 'nigeria')).toBe(antes)
  })
  it('el comandante defensor cuenta solo en el primer asalto del combate', () => {
    const e = conComandante(escena({ brasil: [0, 5], argentina: [1, 3] }), 1, 'argentina')
    expect(condicionesDe(e, 'brasil', 'argentina').comandanteDefiende).toBe(true)
    e.turno.combate = { desde: 'brasil', hacia: 'argentina', asaltos: 1, bajasAtaque: 0, bajasDefensa: 0 }
    expect(condicionesDe(e, 'brasil', 'argentina').comandanteDefiende).toBe(false)
  })
  it('el pronóstico usa el relance solo si el comandante está ahí y no lo gastó', () => {
    const e = escena({ brasil: [0, 5], argentina: [1, 3] })
    const base = pronosticoAtaque(e, 'brasil', 'argentina', 1, true)
    expect(base).toBe(pronosticoAtaque(e, 'brasil', 'argentina'))
    conComandante(e, 0, 'brasil')
    expect(pronosticoAtaque(e, 'brasil', 'argentina', 1, true)).toBeGreaterThan(base)
    e.turno.relanceUsado = true
    expect(pronosticoAtaque(e, 'brasil', 'argentina', 1, true)).toBe(base)
  })
})
