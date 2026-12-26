import { describe, expect, it } from 'vitest'
import {
  aplicar, avanceObjetivo, CONFIG, cumplida, cumpleObjetivo, textoFalta, IDS, IDS_OBJETIVOS, MAPA, objetivo, progreso, region, textoObjetivo, type Condicion, type Objetivo,
} from '../src/index.ts'
import { escena, type Puesta } from './ayuda.ts'

const suelto = (...condiciones: Condicion[]): Objetivo => ({ id: 'x', titulo: 'X', condiciones })
const todos = (ids: readonly string[], tropas = 1): Puesta => Object.fromEntries(ids.map((id) => [id, [0, tropas]]))

describe('objetivos', () => {
  it('son 12, distintos, alcanzables y con texto propio para cada cantidad de jugadores', () => {
    expect(new Set(IDS_OBJETIVOS).size).toBe(12)
    for (let n = 2; n <= 6; n++) {
      const textos = IDS_OBJETIVOS.map((id) => textoObjetivo(objetivo(id, n)))
      expect(new Set(textos).size).toBe(12)
      const lleno = escena(todos(IDS, 9))
      for (const id of IDS_OBJETIVOS) {
        expect(cumpleObjetivo(lleno, 0, objetivo(id, n)), id).toBe(true)
        expect(cumpleObjetivo(lleno, 1, objetivo(id, n)), id).toBe(false)
        // Si pidiera tantos territorios como el dominio, el objetivo no serviría para nada.
        for (const c of objetivo(id, n).condiciones) if (c.tipo === 'territorios') expect(CONFIG.dominio[n]! - c.cantidad, `${id} ${n}`).toBeGreaterThanOrEqual(4)
        expect(objetivo(id, n).condiciones.length, id).toBeLessThanOrEqual(2)
      }
    }
    expect(() => objetivo('nada', 2)).toThrow()
  })
  it('ninguno habla de eliminar rivales', () => {
    for (const id of IDS_OBJETIVOS) expect(textoObjetivo(objetivo(id, 2))).not.toMatch(/elimin|rival|jugador/i)
  })
  it('cuenta cada tipo de condición', () => {
    const oceania = region('oceania').territorios
    const mide = (p: Puesta, c: Condicion): number => avanceObjetivo(escena(p), 0, suelto(c))[0]!.actual
    expect(mide(todos(oceania.slice(1)), { tipo: 'regiones', regiones: ['oceania'] })).toBe(3)
    expect(mide(todos(oceania), { tipo: 'entre', regiones: ['oceania', 'africa'], cantidad: 6 })).toBe(4)
    expect(mide(todos(oceania), { tipo: 'territorios', cantidad: 9 })).toBe(4)
    expect(mide({ ...todos(oceania, 4), rd_congo: [0, 3] }, { tipo: 'guarnicion', cantidad: 9, tropas: 4 })).toBe(4)
    expect(mide(todos(MAPA.rutas[0]!.entre), { tipo: 'rutas', cantidad: 3 })).toBe(1)
    expect(mide(todos([...oceania, 'rd_congo']), { tipo: 'presencia', porRegion: 2 })).toBe(3)
    expect(mide(todos(['rd_congo', 'nigeria']), { tipo: 'costa', cantidad: 5 })).toBe(1)
  })
  it('puede suponer un territorio como propio', () => {
    const e = escena(todos(['rd_congo']))
    const o = suelto({ tipo: 'territorios', cantidad: 2 })
    expect(progreso(avanceObjetivo(e, 0, o))).toBe(0.5)
    expect(progreso(avanceObjetivo(e, 0, o, 'nigeria'))).toBe(1)
  })
  it('escribe el singular cuando corresponde', () => {
    expect(textoObjetivo(suelto({ tipo: 'presencia', porRegion: 1 }))).toContain('1 país en')
  })
})

/** Suelta países, de a uno y empezando por `antes`, mientras el resto siga alcanzando. */
function loJusto(alcanza: (ids: string[]) => boolean, antes: (id: string) => number = () => 0): string[] {
  let ids = [...IDS].sort((a, b) => antes(b) - antes(a))
  for (const id of [...ids]) { const quedan = ids.filter((x) => x !== id); if (alcanza(quedan)) ids = quedan }
  return ids
}
describe.each(IDS_OBJETIVOS)('la partida con %s', (id) => {
  it.each([2, 3, 4, 5, 6])('termina solo con todo cumplido (%i jugadores)', (n) => {
    const o = objetivo(id, n), k = o.condiciones.length
    const avance = (ids: readonly string[]) => avanceObjetivo(escena(todos(ids, 9), n), 0, o)
    const cerrar = (ids: readonly string[]) => {
      const e = escena({ ...todos(ids, 9), [IDS.find((x) => !ids.includes(x))!]: [1, 1] }, n)
      e.jugadores[0]!.objetivo = id
      return aplicar(e, { tipo: 'terminar_turno', jugador: 0 }).estado
    }
    const justo = loJusto((ids) => avance(ids).every(cumplida))
    expect(cerrar(justo).resultado).toEqual({ ganador: 0, motivo: 'objetivo' })
    for (let falta = 0; falta < k; falta++) {
      // Todo lo demás cumplido y esta no: es lo que en pantalla se leía como ganado.
      const suma = (x: string): number => avance([x])[falta]!.actual
      const ids = k === 1 ? justo.slice(1) : loJusto((q) => avance(q).every((a, i) => i === falta || cumplida(a)), suma)
      const como = avance(ids)
      expect(como.map(cumplida), String(falta)).toEqual(como.map((_, i) => i !== falta))
      expect(textoFalta(como[falta]!)).toMatch(/^Te faltan? \d+ (país|países|ruta|rutas)$/)
      expect(cerrar(ids).resultado).toBeNull()
    }
  })
})
