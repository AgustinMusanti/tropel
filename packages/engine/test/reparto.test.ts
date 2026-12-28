import { describe, expect, it } from 'vitest'
import {
  aplicar, CONFIG, crearPartida, cuantosTiene, decidir, elegibles, IDS, jugadorActivo, MAPA, motivoNoElegir, NEUTRAL, region, regionesDe,
  territoriosDe, vistaPara, type Estado, type Evento,
} from '../src/index.ts'
import { siguiente } from '../src/azar.ts'
import { CASAS, correr, de, motivo } from './ayuda.ts'

const A = 0, B = 1
const nueva = (n = 2, semilla = 1, comandante = false): Estado => crearPartida({
  semilla, opciones: { comandante }, jugadores: CASAS.slice(0, n).map((casa, i) => ({ nombre: ['Agus', 'Nico', 'Lola', 'Fede', 'Juana', 'Tito'][i]!, casa, control: 'picante' })),
}).estado
/** Los dos primeros en el orden 0, 1. */
const deA = (e = nueva()): Estado => ({ ...e, orden: [A, B] })
const elegir = (e: Estado, territorio: string) => correr(e, { tipo: 'elegir_pais', jugador: jugadorActivo(e), territorio })

describe('reparto por elección', () => {
  it('es el modo de fábrica y arranca con el mapa libre', () => {
    const e = nueva()
    expect(e.fase).toBe('eleccion')
    expect(IDS.every((id) => e.territorios[id]!.dueno === NEUTRAL && e.territorios[id]!.tropas === 0)).toBe(true)
    expect(motivo(e, { tipo: 'repartir_por_mi', jugador: A })).toBe('Primero se reparten los países.')
  })
  it.each([[2, 12, 13], [3, 10, 7], [4, 8, 5], [5, 6, 7], [6, 5, 7]])('con %i jugadores: %i países cada uno y %i neutrales', (n, cupo, neutrales) => {
    for (let s = 0; s < 25; s++) {
      let e = nueva(n, s, true)
      const az = { azar: s }, eventos: Evento[] = [], turnos: number[] = []
      while (e.fase === 'eleccion') {
        const yo = jugadorActivo(e)
        // Mitad de las veces eligen los bots y mitad cualquier cosa que valga: siempre tiene que haber algo.
        const libres = elegibles(e, yo)
        expect(libres.length).toBeGreaterThan(0)
        const territorio = s % 2 ? libres[Math.floor(siguiente(az) * libres.length)]! : (decidir(vistaPara(e, yo), yo, 'picante', () => siguiente(az)) as { territorio: string }).territorio
        turnos.push(yo)
        const p = aplicar(e, { tipo: 'elegir_pais', jugador: yo, territorio })
        e = p.estado
        eventos.push(...p.eventos)
        if (e.fase === 'eleccion') for (const j of e.jugadores) expect(regionesDe(e, j.id)).toEqual([])
      }
      expect(turnos).toEqual(Array.from({ length: n * cupo }, (_, i) => e.orden[i % n]))
      for (const j of e.jugadores) expect(cuantosTiene(e, j.id)).toBe(cupo)
      expect(cuantosTiene(e, NEUTRAL)).toBe(neutrales)
      expect(CONFIG.preparacion[n]!.neutrales).toBe(neutrales)
      for (const id of IDS) expect(e.territorios[id]!.tropas).toBe(e.territorios[id]!.dueno === NEUTRAL ? CONFIG.tropasNeutrales : 1)
      expect(de(eventos, 'neutrales_ubicados')[0]!.territorios).toEqual(territoriosDe(e, NEUTRAL))
      expect(e).toMatchObject({ fase: 'ubicacion', vuelta: 1, puesto: 0 })
      e.orden.forEach((id, i) => {
        const j = e.jugadores[id]!
        expect(j.porUbicar + j.reserva).toBe(CONFIG.preparacion[n]!.tropasExtra + i * CONFIG.compensacionPorPuesto[n]!)
        expect(j.porUbicar - j.reserva).toBeLessThanOrEqual(1)
        expect(e.territorios[j.comandante.territorio!]!.dueno).toBe(id)
      })
    }
  })
  it('nadie completa un continente eligiendo', () => {
    const e = deA(), ids = region('oceania').territorios
    for (const id of ids.slice(1)) e.territorios[id] = { dueno: A, tropas: 1, niebla: false, muralla: false, catapulta: false, castillo: false }
    expect(motivo(e, { tipo: 'elegir_pais', jugador: A, territorio: ids[0]! })).toBe('Con ese completás Oceanía. En el reparto no se puede.')
    expect(elegibles(e, A)).not.toContain(ids[0])
    expect(motivoNoElegir(e, B, ids[0]!)).toBeNull()
  })
  it('explica por qué no se puede, y cuenta cuántos van', () => {
    const e = deA()
    expect(motivo(e, { tipo: 'elegir_pais', jugador: B, territorio: 'brasil' })).toBe('Le toca elegir a Agus.')
    expect(motivo(e, { tipo: 'elegir_pais', jugador: A, territorio: 'nada' })).toContain('no existe')
    const x = elegir(e, 'brasil')
    expect(x.ev).toEqual([{ tipo: 'pais_elegido', jugador: A, territorio: 'brasil', van: 1, cupo: 12 }])
    expect(x.e.territorios.brasil).toMatchObject({ dueno: A, tropas: 1 })
    expect(motivo(x.e, { tipo: 'elegir_pais', jugador: B, territorio: 'brasil' })).toBe('Brasil ya es de Agus.')
    const y = elegir(x.e, 'chile').e
    expect(motivo(y, { tipo: 'elegir_pais', jugador: A, territorio: 'brasil' })).toBe('Brasil ya es tuyo.')
    expect(motivo({ ...y, fase: 'ataque' }, { tipo: 'elegir_pais', jugador: A, territorio: 'peru' })).toBe('El reparto ya terminó.')
  })
  it('se puede deshacer hasta que elige el siguiente', () => {
    const e = deA(), x = elegir(e, 'brasil').e
    expect(motivo(x, { tipo: 'deshacer', jugador: B })).toBe('No hay nada para deshacer.')
    const v = correr(x, { tipo: 'deshacer', jugador: A })
    expect(v.e).toEqual(e)
    expect(v.ev).toEqual([{ tipo: 'eleccion_deshecha', jugador: A, territorio: 'brasil' }])
    expect(motivo(elegir(x, 'chile').e, { tipo: 'deshacer', jugador: A })).toBe('No hay nada para deshacer.')
  })
  it('al azar respeta los mismos cupos y no regala continentes', () => {
    for (const n of [2, 3, 4, 5, 6]) for (let s = 0; s < 20; s++) {
      const { estado: e, eventos } = crearPartida({ semilla: s, opciones: { repartoAlAzar: true }, jugadores: CASAS.slice(0, n).map((casa) => ({ nombre: casa, casa, control: 'humano' })) })
      expect(e.fase).toBe('ubicacion')
      expect(eventos.map((x) => x.tipo)).toEqual(['partida_iniciada', 'terreno_cambio', 'neutrales_ubicados'])
      for (const j of e.jugadores) expect(cuantosTiene(e, j.id)).toBe(CONFIG.preparacion[n]!.territorios)
      expect(MAPA.regiones.some((r) => new Set(r.territorios.map((t) => e.territorios[t]!.dueno)).size === 1)).toBe(false)
    }
  })
})
