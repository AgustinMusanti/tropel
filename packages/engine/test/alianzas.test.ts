import { describe, expect, it } from 'vitest'
import {
  aplicar, avanceObjetivo, CONFIG, crearPartida, decidir, destinosDe, dominioDe, equipoDe, estadoAlDia, eventosPara, hayPactos, IDS, metaDominio, motivoNoProponer,
  motivoNoRomper, NEUTRAL, objetivosDeAtaque, pactoDe, pactoEntre, propuestaDe, quienesGanaron, rondasDePacto, sonCompaneros, VERSION, vistaPara, type Accion, type Estado, type Evento, type Pacto,
} from '../src/index.ts'
import { jugar } from '../sim/partida.ts'
import { cartaDe, cartaDePais, CASAS, correr, darCartas, de, escena, motivo, pasarTurno, type Puesta } from './ayuda.ts'

/** 0 y 2 contra 1 y 3. */
const deADos = (puesta: Puesta, opciones = {}): Estado => {
  const e = escena(puesta, 4, { equipos: false, ...opciones })
  e.opciones.equipos = true
  e.jugadores.forEach((j, i) => { j.equipo = i % 2; j.objetivo = '' })
  return e
}
const cuatro: Puesta = { brasil: [0, 5], argentina: [2, 2], colombia: [1, 3], peru: [3, 3] }
const crear = (semilla: number, equipos: (number | null | undefined)[], opciones = {}): Estado =>
  crearPartida({ semilla, opciones: { equipos: true, ...opciones }, jugadores: equipos.map((equipo, i) => ({ nombre: `J${i}`, casa: CASAS[i]!, control: 'humano', equipo })) }).estado

describe('2 contra 2: armar la partida', () => {
  it('pide cuatro jugadores, dos por equipo', () => {
    for (const mal of [[0, 1], [0, 0, 1], [0, 0, 0, 1], [0, 0, 1, undefined], [null, null, null, null], [0, 0, 1, 1, 1]]) expect(() => crear(1, mal)).toThrow('dos por equipo')
  })
  it('los turnos van uno de cada equipo, empiece quien empiece, y no hay objetivos', () => {
    const primeros = new Set<number>()
    for (let s = 1; s < 40; s++) {
      const e = crear(s, [0, 0, 1, 1]), q = e.orden.map((j) => e.jugadores[j]!.equipo)
      expect([[0, 1, 0, 1], [1, 0, 1, 0]]).toContainEqual(q)
      expect(new Set(e.orden).size).toBe(4)
      expect(e.jugadores.every((j) => j.objetivo === '')).toBe(true)
      primeros.add(e.orden[0]!)
    }
    expect(primeros.size).toBe(4)
  })
  it('sin equipos, cada uno va por su cuenta', () => {
    const e = escena({ brasil: [0, 5], argentina: [1, 2] })
    expect(e.jugadores.every((j) => j.equipo === null)).toBe(true)
    expect(sonCompaneros(e, 0, 1)).toBe(false)
    expect(equipoDe(e, 0)).toEqual([0])
    expect(motivo(e, { tipo: 'dar_carta', jugador: 0, carta: 1 })).toContain('no hay equipos')
  })
})

describe('2 contra 2: el compañero', () => {
  it('no se lo puede atacar, sabotear, espiar ni apuntarle', () => {
    const e = darCartas(deADos(cuatro), 0, cartaDe('sabotaje'), cartaDe('espia'))
    e.territorios.brasil!.catapulta = true
    expect(motivo(e, { tipo: 'atacar', jugador: 0, desde: 'brasil', hacia: 'argentina', modo: 'asalto' })).toBe('Argentina es de Lola, que juega con vos.')
    expect(motivo(e, { tipo: 'disparar', jugador: 0, desde: 'brasil', hacia: 'argentina', blanco: 'tropas' })).toContain('juega con vos')
    expect(motivo(e, { tipo: 'jugar_tactica', jugador: 0, carta: cartaDe('sabotaje').id, territorio: 'argentina' })).toContain('juega con vos')
    expect(motivo(e, { tipo: 'jugar_tactica', jugador: 0, carta: cartaDe('espia').id, rival: 2 })).toContain('rival')
    expect(motivo(e, { tipo: 'jugar_tactica', jugador: 0, carta: cartaDe('espia').id, rival: 1 })).toBeNull()
    expect(objetivosDeAtaque(e, 0, 'brasil')).toContain('colombia')
    expect(objetivosDeAtaque(e, 0, 'brasil')).not.toContain('argentina')
  })
  it('al reagrupar recibe tropas en un país vecino, y pasan a ser suyas', () => {
    const e = deADos(cuatro)
    e.fase = 'reagrupar'
    const pase: Accion = { tipo: 'reagrupar', jugador: 0, desde: 'brasil', hacia: 'argentina', tropas: 3, comandante: true }
    const r = correr(e, pase)
    expect(r.e.territorios.argentina).toMatchObject({ dueno: 2, tropas: 5 })
    expect(r.e.territorios.brasil!.tropas).toBe(2)
    expect(de(r.ev, 'tropas_movidas')[0]).toMatchObject({ para: 2, tropas: 3, comandante: false })
    expect(motivo(r.e, { ...pase, tropas: 1 })).toBe('Ya reagrupaste este turno.')
    const vuelta = correr(r.e, { tipo: 'deshacer', jugador: 0 }).e
    expect(vuelta.territorios.argentina!.tropas).toBe(2)
    expect(vuelta.turno.reagrupesRestantes).toBe(1)
    expect(destinosDe(e, 0, 'brasil')).toEqual(['argentina'])
  })
  it('el comandante no se va con las tropas', () => {
    const e = deADos(cuatro)
    e.fase = 'reagrupar'
    e.jugadores[0]!.comandante = { territorio: 'brasil', vuelveEn: 0, reubicable: false }
    expect(correr(e, { tipo: 'reagrupar', jugador: 0, desde: 'brasil', hacia: 'argentina', tropas: 4, comandante: true }).e.jugadores[0]!.comandante.territorio).toBe('brasil')
  })
  it('no se le pasan tropas de lejos, ni a un rival', () => {
    const e = deADos({ ...cuatro, japon: [2, 1] })
    e.fase = 'reagrupar'
    expect(motivo(e, { tipo: 'reagrupar', jugador: 0, desde: 'brasil', hacia: 'japon', tropas: 1, comandante: false })).toContain('tiene que limitar')
    expect(motivo(e, { tipo: 'reagrupar', jugador: 0, desde: 'brasil', hacia: 'colombia', tropas: 1, comandante: false })).toContain('no es tuyo')
  })
  it('recibe una carta por turno, si tiene lugar', () => {
    const mano = ['brasil', 'chile', 'japon', 'india', 'china', 'cuba'].map(cartaDePais)
    const e = darCartas(deADos(cuatro), 0, mano[0]!, mano[1]!)
    const dar: Accion = { tipo: 'dar_carta', jugador: 0, carta: mano[0]!.id }
    const r = correr(e, dar)
    expect(r.e.jugadores[0]!.mano).toEqual([mano[1]])
    expect(r.e.jugadores[2]!.mano).toEqual([mano[0]])
    expect(de(r.ev, 'carta_dada')[0]).toMatchObject({ jugador: 0, para: 2 })
    expect(motivo(r.e, { ...dar, carta: mano[1]!.id })).toBe('Ya le diste una carta este turno.')
    expect(motivo(e, { ...dar, carta: 9999 })).toBe('No tenés esa carta.')
    expect(motivo(darCartas(structuredClone(e), 2, ...mano.slice(1)), dar)).toContain('ya tiene 5 cartas')
    const sin = structuredClone(e)
    sin.jugadores[2]!.vivo = false
    expect(motivo(sin, dar)).toContain('quedó afuera')
  })
})

describe('2 contra 2: ganar', () => {
  const con = (mios: number, suyos: number): Estado => {
    const e = deADos(Object.fromEntries(IDS.map((id, i) => [id, [i < mios ? 0 : i < mios + suyos ? 2 : i % 2 ? 1 : 3, 1]])))
    return e
  }
  it('por Dominio entre los dos, al terminar el turno de cualquiera', () => {
    const { dominio } = CONFIG.equipos, casi = con(dominio - 4, 3), justo = con(4, dominio - 4)
    expect(metaDominio(casi)).toBe(dominio)
    expect(dominioDe(casi, 0)).toBe(dominio - 1)
    expect(dominioDe(casi, 2, IDS.at(-1))).toBe(dominio)
    expect(correr(casi, { tipo: 'terminar_turno', jugador: 0 }).e.resultado).toBeNull()
    const r = correr(justo, { tipo: 'terminar_turno', jugador: 0 })
    expect(r.e.resultado).toEqual({ ganador: 0, motivo: 'dominio' })
    expect(quienesGanaron(r.e)).toEqual([0, 2])
    expect(de(r.ev, 'partida_terminada')[0]!.objetivo).toBeNull()
  })
  it('si cae uno, el otro sigue; si caen los dos, se termina en el acto', () => {
    const e = deADos({ brasil: [0, 60], argentina: [2, 2], colombia: [1, 1], peru: [3, 1] })
    const uno = correr(e, { tipo: 'atacar', jugador: 0, desde: 'brasil', hacia: 'colombia', modo: 'a_fondo' }, { tipo: 'ocupar', jugador: 0, tropas: 1, comandante: false }).e
    expect(uno.jugadores[1]!.vivo).toBe(false)
    expect(uno.fase).toBe('ataque')
    expect(pasarTurno(uno).orden[pasarTurno(uno).puesto]).toBe(2)
    const dos = correr(uno, { tipo: 'atacar', jugador: 0, desde: 'brasil', hacia: 'peru', modo: 'a_fondo' }).e
    expect(dos.resultado).toEqual({ ganador: 0, motivo: 'ultimo_en_pie' })
    expect(quienesGanaron(dos)).toEqual([0, 2])
  })
  it('en la partida corta se suman los puntos de los dos', () => {
    // El 1 tiene más que cualquiera, pero el equipo 0 suma más.
    const e = deADos(Object.fromEntries(IDS.slice(0, 27).map((id, i) => [id, [i < 8 ? 0 : i < 16 ? 2 : i < 26 ? 1 : 3, 1]])), { partidaCorta: true })
    Object.assign(e, { ronda: CONFIG.rondasPartidaCorta, puesto: 3 })
    const r = correr(e, { tipo: 'terminar_turno', jugador: 3 }).e
    expect(r.resultado!.motivo).toBe('puntos')
    expect(quienesGanaron(r)).toEqual([0, 2])
  })
})

describe('2 contra 2: qué ve cada uno', () => {
  it('los compañeros se ven las cartas; los rivales y quien mira de afuera, nunca', () => {
    for (const s of [3, 11]) jugar(s, Array<'picante'>(4).fill('picante'), { equipos: true, tacticas: true }, (e, evs) => {
      if (e.fase === 'fin') return
      for (const yo of [null, 0, 1, 2, 3]) {
        const v = vistaPara(e, yo)
        for (const j of v.jugadores) {
          const ve = yo !== null && (j.id === yo || j.equipo === yo % 2)
          expect(j.mano).toEqual(ve ? e.jugadores[j.id]!.mano : null)
          expect(j.objetivo).toBeNull()
          expect(vistaPara(e, yo, false).jugadores[j.id]!.mano === null).toBe(j.id !== yo)
        }
        for (const x of eventosPara(evs, yo, yo === null ? [] : equipoDe(e, yo))) {
          if (x.tipo !== 'carta_levantada' && x.tipo !== 'carta_dada') continue
          expect(x.carta !== null).toBe(yo !== null && x.jugador % 2 === yo % 2)
        }
      }
    })
  })
  it('en un mismo dispositivo la carta dada la ve también quien la recibe', () => {
    const c = cartaDePais('brasil'), ev = correr(darCartas(deADos(cuatro), 0, c), { tipo: 'dar_carta', jugador: 0, carta: c.id }).ev
    const ve = (yo: number | null): boolean => (eventosPara(ev, yo)[0] as Extract<Evento, { tipo: 'carta_dada' }>).carta !== null
    expect([0, 1, 2, 3, null].map(ve)).toEqual([true, false, true, false, false])
  })
})

const proponer = (jugador: number, rival: number): Accion => ({ tipo: 'proponer_pacto', jugador, rival })
const responder = (jugador: number, rival: number, acepta = true): Accion => ({ tipo: 'responder_pacto', jugador, rival, acepta })
const mesa: Puesta = { brasil: [0, 9], argentina: [1, 9], colombia: [2, 3], japon: [3, 3] }
const ataque = (jugador: number, desde: string, hacia: string): Accion => ({ tipo: 'atacar', jugador, desde, hacia, modo: 'asalto' })
/** 0 le propone a 1, que firma en su turno. Queda en el ataque de 1, ronda 1. */
function firmado(): Estado {
  let e = pasar(correr(escena(mesa, 4), proponer(0, 1)).e)
  e = correr(e, responder(1, 0)).e
  return aLaBatalla(e)
}
const aLaBatalla = (e: Estado): Estado => {
  const jugador = e.orden[e.puesto]!, propio = IDS.find((id) => e.territorios[id]!.dueno === jugador)!
  return correr(e, { tipo: 'ubicar', jugador, territorio: propio, cantidad: e.jugadores[jugador]!.porUbicar }, { tipo: 'terminar_refuerzos', jugador }).e
}

/** Cierra el turno desde donde esté, ubicando lo que falte. */
const pasar = (e: Estado): Estado => pasarTurno(e.fase === 'refuerzos' ? aLaBatalla(e) : e)

describe('pactos', () => {
  it('se proponen en el turno propio y se firman en el de quien contesta', () => {
    const e = escena(mesa, 4)
    expect(motivo(e, proponer(1, 0))).toContain('Es el turno de')
    const a = correr(e, proponer(0, 1))
    expect(a.ev).toEqual([{ tipo: 'pacto_propuesto', jugador: 0, rival: 1 }])
    expect(propuestaDe(a.e, 0)).toMatchObject({ a: 1, estado: 'propuesto' })
    // Una propuesta todavía no ata a nadie.
    expect(pactoDe(a.e, 0)).toBeNull()
    expect(motivo(a.e, ataque(0, 'brasil', 'argentina'))).toBeNull()
    expect(motivo(a.e, proponer(0, 2))).toContain('falta que conteste')
    const b = correr(pasar(a.e), responder(1, 0))
    expect(b.ev[0]).toEqual({ tipo: 'pacto_firmado', jugador: 1, rival: 0, rondas: 2 })
    expect(pactoEntre(b.e, 0, 1)).toMatchObject({ estado: 'firme' })
    expect(motivo(b.e, responder(1, 0))).toBe('Esa propuesta ya no está.')
  })
  it('ata a los dos por dos turnos, y después se termina', () => {
    let e = firmado()
    e.territorios.argentina!.catapulta = e.territorios.brasil!.catapulta = true
    expect(motivo(e, ataque(1, 'argentina', 'brasil'))).toBe('Tenés un pacto con Agus.')
    expect(motivo(e, { tipo: 'disparar', jugador: 1, desde: 'argentina', hacia: 'brasil', blanco: 'tropas' })).toContain('pacto')
    expect(motivo(e, ataque(1, 'argentina', 'bolivia'))).toBeNull()
    const libre: number[] = []
    for (let i = 0; i < 9; i++) {
      const j = e.orden[e.puesto]!
      if (j < 2 && motivo(e, j ? ataque(1, 'argentina', 'brasil') : ataque(0, 'brasil', 'argentina')) === null) { libre.push(j, e.ronda); break }
      if (pactoDe(e, 0)) expect(rondasDePacto(e, pactoDe(e, 0)!)).toBe(e.ronda === 1 ? 2 : 1)
      e = aLaBatalla(pasar(e))
    }
    // 1 firmó en la ronda 1: quedaron atados sus turnos 1 y 2, y los 2 y 3 de 0.
    expect(libre).toEqual([1, 3])
    expect(e.pactos).toEqual([])
  })
  it('sin respuesta vence cuando le vuelve a tocar a quien lo propuso, y rechazarlo lo borra', () => {
    let e = correr(escena(mesa, 4), proponer(0, 1)).e
    const no = correr(pasar(e), responder(1, 0, false))
    expect(no.ev).toEqual([{ tipo: 'pacto_rechazado', jugador: 1, rival: 0 }])
    expect(no.e.pactos).toEqual([])
    for (let i = 0; i < 3; i++) e = pasar(e)
    expect(e.pactos).toHaveLength(1)
    const r = correr(aLaBatalla(e), { tipo: 'terminar_turno', jugador: 3 }).ev
    expect(de(r, 'pacto_terminado')).toEqual([{ tipo: 'pacto_terminado', jugador: 0, rival: 1, motivo: 'sin_respuesta' }])
  })
  it('uno por jugador: al firmar se caen las otras propuestas', () => {
    let e = pasar(correr(escena(mesa, 4), proponer(0, 2)).e)
    e = pasar(correr(e, proponer(1, 2)).e)
    expect(motivo(e, proponer(2, 0))).toContain('ya te propuso uno')
    e = correr(e, responder(2, 1)).e
    expect(e.pactos).toHaveLength(1)
    expect(motivo(e, responder(2, 0))).toContain('ya no está')
    expect(motivo(e, proponer(2, 3))).toBe('Ya tenés un pacto con Nico: se puede uno por vez.')
    expect(motivoNoProponer({ ...e, fase: 'refuerzos' }, 3, 2)).toBe('Lola ya tiene un pacto con Nico.')
    expect(motivoNoProponer(e, 2, 2)).toBe('Elegí con quién.')
    expect(motivoNoProponer(e, 2, 9)).toBe('Elegí con quién.')
  })
  it('romperlo se anuncia, no deja atacar en ese turno y libera a los dos en el siguiente', () => {
    const r = correr(firmado(), { tipo: 'romper_pacto', jugador: 1 })
    expect(r.ev).toEqual([{ tipo: 'pacto_roto', jugador: 1, rival: 0 }])
    expect(motivo(r.e, ataque(1, 'argentina', 'brasil'))).toContain('al cerrar este turno')
    expect(motivo(r.e, { tipo: 'romper_pacto', jugador: 1 })).toContain('ya está roto')
    let e = pasar(r.e)
    expect(e.pactos).toEqual([])
    for (let i = 0; i < 2; i++) e = pasar(e)
    expect(motivo(aLaBatalla(e), ataque(0, 'brasil', 'argentina'))).toBeNull()
    expect(motivoNoRomper(e, 0)).toBe('No tenés ningún pacto.')
  })
  it('no hay de a tres, ni en equipos, ni con la opción apagada', () => {
    const casos = [escena(mesa, 3), escena(mesa, 4, { pactos: false }), deADos(cuatro)]
    for (const e of casos) { expect(hayPactos(e)).toBe(false); expect(motivo(e, proponer(0, 1))).toBe('En esta partida no hay pactos.') }
    const e = escena(mesa, 4)
    e.fase = 'carta'
    expect(motivo(e, proponer(0, 1))).toBe('Los pactos se tratan durante tu turno.')
  })
  it('si cae uno de los dos, se va con él; si quedan dos jugadores, se terminan todos', () => {
    const e = escena({ brasil: [0, 60], argentina: [1, 9], colombia: [2, 1], peru: [3, 1] }, 4)
    const pacto = (de: number, a: number): Pacto => ({ de, a, estado: 'firme', ronda: 1 })
    e.pactos = [pacto(0, 1), pacto(2, 3)]
    const uno = correr(e, { tipo: 'atacar', jugador: 0, desde: 'brasil', hacia: 'colombia', modo: 'a_fondo' }, { tipo: 'ocupar', jugador: 0, tropas: 1, comandante: false })
    expect(uno.e.pactos).toEqual([pacto(0, 1)])
    const dos = correr(uno.e, { tipo: 'atacar', jugador: 0, desde: 'brasil', hacia: 'peru', modo: 'a_fondo' })
    expect(dos.e.pactos).toEqual([])
    expect(de(dos.ev, 'pacto_terminado')).toEqual([{ tipo: 'pacto_terminado', jugador: 0, rival: 1, motivo: 'quedan_dos' }])
    expect(motivoNoProponer(dos.e, 0, 1)).toBe('Quedan dos jugadores: ya no hay pactos.')
  })
  it('si se acaba el tiempo, la propuesta espera sin trabar nada', () => {
    const e = correr(pasar(correr(escena(mesa, 4), proponer(0, 1)).e), { tipo: 'tiempo_agotado', jugador: 1 }).e
    expect(e.orden[e.puesto]).toBe(2)
    expect(propuestaDe(e, 0)).not.toBeNull()
  })
})

describe('bots', () => {
  it('nunca intentan nada contra el compañero ni contra quien firmó, y usan los dos sistemas', () => {
    const vistos = new Set<string>()
    for (let s = 1; s <= 12; s++) for (const equipos of [true, false]) {
      let antes: Estado | null = null
      const { trabada } = jugar(s, Array<'picante' | 'tranquilo'>(4).fill(s % 3 ? 'picante' : 'tranquilo'), { equipos, tacticas: s % 2 === 0 }, (e, evs) => {
        for (const x of evs) {
          vistos.add(x.tipo === 'tropas_movidas' && x.para !== undefined ? 'tropas_dadas' : x.tipo)
          if (x.tipo === 'dados_tirados' && x.defensor !== NEUTRAL) { expect(sonCompaneros(e, x.atacante, x.defensor)).toBe(false); expect(pactoEntre(antes!, x.atacante, x.defensor)).toBeNull() }
        }
        for (const p of e.pactos) if (p.estado !== 'propuesto') expect(e.pactos.filter((q) => q.estado !== 'propuesto' && [q.de, q.a].some((k) => k === p.de || k === p.a))).toHaveLength(1)
        antes = e
      })
      expect(trabada).toBe(false)
    }
    for (const t of ['carta_dada', 'tropas_dadas', 'pacto_propuesto', 'pacto_firmado', 'pacto_rechazado', 'pacto_terminado']) expect(vistos, t).toContain(t)
  })
  it('rompe cuando el otro está por ganar, y no le firma', () => {
    const e = escena(Object.fromEntries(IDS.map((id, i) => [id, [i < 20 ? 1 : i % 3 === 0 ? 0 : i % 3 === 1 ? 2 : 3, 3]])), 4)
    e.fase = 'refuerzos'
    e.pactos = [{ de: 1, a: 0, estado: 'firme', ronda: 1 }]
    expect(decidir(vistaPara(e, 0), 0, 'picante', () => 0)).toEqual({ tipo: 'romper_pacto', jugador: 0 })
    e.pactos[0]!.estado = 'propuesto'
    expect(decidir(vistaPara(e, 0), 0, 'picante', () => 0)).toEqual({ tipo: 'responder_pacto', jugador: 0, rival: 1, acepta: false })
  })
})

it('una partida de la versión 5 sigue, cada uno por su cuenta y sin pactos', () => {
  const nueva = escena(mesa, 4), { pactos: _, ...e } = structuredClone(nueva), { equipos: _e, pactos: _p, ...opciones } = e.opciones
  const hoy = estadoAlDia({ ...e, version: 5, opciones, jugadores: e.jugadores.map(({ equipo: _q, ...j }) => j) } as unknown as Estado)
  expect(hoy).toMatchObject({ version: VERSION, pactos: [], opciones: { equipos: false, pactos: false, obras: true }, turno: { cartaDada: false } })
  expect(hoy.jugadores.every((j) => j.equipo === null)).toBe(true)
  expect(() => aplicar(hoy, { tipo: 'terminar_turno', jugador: 0 })).not.toThrow()
  expect(avanceObjetivo(hoy, 0, { id: 'x', titulo: 'x', condiciones: [] })).toEqual([])
})
