import { describe, expect, it } from 'vitest'
import {
  aplicar, claveDelReloj, CONFIG, crearPartida, cupoDe, cuantosTiene, IDS, NEUTRAL, region, segundosDe, turnoDe, type Accion, type Estado,
} from '../src/index.ts'
import { cartaDe, conComandante, conSuerte, darCartas, de, escena, motivo, nueva, tropasTotales, type Puesta } from './ayuda.ts'

const agotar = (jugador = 0): Accion => ({ tipo: 'tiempo_agotado', jugador })
const de0 = (ids: readonly string[], tropas = 2): Puesta => Object.fromEntries(ids.map((id) => [id, [0, tropas]]))

describe('se termina el tiempo', () => {
  it('por defecto son 2:30 para todo el turno, 20 segundos por elección, y se puede jugar sin límite', () => {
    const eligiendo = nueva(2, 1, { repartoAlAzar: false })
    expect(CONFIG.tiempos).toEqual([0, 90, 150, 240])
    expect(segundosDe(eligiendo)).toBe(20)
    expect(segundosDe(escena({}))).toBe(150)
    expect(segundosDe(escena({}, 2, { tiempo: 90 }))).toBe(90)
    expect([segundosDe(escena({}, 2, { tiempo: 0 })), segundosDe({ ...eligiendo, opciones: { ...eligiendo.opciones, tiempo: 0 } })]).toEqual([0, 0])
  })
  it('el reloj es del turno, no de la fase', () => {
    const e = escena({ canada: [0, 3], china: [1, 3] })
    const claves = (['refuerzos', 'ataque', 'reagrupar', 'carta'] as const).map((fase) => claveDelReloj({ ...e, fase }))
    expect(new Set(claves).size).toBe(1)
    expect(claveDelReloj(aplicar(e, { tipo: 'terminar_turno', jugador: 0 }).estado)).not.toBe(claves[0])
  })
  it('en el reparto elige un país libre al azar y le toca al siguiente', () => {
    let e = nueva(3, 4, { repartoAlAzar: false })
    const claves = new Set<string>(), elegidos = new Set<string>()
    for (let i = 0; i < 3 * cupoDe(e); i++) {
      claves.add(claveDelReloj(e))
      const yo = turnoDe(e), r = aplicar(e, agotar(yo))
      expect(r.eventos[0]).toEqual({ tipo: 'tiempo_agotado', jugador: yo })
      elegidos.add(de(r.eventos, 'pais_elegido')[0]!.territorio)
      e = r.estado
    }
    expect(claves.size).toBe(3 * cupoDe(e))
    expect(elegidos.size).toBe(3 * cupoDe(e))
    expect(e.fase).toBe('ubicacion')
    expect(e.jugadores.map((j) => cuantosTiene(e, j.id))).toEqual([10, 10, 10])
    // No siempre el mismo: depende del azar de la partida.
    const primero = (azar: number): string => de(aplicar({ ...nueva(3, 4, { repartoAlAzar: false }), azar }, agotar(turnoDe(nueva(3, 4, { repartoAlAzar: false })))).eventos, 'pais_elegido')[0]!.territorio
    expect(new Set([1, 2, 3, 4, 5, 6].map(primero)).size).toBeGreaterThan(2)
  })
  it('en la ubicación inicial pone lo que falta en la frontera y confirma, en las dos vueltas', () => {
    let e = nueva(2)
    const total = tropasTotales(e) + e.jugadores.reduce((s, j) => s + j.porUbicar + j.reserva, 0)
    for (let i = 0; i < 4; i++) e = aplicar(e, agotar(turnoDe(e))).estado
    expect(e.fase).toBe('refuerzos')
    expect(tropasTotales(e)).toBe(total)
  })
  it('en refuerzos ubica todo en países propios de frontera, no ataca y pasa el turno', () => {
    const africa = region('africa').territorios, sur = region('america_sur').territorios
    const e = escena({ ...de0([...africa, ...sur], 1), china: [1, 3] })
    e.fase = 'refuerzos'
    e.jugadores[0]!.porUbicar = 7
    const r = aplicar(e, agotar())
    expect(de(r.eventos, 'tropas_ubicadas').reduce((s, x) => s + x.cantidad, 0)).toBe(7)
    // Todo lo que rodea a estos es propio: adentro no va nada.
    for (const x of de(r.eventos, 'tropas_ubicadas')) expect(['bolivia', 'rd_congo']).not.toContain(x.territorio)
    expect(de(r.eventos, 'dados_tirados')).toEqual([])
    expect(r.estado).toMatchObject({ fase: 'refuerzos', puesto: 1 })
    expect(r.estado.jugadores[0]!.porUbicar).toBe(0)
  })
  it('hace el mejor canje solo si es obligatorio', () => {
    const cinco = crearMano(5), tres = crearMano(3)
    const r = aplicar(cinco, agotar())
    const canje = de(r.eventos, 'canje_realizado')
    expect(canje).toHaveLength(1)
    expect(canje[0]!.tropas).toBe(CONFIG.canje.distintas)
    expect(r.estado.jugadores[0]!.mano).toHaveLength(2)
    expect(r.estado.puesto).toBe(1)
    const s = aplicar(tres, agotar())
    expect(de(s.eventos, 'canje_realizado')).toEqual([])
    expect(s.estado.jugadores[0]!.mano).toHaveLength(3)
  })
  it('en ataque pasa el turno, y si conquistó levanta la carta', () => {
    const e = escena({ canada: [0, 5], china: [1, 3] })
    expect(de(aplicar(e, agotar()).eventos, 'carta_levantada')).toEqual([])
    e.turno.conquistas = 1
    for (const fase of ['ataque', 'reagrupar', 'carta'] as const) {
      const r = aplicar({ ...e, fase }, agotar())
      expect(de(r.eventos, 'carta_levantada'), fase).toHaveLength(1)
      expect(r.estado, fase).toMatchObject({ fase: 'refuerzos', puesto: 1 })
      expect(r.estado.jugadores[0]!.mano).toHaveLength(1)
    }
    // Ya la había levantado: no levanta otra.
    const una = aplicar({ ...e, fase: 'carta' }, { tipo: 'levantar_carta', jugador: 0 }).estado
    expect(aplicar(una, agotar()).estado.jugadores[0]!.mano).toHaveLength(1)
  })
  it('termina el combate en curso: resuelve los dados que salieron y entran las tropas', () => {
    const e = conComandante(escena({ rd_congo: [0, 9], nigeria: [1, 1], china: [1, 3] }), 0, 'rd_congo')
    const dados = aplicar(e, { tipo: 'atacar', jugador: 0, desde: 'rd_congo', hacia: 'nigeria', modo: 'asalto' }).estado
    expect(dados.turno.pendiente!.tipo).toBe('relanzar')
    const r = aplicar(dados, agotar())
    expect(de(r.eventos, 'dados_tirados')).toHaveLength(1)
    expect(r.estado).toMatchObject({ puesto: 1, turno: { pendiente: null } })
    const gano = conSuerte(escena({ rd_congo: [0, 9], nigeria: [1, 1], china: [1, 3] }), { tipo: 'atacar', jugador: 0, desde: 'rd_congo', hacia: 'nigeria', modo: 'a_fondo' }, (x) => x.e.turno.pendiente?.tipo === 'ocupar').e
    const s = aplicar(gano, agotar())
    expect(s.estado.territorios.nigeria!.tropas).toBeGreaterThan(1)
    expect(de(s.eventos, 'carta_levantada')).toHaveLength(1)
    expect(s.estado.puesto).toBe(1)
  })
  it('con el objetivo cumplido, gana igual', () => {
    const e = escena({ ...de0(IDS.slice(0, 36), 4), [IDS[36]!]: [1, 1] })
    for (const fase of ['refuerzos', 'ataque', 'reagrupar'] as const) expect(aplicar({ ...e, fase }, agotar()).estado.resultado).toMatchObject({ ganador: 0 })
  })
  it('no vale fuera de turno ni con la partida terminada', () => {
    const e = escena({ canada: [0, 3], china: [1, 3] })
    expect(motivo(e, agotar(1))).toBe('Es el turno de Agus.')
    expect(motivo({ ...e, fase: 'fin' }, agotar())).toBe('La partida ya terminó.')
  })
  it.each([2, 3, 4, 5, 6])('una partida en la que nadie juega nunca se traba (%i jugadores)', (n) => {
    let { estado: e } = crearPartida({ semilla: n, opciones: { partidaCorta: true, terreno: true, tacticas: true, comandante: true }, jugadores: nueva(n).jugadores })
    for (let i = 0; e.fase !== 'fin'; i++) { if (i > 400) throw new Error('no termina'); e = aplicar(e, agotar(turnoDe(e))).estado }
    expect(e.resultado!.motivo).toBe('puntos')
    expect(IDS.filter((id) => e.territorios[id]!.dueno === NEUTRAL)).toHaveLength(CONFIG.preparacion[n]!.neutrales)
  })
})

function crearMano(cartas: number): Estado {
  const e = escena({ canada: [0, 3], china: [1, 3] })
  e.fase = 'refuerzos'
  return darCartas(e, 0, ...[cartaDe('niebla'), cartaDe('leva'), cartaDe('sabotaje'), cartaDe('espia'), cartaDe('muralla')].slice(0, cartas))
}
