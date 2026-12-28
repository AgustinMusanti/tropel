import { describe, expect, it } from 'vitest'
import { aplicar, CONFIG, estadoAlDia, eventosAlDia, existe, INFO_TERRENO, opcionesAlDia, seActualiza, sortearTerreno, TERRENOS, VERSION, type Estado, type Evento, type Opciones, type Terreno } from '../src/index.ts'
import { nueva } from './ayuda.ts'

describe('sorteo del terreno', () => {
  it('nunca repite, Despejado es una de cada 4 y el resto sale parejo', () => {
    const az = { azar: 3 }, N = 40_000
    const cuenta = Object.fromEntries(TERRENOS.map((t) => [t, 0])) as Record<Terreno, number>
    let antes: Terreno | null = null
    for (let i = 0; i < N; i++) {
      const t = sortearTerreno(az, antes)
      if (t === antes) throw new Error(`Repitió ${t}`)
      cuenta[(antes = t)]++
    }
    expect(cuenta.despejado / N).toBeCloseTo(1 / CONFIG.terreno.despejadoCada, 1)
    expect(Math.abs(cuenta.despejado / N - 0.25)).toBeLessThan(0.01)
    for (const t of TERRENOS.filter((x) => x !== 'despejado')) expect(Math.abs(cuenta[t] / N - 0.15), t).toBeLessThan(0.01)
  })
  it('en la primera ronda también es una de cada 4', () => {
    let n = 0
    for (let azar = 0; azar < 8000; azar++) if (sortearTerreno({ azar: azar * 7919 }, null) === 'despejado') n++
    expect(Math.abs(n / 8000 - 0.25)).toBeLessThan(0.02)
  })
  it('los países que nombra existen y cada uno tiene su explicación', () => {
    for (const id of [...CONFIG.terreno.frios, ...CONFIG.terreno.desiertos]) expect(existe(id), id).toBe(true)
    expect(INFO_TERRENO.nieve.texto).toBe('Nieve: +1 a la defensa en 6 países fríos.')
  })
})

describe('partidas guardadas con viento', () => {
  /** Como quedaba en el disco antes de este cambio. */
  const vieja = (viento: boolean): Estado => {
    const { terreno: _, ...e } = nueva(3, 8, { terreno: viento })
    const { terreno: __, obras: ___, equipos: _q, pactos: _p, ...o } = e.opciones
    return { ...e, version: 3, viento: 'pampero', pronostico: 'vendaval', opciones: { ...o, viento }, turno: { ...e.turno, pasoSecreto: 'espana-argelia' } } as unknown as Estado
  }
  it('se siguen jugando, con el terreno en lugar del viento', () => {
    const e = estadoAlDia(vieja(true))
    expect(e).toMatchObject({ version: VERSION, terreno: 'despejado', opciones: { terreno: true }, turno: { pasoSecreto: false } })
    expect(TERRENOS).toContain(e.pronostico)
    expect('viento' in e || 'viento' in e.opciones).toBe(false)
    expect(() => aplicar(e, { tipo: 'repartir_por_mi', jugador: e.orden[0]! })).not.toThrow()
  })
  it('la que se jugaba sin viento sigue sin nada', () => {
    expect(estadoAlDia(vieja(false))).toMatchObject({ terreno: 'despejado', pronostico: 'despejado', opciones: { terreno: false } })
  })
  it('lo de hoy no se toca, y de lo más viejo se avisa', () => {
    const e = nueva()
    expect(estadoAlDia(e)).toBe(e)
    expect(opcionesAlDia(e.opciones)).toBe(e.opciones)
    expect(opcionesAlDia({ viento: true } as unknown as Opciones)).toEqual({ terreno: true, obras: false, equipos: false, pactos: false })
    expect([1, 2, 3, 4, 5, 6, VERSION, 99, null].map(seActualiza)).toEqual([false, false, true, true, true, true, true, false, false])
  })
  it('el registro conserva la cantidad de eventos', () => {
    const viejos = [{ tipo: 'viento_cambio', ronda: 2, viento: 'popa', pronostico: 'calma' }, { tipo: 'turno_iniciado', jugador: 0 }, { tipo: 'dados_tirados', popa: true }, { tipo: 'ubicacion_confirmada', jugador: 1 }] as unknown as Evento[]
    expect(eventosAlDia(viejos)).toMatchObject([{ tipo: 'terreno_cambio', ronda: 2, terreno: 'despejado' }, { cosecha: 0 }, { nieve: false, freno: null }, { tipo: 'ubicacion_confirmada' }])
  })
})
