/**
 * Bots. Reciben una `Vista`, la misma que un jugador: no conocen manos ni objetivos ajenos.
 * Cada llamada devuelve una sola acción; no guardan nada entre jugadas.
 */
import { mejorCanje } from './cartas.ts'
import { pronosticoAtaque, probabilidadConquista, condicionesDe } from './combate.ts'
import { CONFIG } from './config.ts'
import { otraPunta, region, rutasDesde, territorio } from './mapa.ts'
import { avanceObjetivo, objetivo, progreso, type Objetivo } from './objetivos.ts'
import {
  alcanzables, cadenaPropia, cuantosTiene, debeCanjear, elegibles, motivoNoBono, motivoNoSabotear, objetivosDeAtaque, rutaAbierta, territoriosDe,
} from './tablero.ts'
import type { Accion, Carta, Tactica, Vista } from './tipos.ts'

export type Nivel = 'tranquilo' | 'picante'
interface Caracter { umbral: number; pesoObjetivo: number; maxConquistas: number; ruido: number; reserva: number }
const CARACTER: Record<Nivel, Caracter> = {
  tranquilo: { umbral: 0.76, pesoObjetivo: 14, maxConquistas: 3, ruido: 1.6, reserva: 0.5 },
  picante: { umbral: 0.6, pesoObjetivo: 34, maxConquistas: 99, ruido: 0.25, reserva: 0 },
}

interface Mirada { v: Vista; yo: number; c: Caracter; obj: Objetivo; base: number; rnd: () => number }
interface Plan { desde: string; hacia: string; p: number; puntaje: number }

const tropas = (v: Vista, id: string): number => v.territorios[id]!.tropas
const enemigosDe = (v: Vista, yo: number, id: string): string[] =>
  alcanzables(v, yo, id).filter((x) => v.territorios[x]!.dueno !== yo)
/** Tropas rivales (no neutrales) que podrían atacar este territorio. */
const amenaza = (v: Vista, yo: number, id: string): number =>
  alcanzables(v, yo, id).reduce((s, x) => {
    const t = v.territorios[x]!
    return s + (t.dueno !== yo && t.dueno >= 0 ? t.tropas - 1 : 0)
  }, 0)

/** Cuánto vale quedarse con un territorio ajeno. */
function valor(m: Mirada, id: string): number {
  const { v, yo } = m
  const dueno = v.territorios[id]!.dueno
  const r = region(territorio(id).region)
  const mios = r.territorios.filter((x) => v.territorios[x]!.dueno === yo).length
  const tam = r.territorios.length
  let s = 1 + (mios + 1 === tam ? r.bono * 1.5 : (mios / tam) * r.bono * 0.5)
  s += m.c.pesoObjetivo * (progreso(avanceObjetivo(v, yo, m.obj, id)) - m.base)
  if (dueno >= 0) {
    s += 0.5
    if (r.territorios.every((x) => v.territorios[x]!.dueno === dueno)) s += r.bono * 1.2
    // Frenar a quien está por ganar por dominio, que es público.
    s += Math.max(0, cuantosTiene(v, dueno) - (CONFIG.dominio[v.jugadores.length]! - 5)) * 0.8
    if (v.jugadores[dueno]!.comandante.territorio === id) s += 1
  }
  return s + m.rnd() * m.c.ruido
}

function planes(m: Mirada, extra = 0): Plan[] {
  const { v, yo } = m
  const res: Plan[] = []
  const valores = new Map<string, number>()
  for (const desde of territoriosDe(v, yo)) {
    const n = tropas(v, desde) + extra
    if (n < 2) continue
    for (const hacia of enemigosDe(v, yo, desde)) {
      if (v.territorios[hacia]!.niebla) continue
      const val = valores.get(hacia) ?? valor(m, hacia)
      valores.set(hacia, val)
      const p = extra
        ? probabilidadConquista(n, tropas(v, hacia), condicionesDe(v, desde, hacia))
        : pronosticoAtaque(v, desde, hacia, 1, true)
      res.push({ desde, hacia, p, puntaje: val * p - (1 - p) * 2 })
    }
  }
  return res.sort((a, b) => b.puntaje - a.puntaje)
}

export function decidir(v: Vista, yo: number, nivel: Nivel, rnd: () => number): Accion {
  const j = v.jugadores[yo]!
  const obj = objetivo(j.objetivo!, v.jugadores.length)
  const m: Mirada = { v, yo, c: CARACTER[nivel], obj, base: progreso(avanceObjetivo(v, yo, obj)), rnd }
  const mano = j.mano!

  if (v.fase === 'eleccion') return { tipo: 'elegir_pais', jugador: yo, territorio: elegir(m) }
  if (v.fase === 'ubicacion') {
    if (j.porUbicar === 0) return { tipo: 'confirmar_ubicacion', jugador: yo }
    return nivel === 'tranquilo' ? { tipo: 'repartir_por_mi', jugador: yo } : reforzar(m, j.porUbicar)
  }
  const p = v.turno.pendiente
  if (p?.tipo === 'relanzar') {
    return { tipo: 'relanzar', jugador: yo, usar: Math.min(...p.dadosAtaque) <= 3 }
  }
  if (p?.tipo === 'ocupar') {
    const atras = amenaza(v, yo, p.desde), adelante = amenaza(v, yo, p.hacia)
    const queda = enemigosDe(v, yo, p.desde).length === 0
    const parte = queda ? 1 : nivel === 'picante' ? Math.max(0.6, adelante / (atras + adelante + 1)) : 0.5
    const n = Math.max(1, Math.min(p.maximo, Math.round(p.maximo * parte)))
    return { tipo: 'ocupar', jugador: yo, tropas: n, comandante: n > p.maximo / 2 }
  }

  const bono = mano.find((c) => motivoNoBono(v, yo, c) === null)
  if (v.fase === 'carta') {
    if (bono) return { tipo: 'usar_bono', jugador: yo, carta: bono.id }
    return v.turno.levantadas.length ? { tipo: 'terminar_turno', jugador: yo } : { tipo: 'levantar_carta', jugador: yo }
  }

  if (v.fase === 'refuerzos') {
    if (bono) return { tipo: 'usar_bono', jugador: yo, carta: bono.id }
    const trio = mejorCanje(mano, v.canjes)
    if (trio && (nivel === 'picante' || debeCanjear(v, mano.length))) return { tipo: 'canjear', jugador: yo, cartas: trio.map((c) => c.id) }
    const t = tactica(m, mano)
    if (t) return t
    return j.porUbicar ? reforzar(m, j.porUbicar) : { tipo: 'terminar_refuerzos', jugador: yo }
  }

  if (v.fase === 'ataque') {
    const gano = m.base >= 1 || cuantosTiene(v, yo) >= CONFIG.dominio[v.jugadores.length]!
    if (gano) return { tipo: 'terminar_turno', jugador: yo }
    const t = tactica(m, mano)
    if (t) return t
    if (v.turno.conquistas < m.c.maxConquistas) {
      const umbral = m.c.umbral - (v.turno.conquistas === 0 ? 0.12 : 0)
      const plan = planes(m).find((x) => x.p >= umbral && x.puntaje > 0)
      if (plan) {
        return {
          tipo: 'atacar', jugador: yo, desde: plan.desde, hacia: plan.hacia, modo: 'a_fondo', usarComandante: true,
          hastaQuedar: nivel === 'tranquilo' && tropas(v, plan.desde) > 4 ? 2 : 1,
        }
      }
    }
    return { tipo: 'terminar_ataque', jugador: yo }
  }

  const t = tactica(m, mano)
  if (t) return t
  return reagrupar(m) ?? { tipo: 'terminar_turno', jugador: yo }
}

/** Vecinos por tierra o por mar, sople lo que sople: en el reparto se piensa la partida entera. */
const alrededor = (id: string): string[] => [...territorio(id).vecinos, ...rutasDesde(id).map((r) => otraPunta(r, id))]
/** Entradas de un continente: cuantas menos, más fácil de sostener. */
const entradas = (r: string): number => new Set(region(r).territorios.filter((id) => alrededor(id).some((x) => territorio(x).region !== r))).size

function elegir(m: Mirada): string {
  const { v, yo } = m
  const puntaje = (id: string): number => {
    const r = region(territorio(id).region), tam = r.territorios.length
    const de = (j: number): number => r.territorios.filter((x) => v.territorios[x]!.dueno === j).length
    const mios = de(yo), rival = Math.max(...v.jugadores.map((j) => (j.id === yo ? 0 : de(j.id))))
    const cerca = alrededor(id).filter((x) => v.territorios[x]!.dueno === yo).length
    // Un continente sirve si es defendible y todavía no lo tiene tomado otro.
    const continente = (r.bono / tam) * (1 + (3 * mios) / tam) * (4 / (2 + entradas(r.id))) * (1 - rival / tam)
    const bloqueo = mios === 0 && rival >= tam - 2 ? r.bono * 0.35 : 0
    const meta = m.c.pesoObjetivo * (progreso(avanceObjetivo(v, yo, m.obj, id)) - m.base)
    return continente * 2 + bloqueo + Math.min(3, cerca) * 0.7 + meta + m.rnd() * m.c.ruido
  }
  return elegibles(v, yo).map((id) => [id, puntaje(id)] as const).reduce((a, b) => (b[1] > a[1] ? b : a))[0]
}

function reforzar(m: Mirada, n: number): Accion {
  const { v, yo } = m
  const poner = (territorio: string, cantidad: number): Accion => ({ tipo: 'ubicar', jugador: yo, territorio, cantidad })
  // Objetivos de guarnición: completar los que están cerca de llegar.
  for (const c of m.obj.condiciones)
    if (c.tipo === 'guarnicion' && cuantosTiene(v, yo) >= c.cantidad * 0.9) {
      const flojos = territoriosDe(v, yo).filter((id) => tropas(v, id) < c.tropas).sort((a, b) => tropas(v, b) - tropas(v, a))
      if (flojos.length) return poner(flojos[0]!, Math.min(n, c.tropas - tropas(v, flojos[0]!)))
    }
  if (m.rnd() >= m.c.reserva) {
    const plan = planes(m, n)[0]
    if (plan) {
      // Lo justo para atacar con ventaja; lo que sobre se vuelve a evaluar.
      let k = 1
      const cond = condicionesDe(v, plan.desde, plan.hacia)
      while (k < n && probabilidadConquista(tropas(v, plan.desde) + k, tropas(v, plan.hacia), cond) < 0.88) k++
      return poner(plan.desde, Math.min(n, k + 1))
    }
  }
  const propios = territoriosDe(v, yo)
  const flojo = propios.reduce((a, b) => (amenaza(v, yo, b) / tropas(v, b) > amenaza(v, yo, a) / tropas(v, a) ? b : a))
  return poner(flojo, Math.ceil(n / 2))
}

function tactica(m: Mirada, mano: readonly Carta[]): Accion | null {
  const { v, yo } = m
  if (!v.opciones.tacticas || v.turno.tacticaJugada || !mano.length) return null
  const tiene = (t: Tactica): Carta | undefined => mano.find((c) => c.tactica === t)
  const jugar = (c: Carta, extra: { territorio?: string; ruta?: string; rival?: number } = {}): Accion =>
    ({ tipo: 'jugar_tactica', jugador: yo, carta: c.id, ...extra })

  if (v.fase === 'refuerzos') {
    const leva = tiene('leva')
    if (leva) {
      const plan = planes(m, 3)[0]
      if (plan) return jugar(leva, { territorio: plan.desde })
    }
    const espia = tiene('espia')
    if (espia && mano.length >= 4) {
      const rival = v.jugadores.filter((x) => x.vivo && x.id !== yo).sort((a, b) => b.cantidadCartas - a.cantidadCartas)[0]
      if (rival) return jugar(espia, { rival: rival.id })
    }
    return null
  }
  if (v.fase === 'ataque') {
    const plan = planes(m)[0]
    const sab = tiene('sabotaje')
    if (sab && plan && tropas(v, plan.hacia) >= 3 && motivoNoSabotear(v, yo, plan.hacia) === null) return jugar(sab, { territorio: plan.hacia })
    const moral = tiene('moral_alta')
    if (moral && plan && plan.p > 0.35 && plan.p < 0.85 && tropas(v, plan.desde) >= 4) return jugar(moral)
    const paso = tiene('paso_secreto')
    if (paso)
      for (const desde of territoriosDe(v, yo)) {
        if (tropas(v, desde) < 4) continue
        for (const r of rutasDesde(desde)) {
          const hacia = r.entre[0] === desde ? r.entre[1] : r.entre[0]
          const d = v.territorios[hacia]!
          if (rutaAbierta(v, r, yo) || d.dueno === yo || d.niebla) continue
          if (probabilidadConquista(tropas(v, desde), d.tropas, condicionesDe(v, desde, hacia)) > 0.7 && valor(m, hacia) > 2.5)
            return jugar(paso, { ruta: r.id })
        }
      }
    return null
  }
  const defensa = tiene('niebla') ?? tiene('muralla')
  if (defensa) {
    const id = territoriosDe(v, yo).reduce((a, b) => (amenaza(v, yo, b) > amenaza(v, yo, a) ? b : a))
    if (amenaza(v, yo, id) > 3) return jugar(defensa, { territorio: id })
  }
  const doble = tiene('doble_marcha')
  if (doble && v.turno.reagrupesRestantes === 0 && reagrupar({ ...m, v: { ...v, turno: { ...v.turno, reagrupesRestantes: 1 } } })) return jugar(doble)
  return null
}

/** Lleva la pila más grande del interior hacia la frontera más exigida. */
function reagrupar(m: Mirada): Accion | null {
  const { v, yo } = m
  if (v.turno.reagrupesRestantes < 1) return null
  const interior = territoriosDe(v, yo)
    .filter((id) => tropas(v, id) > 1 && objetivosDeAtaque(v, yo, id).length === 0 && amenaza(v, yo, id) === 0)
    .sort((a, b) => tropas(v, b) - tropas(v, a))
  const piso = m.obj.condiciones.reduce((s, c) => (c.tipo === 'guarnicion' ? c.tropas : s), 1)
  for (const desde of interior) {
    const n = tropas(v, desde) - piso
    if (n < 1) continue
    const destinos = [...cadenaPropia(v, yo, desde)].filter((id) => enemigosDe(v, yo, id).length > 0)
    if (!destinos.length) continue
    const hacia = destinos.reduce((a, b) => (amenaza(v, yo, b) - tropas(v, b) > amenaza(v, yo, a) - tropas(v, a) ? b : a))
    return { tipo: 'reagrupar', jugador: yo, desde, hacia, tropas: n, comandante: true }
  }
  return null
}
