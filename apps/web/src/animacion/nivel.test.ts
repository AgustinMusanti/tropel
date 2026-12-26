import { crearPartida, IDS, IDS_OBJETIVOS, vistaPara, type Estado } from '@vendaval/engine'
import { expect, it } from 'vitest'
import { nivelDe } from './nivel.ts'

function mesa(mios: number): Estado {
  const { estado: e } = crearPartida({ semilla: 1, jugadores: [{ nombre: 'Agus', casa: 'brasa', control: 'humano' }, { nombre: 'Valen', casa: 'petrel', control: 'humano' }] })
  e.fase = 'refuerzos'
  IDS.forEach((id, i) => Object.assign(e.territorios[id]!, { dueno: i < mios ? 0 : 1, tropas: 9 }))
  return e
}
it('sigue la fase, y se tensa cuando alguien está cerca de Dominio', () => {
  expect(nivelDe(mesa(18))).toBe('calma')
  expect(nivelDe({ ...mesa(18), fase: 'eleccion' })).toBe('calma')
  expect(nivelDe({ ...mesa(18), fase: 'ataque' })).toBe('ataque')
  expect(nivelDe({ ...mesa(18), fase: 'fin' })).toBeNull()
  expect(nivelDe(mesa(26))).toBe('calma')
  expect(nivelDe(mesa(27))).toBe('tension')
})
it('no delata un objetivo secreto: suena igual con cualquiera, cumplido o no, y para todos', () => {
  for (const mios of [18, 25, 27]) {
    const oidos = IDS_OBJETIVOS.flatMap((id) => {
      const e = mesa(mios)
      e.jugadores[0]!.objetivo = id
      return [nivelDe(e), ...[0, 1, null].map((yo) => nivelDe(vistaPara(e, yo)))]
    })
    expect(new Set(oidos).size).toBe(1)
  }
})
