import { describe, expect, it } from 'vitest'
import { crearPartida, eventosPara, vistaPara, type Estado, type Evento } from '../src/index.ts'
import { jugar } from '../sim/partida.ts'
import { cartaDe, CASAS, correr, darCartas, escena } from './ayuda.ts'

/** Todos los valores de una clave, a cualquier profundidad. */
function buscar(x: unknown, clave: string, res: unknown[] = []): unknown[] {
  if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (k === clave) res.push(v); buscar(v, clave, res) }
  return res
}
function revisar(e: Estado): void {
  for (const yo of [null, ...e.jugadores.map((j) => j.id)]) {
    const v = JSON.parse(JSON.stringify(vistaPara(e, yo))) as Record<string, unknown>
    for (const clave of ['azar', 'semilla', 'mazo', 'descarte']) expect(buscar(v, clave), clave).toEqual([])
    const vista = vistaPara(e, yo)
    for (const j of vista.jugadores) {
      expect(j.cantidadCartas).toBe(e.jugadores[j.id]!.mano.length)
      if (j.id === yo) {
        expect(j.mano).toEqual(e.jugadores[j.id]!.mano)
        expect(j.objetivo).toBe(e.jugadores[j.id]!.objetivo)
      } else {
        expect(j.mano).toBeNull()
        expect(j.objetivo).toBeNull()
      }
    }
    const texto = JSON.stringify(v)
    for (const j of e.jugadores) if (j.id !== yo) expect(texto).not.toContain(`"${j.objetivo}"`)
  }
}

describe('secretos', () => {
  it('ninguna vista muestra manos, objetivos, mazo ni semilla ajenos durante partidas enteras', () => {
    for (const n of [2, 4]) jugar(77 + n, Array<'picante'>(n).fill('picante'), { terreno: true, tacticas: true, comandante: true }, (e) => { if (e.fase !== 'fin') revisar(e) })
  })
  it('al terminar se revela todo', () => {
    const { estado } = jugar(5, ['picante', 'picante'])
    const v = vistaPara(estado, null)
    expect(v.jugadores.every((j) => j.objetivo !== null && j.mano !== null)).toBe(true)
  })
  it('lo espiado y lo robado lo ve solo quien corresponde', () => {
    const e = darCartas(escena({ rd_congo: [0, 5], nigeria: [1, 1] }), 0, cartaDe('espia'))
    darCartas(e, 1, cartaDe('leva'))
    e.turno.conquistas = 1
    const a = correr(e, { tipo: 'jugar_tactica', jugador: 0, carta: cartaDe('espia').id, rival: 1 })
    expect(vistaPara(a.e, 0).turno.espia).not.toBeNull()
    expect(vistaPara(a.e, 1).turno.espia).toBeNull()
    expect(vistaPara(a.e, null).turno.espia).toBeNull()
    const { ev, e: conCarta } = correr(a.e, { tipo: 'terminar_turno', jugador: 0 }, { tipo: 'levantar_carta', jugador: 0 })
    const todos: Evento[] = [...a.ev, ...ev]
    const tipos = (yo: number | null): string[] => eventosPara(todos, yo).map((x) => x.tipo)
    expect(tipos(0)).toContain('mano_revelada')
    expect(tipos(1)).not.toContain('mano_revelada')
    const robada = (yo: number | null): unknown => eventosPara(todos, yo).find((x) => x.tipo === 'carta_levantada')
    expect(robada(0)).toMatchObject({ carta: { id: expect.any(Number) as number } })
    expect(robada(1)).toMatchObject({ carta: null })
    expect(robada(null)).toMatchObject({ carta: null })
    expect(vistaPara(conCarta, 0).turno.levantadas).toHaveLength(1)
    expect(vistaPara(conCarta, 1).turno.levantadas).toEqual([])
  })
  it('el estado sobrevive a guardarse como JSON', () => {
    const { estado } = crearPartida({ semilla: 9, jugadores: CASAS.slice(0, 3).map((casa) => ({ nombre: casa, casa, control: 'humano' })) })
    expect(JSON.parse(JSON.stringify(estado))).toEqual(estado)
  })
})
