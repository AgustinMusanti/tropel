import { describe, expect, it } from 'vitest'
import { siguiente } from '../src/azar.ts'
import {
  comoJuega, CONFIG, crearPartida, decidir, ESTILOS, estadoAlDia, INFO_ESTILO, nombreCorto, PERSONAJES, sortearPersonaje, VERSION, vistaPara, type Estado, type Estilo, type Evento,
} from '../src/index.ts'
import { jugar } from '../sim/partida.ts'
import { escena, nueva } from './ayuda.ts'

describe('personajes', () => {
  it('son dieciséis, cuatro por estilo, y el nombre corto entra en una placa', () => {
    expect(PERSONAJES).toHaveLength(16)
    for (const e of ESTILOS) expect(PERSONAJES.filter((p) => p.estilo === e), e).toHaveLength(4)
    for (const k of ['nombre', 'corto'] as const) expect(new Set(PERSONAJES.map((p) => p[k])).size).toBe(16)
    for (const p of PERSONAJES) { expect(p.corto.length, p.corto).toBeLessThanOrEqual(12); expect(nombreCorto(p.nombre)).toBe(p.corto) }
    expect(nombreCorto('Valen')).toBe('Valen')
    expect(Object.keys(INFO_ESTILO).sort()).toEqual([...ESTILOS].sort())
  })
  it('la descripción no nombra lo que está apagado', () => {
    const nada = { pactos: false, obras: false, equipos: false }
    for (const e of ESTILOS) expect(comoJuega(e, nada)).not.toMatch(/pacto|castillo|compañero/)
    expect(comoJuega('diplomatico', { ...nada, pactos: true })).toContain('pactos')
    expect(comoJuega('defensivo', { ...nada, obras: true })).toContain('castillos')
  })
  it('salen al azar, sin repetir ni pisar el nombre de una persona', () => {
    const az = { azar: 3 }, rnd = (): number => siguiente(az), vistos = new Set<string>()
    for (let i = 0; i < 300; i++) {
      const mesa = ['atila', ' Ricardo ']
      while (mesa.length < 7) mesa.push(sortearPersonaje(mesa, rnd).nombre)
      expect(new Set(mesa).size).toBe(7)
      for (const n of mesa.slice(2)) { vistos.add(n); expect(['Atila', 'Ricardo Corazón de León']).not.toContain(n) }
    }
    expect(vistos.size).toBe(14)
  })
})

describe('estilos', () => {
  const con = (estilo: Estilo | null, e: Estado): Estado => { e.jugadores[0]!.control = 'picante'; e.jugadores[0]!.estilo = estilo; return e }
  const fijo = (n: number) => (): number => n

  it('el estilo es público; una persona no tiene', () => {
    const { estado } = crearPartida({ semilla: 1, jugadores: [{ nombre: 'Agus', casa: 'brasa', control: 'humano', estilo: 'agresivo' }, { nombre: 'Atila', casa: 'petrel', control: 'picante', estilo: 'agresivo' }, { nombre: 'Bot', casa: 'nudo', control: 'tranquilo' }] })
    expect(estado.jugadores.map((j) => j.estilo)).toEqual([null, 'agresivo', null])
    expect(vistaPara(estado, 0).jugadores.map((j) => j.estilo)).toEqual([null, 'agresivo', null])
  })
  it('lo guardado con la versión 6 sigue igual, con bots sin estilo', () => {
    const e = nueva(4), hoy = estadoAlDia({ ...e, version: 6, jugadores: e.jugadores.map(({ estilo: _, ...j }) => j) } as unknown as Estado)
    expect(hoy).toEqual({ ...e, version: VERSION })
  })
  it('un ataque dudoso lo hace el agresivo y no el defensivo', () => {
    // Con una conquista ya hecha el umbral es el entero: 0,48 el agresivo y 0,68 el defensivo.
    const ataca = (estilo: Estilo): string => {
      const e = con(estilo, escena({ argentina: [0, 5], brasil: [1, 3] }))
      e.opciones = { ...e.opciones, tacticas: false }
      for (const id of Object.keys(e.territorios)) if (e.territorios[id]!.dueno < 0) e.territorios[id]!.tropas = 30
      e.turno.conquistas = 1
      return decidir(vistaPara(e, 0), 0, 'picante', fijo(0.5)).tipo
    }
    expect(CONFIG.bots.estilos.agresivo.umbral).toBeLessThan(0)
    expect([ataca('agresivo'), ataca('defensivo')]).toEqual(['atacar', 'terminar_ataque'])
  })
  it('ante una propuesta pareja acepta el diplomático y no el agresivo', () => {
    const responde = (estilo: Estilo): unknown => {
      const e = con(estilo, escena({ argentina: [0, 5], brasil: [1, 4], egipto: [2, 3], china: [3, 3] }, 4))
      e.fase = 'refuerzos'
      e.pactos = [{ de: 1, a: 0, estado: 'propuesto', ronda: e.ronda }]
      const a = decidir(vistaPara(e, 0), 0, 'picante', fijo(0.5))
      return a.tipo === 'responder_pacto' && a.acepta
    }
    expect([responde('diplomatico'), responde('agresivo')]).toEqual([true, false])
  })
  it('solo el oportunista rompe un pacto porque el otro quedó flojo', () => {
    const hace = (estilo: Estilo): string => {
      const e = con(estilo, escena({ argentina: [0, 12], brasil: [1, 1], chile: [1, 1], bolivia: [1, 1], egipto: [2, 3], china: [3, 3] }, 4))
      e.fase = 'refuerzos'
      e.jugadores[0]!.porUbicar = 3
      e.pactos = [{ de: 1, a: 0, estado: 'firme', ronda: e.ronda }]
      return decidir(vistaPara(e, 0), 0, 'picante', fijo(0.3)).tipo
    }
    for (const x of ESTILOS) expect(hace(x) === 'romper_pacto', x).toBe(x === 'oportunista')
  })
  it('se nota en la mesa: cada uno hace más de lo suyo', { timeout: 20_000 }, () => {
    const hizo = Object.fromEntries(ESTILOS.map((e) => [e, { castillo: 0, propone: 0, rompe: 0, asaltos: 0, turnos: 0 }])) as Record<Estilo, { castillo: number; propone: number; rompe: number; asaltos: number; turnos: number }>
    for (let s = 0; s < 40; s++) {
      // Rotan de lugar para que ninguno juegue siempre primero.
      const mesa = ESTILOS.map((_, i) => ESTILOS[(i + s) % 4]!)
      jugar(s * 53 + 1, ['picante', 'picante', 'picante', 'picante'], {}, (_e: Estado, ev: Evento[]) => {
        for (const x of ev) {
          if (x.tipo === 'obra_construida' && x.obra === 'castillo') hizo[mesa[x.jugador]!].castillo++
          if (x.tipo === 'pacto_propuesto') hizo[mesa[x.jugador]!].propone++
          if (x.tipo === 'pacto_roto') hizo[mesa[x.jugador]!].rompe++
          if (x.tipo === 'turno_iniciado') hizo[mesa[x.jugador]!].turnos++
          if (x.tipo === 'dados_tirados') hizo[mesa[x.atacante]!].asaltos++
        }
      }, 80, () => false, mesa)
    }
    const { agresivo, defensivo, oportunista, diplomatico } = hizo
    expect(defensivo.castillo).toBeGreaterThan(agresivo.castillo * 3)
    expect(diplomatico.propone).toBeGreaterThan(agresivo.propone * 3)
    expect(diplomatico.propone).toBeGreaterThan(defensivo.propone * 1.5)
    for (const otro of [agresivo, defensivo, diplomatico]) expect(oportunista.rompe).toBeGreaterThan(otro.rompe)
    expect(agresivo.asaltos / agresivo.turnos).toBeGreaterThan(defensivo.asaltos / defensivo.turnos)
  })
})
