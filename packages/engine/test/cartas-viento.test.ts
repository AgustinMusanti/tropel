import { describe, expect, it } from 'vitest'
import { CONFIG, crearMazo, MAPA, mejorCanje, sortearViento, TACTICAS, valorCanje, vientoAbre, type Carta, type Simbolo, type Viento } from '../src/index.ts'

const c = (id: number, simbolo: Simbolo): Carta => ({ id, simbolo, tactica: 'leva' })

describe('mazo', () => {
  const mazo = crearMazo()
  it('son 40 cartas: 5 copias de cada táctica', () => {
    expect(mazo).toHaveLength(40)
    for (const t of TACTICAS) expect(mazo.filter((x) => x.tactica === t)).toHaveLength(5)
  })
  it('13 de cada símbolo y 1 comodín, repartidos entre las tácticas', () => {
    const n = (s: Simbolo): number => mazo.filter((x) => x.simbolo === s).length
    expect([n('faro'), n('ancla'), n('brujula'), n('comodin')]).toEqual([13, 13, 13, 1])
    for (const t of TACTICAS) expect(new Set(mazo.filter((x) => x.tactica === t).map((x) => x.simbolo)).size).toBeGreaterThanOrEqual(3)
  })
})

describe('canje', () => {
  const { iguales, distintas, incremento, tope } = CONFIG.canje
  it('paga según el trío', () => {
    expect(valorCanje([c(1, 'faro'), c(2, 'faro'), c(3, 'faro')], 0)).toBe(iguales)
    expect(valorCanje([c(1, 'faro'), c(2, 'ancla'), c(3, 'brujula')], 0)).toBe(distintas)
    expect(valorCanje([c(1, 'faro'), c(2, 'faro'), c(3, 'ancla')], 0)).toBeNull()
  })
  it('el comodín completa lo que haga falta', () => {
    expect(valorCanje([c(1, 'faro'), c(2, 'faro'), c(3, 'comodin')], 0)).toBe(iguales)
    expect(valorCanje([c(1, 'faro'), c(2, 'ancla'), c(3, 'comodin')], 0)).toBe(distintas)
  })
  it('sube con cada canje y tiene tope', () => {
    const trio = [c(1, 'faro'), c(2, 'ancla'), c(3, 'brujula')]
    expect(valorCanje(trio, 2)).toBe(distintas + 2 * incremento)
    expect(valorCanje(trio, 50)).toBe(tope)
  })
  it('rechaza cartas repetidas o de más', () => {
    expect(valorCanje([c(1, 'faro'), c(1, 'faro'), c(1, 'faro')], 0)).toBeNull()
    expect(valorCanje([c(1, 'faro'), c(2, 'faro')], 0)).toBeNull()
  })
  it('encuentra el mejor trío de la mano', () => {
    const mano = [c(1, 'faro'), c(2, 'faro'), c(3, 'faro'), c(4, 'ancla'), c(5, 'brujula')]
    expect(new Set(mejorCanje(mano, 0)!.map((x) => x.simbolo)).size).toBe(3)
    expect(mejorCanje(mano.slice(1, 4), 0)).toBeNull()
  })
})

describe('viento', () => {
  it('abre las rutas que dice cada uno', () => {
    const abre = (v: Viento): string[] => [...new Set(MAPA.rutas.filter((r) => vientoAbre(v, r)).map((r) => r.eje))].sort()
    expect(abre('calma')).toEqual(['EO', 'NS'])
    expect(abre('popa')).toEqual(['EO', 'NS'])
    expect(abre('sudestada')).toEqual(['NS'])
    expect(abre('pampero')).toEqual(['EO'])
    expect(abre('vendaval')).toEqual([])
  })
  it('respeta los pesos y nunca sale Vendaval dos veces seguidas', () => {
    const az = { azar: 3 }
    const cuenta: Record<Viento, number> = { calma: 0, sudestada: 0, pampero: 0, popa: 0, vendaval: 0 }
    for (let i = 0; i < 12_000; i++) cuenta[sortearViento(az, null)]++
    for (const [v, p] of Object.entries(CONFIG.vientos)) expect(cuenta[v as Viento] / 12_000).toBeCloseTo(p / 12, 1)
    for (let i = 0; i < 2000; i++) expect(sortearViento(az, 'vendaval')).not.toBe('vendaval')
  })
})
