import { describe, expect, it } from 'vitest'
import { alcanzables, aplicar, aTiro, blancosDe, catapultasListas, condicionesDe, CONFIG, dadosDeLaDefensa, estadoAlDia, eventosAlDia, IDS, motivoNoCargar, motivoNoConstruir, NEUTRAL, probabilidadConquista, pronosticoAtaque, VERSION, vistaPara, type Accion, type Condiciones, type Estado, type Evento } from '../src/index.ts'
import { conSuerte, correr, de, escena, motivo, nueva, pasarTurno, tropasTotales, type Puesta } from './ayuda.ts'

const { catapulta: K, castillo: C } = CONFIG.obras
const poner = (e: Estado, id: string, obra: 'catapulta' | 'castillo'): Estado => { e.territorios[id]![obra] = true; return e }
const refuerzos = (p: Puesta, porUbicar = 0): Estado => { const e = escena(p); e.fase = 'refuerzos'; e.jugadores[0]!.porUbicar = porUbicar; return e }
const construir = (territorio: string, obra: 'catapulta' | 'castillo'): Accion => ({ tipo: 'construir', jugador: 0, territorio, obra })
const disparar = (desde: string, hacia: string, blanco: 'tropas' | 'castillo' = 'tropas'): Accion => ({ tipo: 'disparar', jugador: 0, desde, hacia, blanco })
const nada: Condiciones = { ferrea: false, muralla: false, castillo: false, nieve: false, freno: null, moralAlta: false, comandanteDefiende: false }

describe('construir', () => {
  it.each(['catapulta', 'castillo'] as const)('%s: sale tropas del país, tiene que quedar una y se puede deshacer', (obra) => {
    const costo = CONFIG.obras[obra].costo, e = refuerzos({ brasil: [0, costo + 1], argentina: [0, costo] })
    const r = correr(e, construir('brasil', obra))
    expect(r.e.territorios.brasil).toMatchObject({ tropas: 1, [obra]: true })
    expect(de(r.ev, 'obra_construida')).toEqual([{ tipo: 'obra_construida', jugador: 0, territorio: 'brasil', obra, costo }])
    expect(motivo(e, construir('argentina', obra))).toBe(`Cuesta ${costo} tropas y tiene que quedar una: en Argentina hay ${costo}.`)
    expect(motivo(r.e, construir('brasil', obra))).toMatch(/^Brasil ya tiene/)
    expect(correr(r.e, { tipo: 'deshacer', jugador: 0 }).e.territorios.brasil).toMatchObject({ tropas: costo + 1, [obra]: false })
  })
  it('las dos entran en el mismo país, y dos por jugador es el máximo de cada una', () => {
    const e = refuerzos({ brasil: [0, 20], argentina: [0, 20], chile: [0, 20] })
    const r = correr(e, construir('brasil', 'catapulta'), construir('brasil', 'castillo'), construir('argentina', 'catapulta')).e
    expect(motivo(r, construir('chile', 'catapulta'))).toBe('Ya tenés 2 catapultas: es el máximo.')
    expect(motivo(r, construir('chile', 'castillo'))).toBeNull()
  })
  it('solo en refuerzos, en lo propio y con la opción prendida', () => {
    expect(motivo(escena({ brasil: [0, 9] }), construir('brasil', 'castillo'))).toBe('Se construye en tus refuerzos, antes de atacar.')
    const e = refuerzos({ brasil: [0, 9], peru: [1, 9] })
    expect(motivo(e, construir('peru', 'castillo'))).toBe('Perú no es tuyo.')
    expect(motivo(e, { ...construir('brasil', 'castillo'), obra: 'dueno' } as unknown as Accion)).toBe('Elegí una catapulta o un castillo.')
    expect(motivoNoConstruir(e, 0, 'narnia', 'castillo')).toBe('Ese territorio no existe.')
    e.opciones = { ...e.opciones, obras: false }
    expect(motivo(e, construir('brasil', 'castillo'))).toBe('En esta partida no hay catapultas ni castillos.')
  })
  it('deshacer en orden devuelve exactamente lo que había', () => {
    const e = refuerzos({ brasil: [0, 2] }, 5), dh = { tipo: 'deshacer', jugador: 0 } as const
    const r = correr(e, { tipo: 'ubicar', jugador: 0, territorio: 'brasil', cantidad: 5 }, construir('brasil', 'castillo'), dh, dh).e
    expect(r.territorios).toEqual(e.territorios)
    expect(r.jugadores[0]!.porUbicar).toBe(5)
  })
})

describe('disparar', () => {
  const mesa = (extra: Puesta = {}): Estado => poner(escena({ brasil: [0, 3], peru: [1, 5], chile: [1, 6], mexico: [1, 6], ...extra }), 'brasil', 'catapulta')
  it('quita tropas a uno o dos países de distancia, sin conquistar y sin gastar las propias', () => {
    const r = correr(mesa(), disparar('brasil', 'peru'))
    expect(r.e.territorios.peru).toMatchObject({ dueno: 1, tropas: 5 - K.bajas })
    expect(r.e.territorios.brasil!.tropas).toBe(3)
    expect(r.ev).toEqual([{ tipo: 'catapulta_disparada', jugador: 0, desde: 'brasil', hacia: 'peru', defensor: 1, blanco: 'tropas', tropas: K.bajas }])
    expect(alcanzables('brasil')).not.toContain('chile')
    expect(correr(mesa(), disparar('brasil', 'chile')).e.territorios.chile!.tropas).toBe(6 - K.bajas)
  })
  it('siempre deja una tropa, y con una sola no hay a qué tirarle', () => {
    expect(correr(mesa({ peru: [1, 2] }), disparar('brasil', 'peru')).e.territorios.peru!.tropas).toBe(1)
    expect(motivo(mesa({ peru: [1, 1] }), disparar('brasil', 'peru'))).toBe('En Perú queda una sola tropa: la catapulta no conquista.')
  })
  it('o destruye el castillo, a elección', () => {
    const e = poner(mesa(), 'peru', 'castillo')
    expect(correr(e, disparar('brasil', 'peru', 'castillo')).e.territorios.peru).toMatchObject({ tropas: 5, castillo: false })
    expect(correr(e, disparar('brasil', 'peru')).e.territorios.peru).toMatchObject({ tropas: 5 - K.bajas, castillo: true })
    expect(motivo(mesa(), disparar('brasil', 'peru', 'castillo'))).toBe('En Perú no hay castillo.')
    expect(blancosDe(poner(mesa({ peru: [1, 1] }), 'peru', 'castillo'), 0, 'brasil')).toContain('peru')
  })
  it('una vez por turno cada una, y al turno siguiente vuelve a cargar', () => {
    const e = correr(mesa(), disparar('brasil', 'peru')).e
    expect(motivo(e, disparar('brasil', 'chile'))).toBe('La catapulta de Brasil ya disparó este turno.')
    expect(catapultasListas(e, 0)).toEqual([])
    const luego = correr(pasarTurno(e), { tipo: 'tiempo_agotado', jugador: 1 }).e
    expect(luego.turno.disparos).toEqual([])
    expect(motivoNoCargar(luego, 0, 'brasil')).toBeNull()
  })
  it('explica por qué no', () => {
    const e = mesa({ argentina: [0, 3] })
    expect(motivo(e, disparar('brasil', 'argentina'))).toBe('Argentina es tuyo.')
    expect(motivo(e, disparar('argentina', 'peru'))).toBe('En Argentina no hay catapulta.')
    expect(motivo(e, disparar('peru', 'brasil'))).toBe('Perú no es tuyo.')
    expect(motivo(e, disparar('brasil', 'japon'))).toBe('Japón queda a más de 2 países de Brasil.')
    expect(motivo(e, disparar('brasil', 'narnia'))).toBe('Ese territorio no existe.')
    expect(motivo(e, disparar('narnia', 'brasil'))).toBe('Ese territorio no existe.')
    expect(motivo(e, { ...disparar('brasil', 'peru'), blanco: 'dueno' } as unknown as Accion)).toMatch(/^Elegí si le tirás/)
    expect(motivo({ ...e, fase: 'refuerzos' }, disparar('brasil', 'peru'))).toBe('Las catapultas disparan en la fase de ataque.')
    e.territorios.peru!.niebla = true
    expect(motivo(e, disparar('brasil', 'peru'))).toMatch(/niebla/)
  })
  it('el alcance es de dos pasos exactos y va en los dos sentidos', () => {
    for (const a of IDS) {
      const esperado = new Set(alcanzables(a).flatMap((v) => [v, ...alcanzables(v)]))
      esperado.delete(a)
      expect(new Set(aTiro(a))).toEqual(esperado)
      for (const b of aTiro(a)) expect(aTiro(b)).toContain(a)
    }
  })
})

describe('al tomar el país', () => {
  const toma = (e: Estado): { e: Estado; ev: Evento[] } =>
    conSuerte(e, { tipo: 'atacar', jugador: 0, desde: 'brasil', hacia: 'peru', modo: 'a_fondo' }, (r) => r.e.territorios.peru!.dueno === 0)
  const base = (): Estado => escena({ brasil: [0, 12], argentina: [0, 3], chile: [0, 3], peru: [1, 1], japon: [1, 5] })
  it('la catapulta pasa al que conquista y puede disparar ese mismo turno; el castillo se destruye', () => {
    const r = toma(poner(poner(base(), 'peru', 'catapulta'), 'peru', 'castillo'))
    expect(r.e.territorios.peru).toMatchObject({ catapulta: true, castillo: false })
    expect(de(r.ev, 'territorio_conquistado')[0]).toMatchObject({ catapulta: 'tomada', castillo: true })
    expect(motivoNoCargar(r.e, 0, 'peru')).toBeNull()
  })
  it('si ya tiene dos, se destruye', () => {
    const r = toma(poner(poner(poner(base(), 'peru', 'catapulta'), 'argentina', 'catapulta'), 'chile', 'catapulta'))
    expect(r.e.territorios.peru!.catapulta).toBe(false)
    expect(de(r.ev, 'territorio_conquistado')[0]!.catapulta).toBe('destruida')
  })
  it('sin nada construido, no dice nada', () => {
    expect(de(toma(base()).ev, 'territorio_conquistado')[0]).toMatchObject({ catapulta: null, castillo: false })
  })
})

describe('el dado del castillo', () => {
  it('suma uno, hasta tres, y no le saca nada a quien ya tira más', () => {
    const d = (n: number, c: Partial<Condiciones>): number => dadosDeLaDefensa(n, { ...nada, castillo: true, ...c })
    expect([1, 2, 3, 8].map((n) => d(n, {}))).toEqual([2, 3, 3, 3])
    expect([1, 2, 3, 8].map((n) => d(n, { ferrea: true }))).toEqual([2, 3, 3, 3])
    expect(d(5, { muralla: true })).toBe(C.tope)
    expect(d(5, { ferrea: true, muralla: true })).toBe(4)
  })
  it('entra en la probabilidad, y lo mostrado es lo que se juega', () => {
    const e = escena({ brasil: [0, 7], peru: [1, 3] }), sin = pronosticoAtaque(e, 'brasil', 'peru')
    poner(e, 'peru', 'castillo')
    const con = pronosticoAtaque(e, 'brasil', 'peru')
    expect(con).toBeLessThan(sin - 0.05)
    expect(con).toBeCloseTo(probabilidadConquista(7, 3, condicionesDe(e, 'brasil', 'peru')), 10)
    let gana = 0
    const N = 6000
    for (let i = 0; i < N; i++) if (aplicar({ ...e, azar: i * 7919 + 13 }, { tipo: 'atacar', jugador: 0, desde: 'brasil', hacia: 'peru', modo: 'a_fondo' }).estado.territorios.peru!.dueno === 0) gana++
    expect(Math.abs(gana / N - con)).toBeLessThan(0.025)
  })
  it('un dado contra un castillo de 1 tropa: 55 de 216', () => {
    // Gana solo si supera a los dos dados: suma de (k-1)² sobre 216.
    expect(probabilidadConquista(2, 1, { ...nada, castillo: true })).toBeCloseTo(55 / 216, 10)
  })
  it('los dados lo cuentan', () => {
    const e = poner(escena({ brasil: [0, 7], peru: [1, 3] }), 'peru', 'castillo'), at = { tipo: 'atacar', jugador: 0, desde: 'brasil', hacia: 'peru', modo: 'asalto' } as const
    const t = de(correr(e, at).ev, 'dados_tirados')[0]!
    expect(t.dadosDefensa).toHaveLength(3)
    expect(t.castillo).toBe(true)
  })
})

describe('lo que se ve y lo guardado', () => {
  it('son visibles para todos', () => {
    const e = poner(poner(escena({ brasil: [0, 3], peru: [1, 3] }), 'brasil', 'catapulta'), 'peru', 'castillo')
    for (const yo of [0, 1, null]) {
      const v = vistaPara(e, yo)
      expect([v.territorios.brasil!.catapulta, v.territorios.peru!.castillo]).toEqual([true, true])
      expect(v.turno.disparos).toEqual([])
    }
  })
  it('una partida de la versión anterior sigue, sin obras y con su terreno', () => {
    const { obras: _, equipos: _q, pactos: _p, ...o } = nueva(3, 4).opciones, e = nueva(3, 4)
    const { disparos: __, ...turno } = e.turno
    const vieja = { ...e, version: 4, opciones: o, turno, territorios: Object.fromEntries(IDS.map((id) => [id, { dueno: e.territorios[id]!.dueno, tropas: 1, niebla: false, muralla: false }])) } as unknown as Estado
    const hoy = estadoAlDia(vieja)
    expect(hoy).toMatchObject({ version: VERSION, terreno: e.terreno, pronostico: e.pronostico, opciones: { obras: false, terreno: true }, turno: { disparos: [] } })
    expect(Object.values(hoy.territorios).every((t) => t.catapulta === false && t.castillo === false)).toBe(true)
    expect(() => aplicar(hoy, { tipo: 'repartir_por_mi', jugador: hoy.orden[0]! })).not.toThrow()
    expect(eventosAlDia([{ tipo: 'territorio_conquistado' } as unknown as Evento])).toMatchObject([{ castillo: false, catapulta: null }])
  })
  it('nada se construye solo: se arranca sin obras y las tropas cierran', () => {
    const e = nueva(4, 9)
    expect(IDS.every((id) => !e.territorios[id]!.catapulta && !e.territorios[id]!.castillo)).toBe(true)
    const r = refuerzos({ brasil: [0, 9] })
    expect(tropasTotales(correr(r, construir('brasil', 'castillo')).e)).toBe(tropasTotales(r) - C.costo)
    expect(r.territorios.japon!.dueno).toBe(NEUTRAL)
  })
})
