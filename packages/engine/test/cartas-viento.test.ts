import { describe, expect, it } from 'vitest'
import { CONFIG, crearMazo, IDS, MAPA, mejorCanje, sortearViento, TACTICAS, valorCanje, vientoAbre, type Carta, type Simbolo, type Viento } from '../src/index.ts'

const c = (id: number, simbolo: Simbolo): Carta => ({ id, simbolo, tactica: 'leva', pais: 'brasil', usada: false })

describe('mazo', () => {
  const mazo = crearMazo()
  it('son 37 cartas, una por país y sin repetir', () => {
    expect(mazo).toHaveLength(37)
    expect(mazo.map((x) => x.pais).sort()).toEqual([...IDS].sort())
    expect(new Set(mazo.map((x) => x.id)).size).toBe(IDS.length)
    expect(mazo.every((x) => !x.usada)).toBe(true)
  })
  it('13, 12 y 12 de cada símbolo, parejos en cada continente, y sin comodines', () => {
    const n = (xs: Carta[], s: Simbolo): number => xs.filter((x) => x.simbolo === s).length
    const simbolos: Simbolo[] = ['faro', 'ancla', 'brujula']
    expect(simbolos.map((s) => n(mazo, s))).toEqual([13, 12, 12])
    for (const r of MAPA.regiones) {
      const c = simbolos.map((s) => n(mazo.filter((x) => r.territorios.includes(x.pais)), s))
      expect(Math.max(...c) - Math.min(...c), r.nombre).toBeLessThanOrEqual(1)
    }
  })
  it('las 8 tácticas aparecen 4 o 5 veces, con símbolos variados', () => {
    for (const t of TACTICAS) {
      const suyas = mazo.filter((x) => x.tactica === t)
      expect([4, 5]).toContain(suyas.length)
      expect(new Set(suyas.map((x) => x.simbolo)).size).toBe(3)
    }
  })
})

describe('canje', () => {
  const { iguales, distintas, incremento, tope } = CONFIG.canje
  it('paga según el trío', () => {
    expect(valorCanje([c(1, 'faro'), c(2, 'faro'), c(3, 'faro')], 0)).toBe(iguales)
    expect(valorCanje([c(1, 'faro'), c(2, 'ancla'), c(3, 'brujula')], 0)).toBe(distintas)
    expect(valorCanje([c(1, 'faro'), c(2, 'faro'), c(3, 'ancla')], 0)).toBeNull()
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
  it('con 5 cartas siempre hay un canje posible', () => {
    const s: Simbolo[] = ['faro', 'ancla', 'brujula']
    for (let n = 0; n < 3 ** 5; n++) {
      const mano = Array.from({ length: 5 }, (_, i) => c(i, s[Math.floor(n / 3 ** i) % 3]!))
      expect(mejorCanje(mano, 0), mano.map((x) => x.simbolo).join()).not.toBeNull()
    }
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
