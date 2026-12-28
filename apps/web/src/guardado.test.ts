import { aplicar, crearPartida, VERSION, type Estado } from '@vendaval/engine'
import { beforeEach, expect, test, vi } from 'vitest'
import { borrarPartida, guardarPartida, hayPartidaVieja, partidaGuardada } from './guardado.ts'

const caja = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => caja.get(k) ?? null, setItem: (k: string, v: string) => caja.set(k, v), removeItem: (k: string) => caja.delete(k) })
beforeEach(() => caja.clear())
const nueva = (): Estado => crearPartida({ semilla: 7, jugadores: [{ nombre: 'Agus', casa: 'brasa', control: 'humano' }, { nombre: 'Nico', casa: 'petrel', control: 'humano' }] }).estado
const guardar = (estado: Estado): boolean => guardarPartida({ v: 1, estado, eventos: [], marcas: [] })

test('lo guardado vuelve idéntico y se sigue jugando igual, dados incluidos', () => {
  const e = nueva()
  guardar(e)
  const g = partidaGuardada()!.estado
  expect(g).toEqual(e)
  const a = { tipo: 'elegir_pais', jugador: e.orden[0]!, territorio: 'brasil' } as const
  expect(aplicar(g, a)).toEqual(aplicar(e, a))
})
test('ignora lo que está dañado, es de otra versión o ya terminó', () => {
  for (const malo of ['{', 'null', '[]', '{"v":1}', JSON.stringify({ v: 1, eventos: [], estado: { ...nueva(), version: 99 } }), JSON.stringify({ v: 1, eventos: [], estado: { ...nueva(), territorios: {} } }), JSON.stringify({ v: 1, eventos: [], estado: { ...nueva(), fase: 'fin' } })]) {
    caja.set('vendaval.partida', malo)
    expect(partidaGuardada()).toBeNull()
  }
})
test('una partida del formato viejo no se abre, pero se avisa', () => {
  expect(hayPartidaVieja()).toBe(false)
  // La 2 es la del mapa de 36 países, sin Kamchatka.
  const { kamchatka: _, ...territorios } = nueva().territorios
  for (const version of [1, 2]) {
    caja.set('vendaval.partida', JSON.stringify({ v: 1, eventos: [], estado: { ...nueva(), version, territorios, fase: 'ataque' } }))
    expect(partidaGuardada()).toBeNull()
    expect(hayPartidaVieja()).toBe(true)
  }
  expect(VERSION).toBe(7)
  guardar(nueva())
  expect(hayPartidaVieja()).toBe(false)
  caja.set('vendaval.partida', '{')
  expect(hayPartidaVieja()).toBe(false)
})
test('una de cuando había viento se sigue jugando', () => {
  const { terreno: _, ...e } = nueva()
  const { terreno: __, obras: ___, equipos: _q, pactos: _p, ...o } = e.opciones
  caja.set('vendaval.partida', JSON.stringify({ v: 1, marcas: [], eventos: [{ tipo: 'viento_cambio', ronda: 1, viento: 'popa', pronostico: 'calma' }], estado: { ...e, version: 3, viento: 'popa', pronostico: 'calma', opciones: { ...o, viento: true } } }))
  expect(hayPartidaVieja()).toBe(false)
  const g = partidaGuardada()!
  expect(g.estado).toMatchObject({ version: VERSION, terreno: 'despejado', opciones: { terreno: true } })
  expect(g.eventos[0]!.tipo).toBe('terreno_cambio')
  expect(() => aplicar(g.estado, { tipo: 'elegir_pais', jugador: e.orden[0]!, territorio: 'brasil' })).not.toThrow()
})
test('una de antes de las catapultas sigue, y sigue sin ellas', () => {
  const { ...e } = nueva(), { obras: _, equipos: _q, pactos: _p, ...opciones } = e.opciones, { disparos: __, ...turno } = e.turno
  const territorios = Object.fromEntries(Object.entries(e.territorios).map(([id, { catapulta: _c, castillo: _d, ...t }]) => [id, t]))
  caja.set('vendaval.partida', JSON.stringify({ v: 1, marcas: [], eventos: [], estado: { ...e, version: 4, opciones, turno, territorios } }))
  expect(hayPartidaVieja()).toBe(false)
  const g = partidaGuardada()!
  expect(g.estado).toMatchObject({ version: VERSION, opciones: { obras: false }, turno: { disparos: [] } })
  expect(g.estado.territorios.brasil).toMatchObject({ catapulta: false, castillo: false })
})
test('una de antes de los equipos sigue, y sigue sin pactos', () => {
  const { pactos: _, ...e } = nueva(), { equipos: _q, pactos: _p, ...opciones } = e.opciones, { cartaDada: _c, ...turno } = e.turno
  const jugadores = e.jugadores.map(({ equipo: _e, ...j }) => j)
  caja.set('vendaval.partida', JSON.stringify({ v: 1, marcas: [], eventos: [], estado: { ...e, version: 5, opciones, turno, jugadores } }))
  expect(partidaGuardada()!.estado).toMatchObject({ version: VERSION, pactos: [], opciones: { obras: true, equipos: false, pactos: false }, turno: { cartaDada: false }, jugadores: [{ equipo: null }, { equipo: null }] })
})
test('borrar no deja nada y quedarse sin espacio no rompe', () => {
  guardar(nueva())
  borrarPartida()
  expect(partidaGuardada()).toBeNull()
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('lleno') }, removeItem: () => undefined })
  expect(guardar(nueva())).toBe(false)
})
