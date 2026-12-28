import { describe, expect, it } from 'vitest'
import { CONFIG, IDS, NEUTRAL, type Estado } from '../src/index.ts'
import type { Nivel } from '../src/bots.ts'
import { jugar } from '../sim/partida.ts'

/** Lo que tiene que ser cierto después de cualquier acción. */
function invariantes(e: Estado): void {
  const cartas = [...e.mazo, ...e.descarte, ...e.jugadores.flatMap((j) => j.mano)].map((c) => c.id)
  if (cartas.length !== IDS.length || new Set(cartas).size !== IDS.length) throw new Error(`Hay ${cartas.length} cartas`)
  if ([...e.mazo, ...e.descarte].some((c) => c.usada)) throw new Error('Una carta volvió al mazo marcada como usada')
  for (const id of IDS) {
    const t = e.territorios[id]!
    // En el reparto, un país libre todavía no tiene tropas.
    if (!(Number.isInteger(t.tropas) && t.tropas >= (e.fase === 'eleccion' && t.dueno === NEUTRAL ? 0 : 1))) throw new Error(`${id} tiene ${t.tropas} tropas`)
    if (t.dueno !== NEUTRAL && !e.jugadores[t.dueno]!.vivo) throw new Error(`${id} es de un eliminado`)
  }
  for (const j of e.jugadores) {
    const c = j.comandante.territorio
    if (c !== null && e.territorios[c]!.dueno !== j.id) throw new Error(`Comandante de ${j.nombre} en territorio ajeno`)
    if (j.porUbicar < 0 || j.mano.length > CONFIG.manoMaxima) throw new Error(`${j.nombre} fuera de límites`)
  }
}

describe('partidas completas entre bots', () => {
  const completo = { terreno: true, tacticas: true, comandante: true }
  const mesas: [string, Nivel[], object][] = [
    ['2 picantes, de fábrica', ['picante', 'picante'], {}],
    ['2 picantes, reglas completas', ['picante', 'picante'], completo],
    ['2 tranquilos', ['tranquilo', 'tranquilo'], {}],
    ['4 mezclados, férrea', ['picante', 'tranquilo', 'picante', 'tranquilo'], { ...completo, defensaFerrea: true }],
    ['2 sin terreno', ['picante', 'picante'], { terreno: false }],
    ['6 picantes', Array<Nivel>(6).fill('picante'), {}],
    ['3 en partida corta', ['tranquilo', 'picante', 'tranquilo'], { partidaCorta: true }],
  ]
  it.each(mesas)('%s: terminan y nunca rompen las reglas', (_, niveles, opciones) => {
    for (let s = 1; s <= 12; s++) {
      const r = jugar(s * 31, niveles, opciones, invariantes)
      expect(r.trabada, `semilla ${s * 31}`).toBe(false)
      if ('partidaCorta' in opciones) expect(r.estado.ronda).toBeLessThanOrEqual(10)
    }
  })
  it('la misma semilla repite la partida entera', () => {
    expect(jugar(123, ['picante', 'tranquilo']).estado).toEqual(jugar(123, ['picante', 'tranquilo']).estado)
  })
  it('Picante le gana seguido a Tranquilo', () => {
    let gana = 0
    for (let s = 0; s < 60; s++) if (jugar(s, s % 2 ? ['picante', 'tranquilo'] : ['tranquilo', 'picante']).estado.resultado!.ganador === (s % 2 ? 0 : 1)) gana++
    expect(gana).toBeGreaterThan(36)
  })
})
