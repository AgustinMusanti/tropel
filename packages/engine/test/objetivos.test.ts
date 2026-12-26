import { describe, expect, it } from 'vitest'
import {
  avanceObjetivo, CONFIG, cumpleObjetivo, IDS, IDS_OBJETIVOS, MAPA, objetivo, progreso, region, textoObjetivo, type Condicion, type Objetivo,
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
        for (const c of objetivo(id, n).condiciones) if (c.tipo === 'territorios') expect(c.cantidad, `${id} ${n}`).toBeLessThan(CONFIG.dominio[n]!)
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
    expect(textoObjetivo(suelto({ tipo: 'presencia', porRegion: 1 }))).toContain('1 territorio en')
  })
})
