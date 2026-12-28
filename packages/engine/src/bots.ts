/**
 * Bots. Reciben una `Vista`, la misma que un jugador: no conocen manos ni objetivos ajenos.
 * Cada llamada devuelve una sola acción; no guardan nada entre jugadas.
 */
import {
  companeroDe, dominioDe, metaDominio, motivoNoDarCarta, motivoNoProponer, motivoNoRomper, otraParte, pactoDe, pactoEntre, propuestasPara, sonCompaneros,
} from './alianzas.ts'
import { mejorCanje } from './cartas.ts'
import { pronosticoAtaque, probabilidadConquista, condicionesDe } from './combate.ts'
import { CONFIG } from './config.ts'
import { region, rutasDesde, territorio } from './mapa.ts'
import { avanceObjetivo, objetivo, progreso, type Objetivo } from './objetivos.ts'
import { aTiro, blancosDe, catapultasListas, motivoNoDisparar, obrasDe } from './obras.ts'
import {
  alcanzables, cadenaPropia, cuantosTiene, debeCanjear, elegibles, motivoNoBono, motivoNoPasoSecreto, motivoNoSabotear, objetivosDeAtaque, territoriosDe,
} from './tablero.ts'
import type { Accion, Carta, Obra, Tactica, Vista } from './tipos.ts'

export type Nivel = 'tranquilo' | 'picante'
type Caracter = (typeof CONFIG.bots.niveles)[Nivel]
type Manera = typeof CONFIG.bots.parejo

/** `obj`: null en equipos, donde solo cuenta el Dominio conjunto. */
interface Mirada { v: Vista; yo: number; c: Caracter; est: Manera; obj: Objetivo | null; base: number; rnd: () => number }
interface Plan { desde: string; hacia: string; p: number; puntaje: number }

/** Propio, del compañero o de alguien con quien hay un pacto: no se ataca ni preocupa. */
const enPaz = (v: Vista, yo: number, dueno: number): boolean => dueno === yo || (dueno >= 0 && (sonCompaneros(v, yo, dueno) || pactoEntre(v, yo, dueno) !== null))
const avanzado = (v: Vista, yo: number, obj: Objetivo | null, suponiendo?: string): number =>
  obj ? progreso(avanceObjetivo(v, yo, obj, suponiendo)) : Math.min(1, dominioDe(v, yo, suponiendo) / metaDominio(v))
const tropas = (v: Vista, id: string): number => v.territorios[id]!.tropas
const enemigosDe = (v: Vista, yo: number, id: string): string[] =>
  alcanzables(id).filter((x) => !enPaz(v, yo, v.territorios[x]!.dueno))
/** Tropas rivales (no neutrales) que podrían atacar este territorio. */
const amenaza = (v: Vista, yo: number, id: string): number =>
  alcanzables(id).reduce((s, x) => {
    const t = v.territorios[x]!
    return s + (t.dueno >= 0 && !enPaz(v, yo, t.dueno) ? t.tropas - 1 : 0)
  }, 0)

/** Cuánto vale quedarse con un territorio ajeno. */
function valor(m: Mirada, id: string): number {
  const { v, yo } = m
  const dueno = v.territorios[id]!.dueno
  const r = region(territorio(id).region)
  const mios = r.territorios.filter((x) => v.territorios[x]!.dueno === yo).length
  const tam = r.territorios.length
  // Con un país del compañero adentro, ese continente no se completa.
  const cerrado = r.territorios.some((x) => sonCompaneros(v, yo, v.territorios[x]!.dueno))
  let s = 1 + (cerrado ? 0 : mios + 1 === tam ? r.bono * 1.5 : (mios / tam) * r.bono * 0.5)
  s += m.c.pesoObjetivo * (avanzado(v, yo, m.obj, id) - m.base)
  s += m.est.flojos * Math.max(0, 3 - v.territorios[id]!.tropas) / 2
  if (dueno >= 0) {
    s += 0.5 + m.est.rivales
    // A quien le quedan uno o dos países, un oportunista lo termina.
    if (cuantosTiene(v, dueno) <= 2) s += m.est.flojos
    if (r.territorios.every((x) => v.territorios[x]!.dueno === dueno)) s += r.bono * 1.2
    // Frenar a quien está por ganar por dominio, que es público.
    s += Math.max(0, dominioDe(v, dueno) - (metaDominio(v) - 5)) * 0.8
    if (v.jugadores[dueno]!.comandante.territorio === id) s += 1
    if (v.territorios[id]!.catapulta) s += 1.5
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
  const obj = j.objetivo ? objetivo(j.objetivo, v.jugadores.length) : null
  const m: Mirada = { v, yo, c: CONFIG.bots.niveles[nivel], est: j.estilo ? CONFIG.bots.estilos[j.estilo] : CONFIG.bots.parejo, obj, base: avanzado(v, yo, obj), rnd }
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
    const n = Math.max(1, Math.min(p.maximo, Math.round(p.maximo * (queda ? 1 : Math.min(1, parte * m.est.avance)))))
    return { tipo: 'ocupar', jugador: yo, tropas: n, comandante: n > p.maximo / 2 }
  }

  const bono = mano.find((c) => motivoNoBono(v, yo, c) === null)
  if (v.fase === 'carta') {
    if (bono) return { tipo: 'usar_bono', jugador: yo, carta: bono.id }
    return v.turno.levantadas.length ? { tipo: 'terminar_turno', jugador: yo } : { tipo: 'levantar_carta', jugador: yo }
  }

  const trato = pactar(m)
  if (trato) return trato

  if (v.fase === 'refuerzos') {
    if (bono) return { tipo: 'usar_bono', jugador: yo, carta: bono.id }
    const trio = mejorCanje(mano, v.canjes)
    if (trio && (nivel === 'picante' || debeCanjear(v, mano.length))) return { tipo: 'canjear', jugador: yo, cartas: trio.map((c) => c.id) }
    const regalo = darCarta(m, mano)
    if (regalo) return regalo
    const t = tactica(m, mano)
    if (t) return t
    const obra = construir(m, j.porUbicar)
    if (obra) return obra
    if (j.porUbicar) return reforzar(m, j.porUbicar)
    return proponer(m) ?? { tipo: 'terminar_refuerzos', jugador: yo }
  }

  if (v.fase === 'ataque') {
    const gano = m.base >= 1 || dominioDe(v, yo) >= metaDominio(v)
    if (gano) return { tipo: 'terminar_turno', jugador: yo }
    const t = tactica(m, mano)
    if (t) return t
    const tiro = disparar(m)
    if (tiro) return tiro
    if (v.turno.conquistas < m.c.maxConquistas) {
      const umbral = m.c.umbral + m.est.umbral - (v.turno.conquistas === 0 ? 0.12 : 0)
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
  return apoyar(m, m.est.apoyo) ?? reagrupar(m) ?? apoyar(m, -99) ?? { tipo: 'terminar_turno', jugador: yo }
}

/** Entradas de un continente: cuantas menos, más fácil de sostener. */
const entradas = (r: string): number => new Set(region(r).territorios.filter((id) => alcanzables(id).some((x) => territorio(x).region !== r))).size

function elegir(m: Mirada): string {
  const { v, yo } = m
  const puntaje = (id: string): number => {
    const r = region(territorio(id).region), tam = r.territorios.length
    const de = (j: number): number => r.territorios.filter((x) => v.territorios[x]!.dueno === j).length
    const mios = de(yo), rival = Math.max(...v.jugadores.map((j) => (j.id === yo ? 0 : de(j.id))))
    const cerca = alcanzables(id).filter((x) => v.territorios[x]!.dueno === yo).length
    // Un continente sirve si es defendible y todavía no lo tiene tomado otro.
    const continente = (r.bono / tam) * (1 + (3 * mios) / tam) * (4 / (2 + entradas(r.id))) * (1 - rival / tam)
    const bloqueo = mios === 0 && rival >= tam - 2 ? r.bono * 0.35 : 0
    const meta = m.c.pesoObjetivo * (avanzado(v, yo, m.obj, id) - m.base)
    return continente * 2 + bloqueo + Math.min(3, cerca) * 0.7 + meta + m.rnd() * m.c.ruido
  }
  return elegibles(v, yo).map((id) => [id, puntaje(id)] as const).reduce((a, b) => (b[1] > a[1] ? b : a))[0]
}

function reforzar(m: Mirada, n: number): Accion {
  const { v, yo } = m
  const poner = (territorio: string, cantidad: number): Accion => ({ tipo: 'ubicar', jugador: yo, territorio, cantidad })
  // Objetivos de guarnición: completar los que están cerca de llegar.
  for (const c of m.obj?.condiciones ?? [])
    if (c.tipo === 'guarnicion' && cuantosTiene(v, yo) >= c.cantidad * 0.9) {
      const flojos = territoriosDe(v, yo).filter((id) => tropas(v, id) < c.tropas).sort((a, b) => tropas(v, b) - tropas(v, a))
      if (flojos.length) return poner(flojos[0]!, Math.min(n, c.tropas - tropas(v, flojos[0]!)))
    }
  if (m.rnd() >= m.c.reserva + m.est.reserva) {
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

/**
 * Qué levantar y dónde, si conviene. Elige el lugar sin azar: a veces primero hay que llevar tropas ahí y la
 * próxima llamada tiene que llegar a lo mismo.
 */
function construir(m: Mirada, n: number): Accion | null {
  const { v, yo } = m
  if (!v.opciones.obras) return null
  const propios = territoriosDe(v, yo)
  // Con el objetivo al alcance, cada tropa va a cumplirlo.
  if (m.base > 0.85) return null
  const hacer = (obra: Obra, puntaje: (id: string) => number, quedan: number): Accion | null => {
    const { costo, porJugador } = CONFIG.obras[obra]
    // Con los refuerzos justos conviene atacar: gastarlos en una obra hace perder el ritmo.
    if (n <= costo) return null
    if (obrasDe(v, yo, obra).length >= porJugador) return null
    let mejor: string | null = null, p = 0
    for (const id of propios) {
      if (v.territorios[id]![obra] || tropas(v, id) + n < costo + quedan) continue
      const x = puntaje(id)
      if (x > p) { p = x; mejor = id }
    }
    if (!mejor) return null
    const faltan = costo + quedan - tropas(v, mejor)
    return faltan > 0 ? { tipo: 'ubicar', jugador: yo, territorio: mejor, cantidad: faltan } : { tipo: 'construir', jugador: yo, territorio: mejor, obra }
  }
  const rival = (id: string): boolean => !enPaz(v, yo, v.territorios[id]!.dueno)
  // Catapulta: donde tenga a varios vecinos a quienes tirarles y no sea fácil de quitar.
  const catapulta = hacer('catapulta', (id) => {
    const blancos = aTiro(id).filter((x) => rival(x) && tropas(v, x) > 2 && alcanzables(x).some((y) => !rival(y))).length
    return blancos >= m.est.catapulta ? blancos - Math.max(0, amenaza(v, yo, id) - 3) : 0
  }, 2)
  if (catapulta) return catapulta
  // Castillo: en la puerta de un continente propio, o en el país más buscado si la amenaza es grande.
  return hacer('castillo', (id) => {
    const r = region(territorio(id).region), a = amenaza(v, yo, id)
    const cerrado = r.territorios.every((x) => v.territorios[x]!.dueno === yo)
    return a < 3 ? 0 : a >= m.est.castillo || cerrado ? a + (cerrado ? r.bono * 3 : 0) : 0
  }, 2)
}

/** Un tiro que ablande el próximo ataque; si no hay ninguno, al rival más cargado de los que amenazan. */
function disparar(m: Mirada): Accion | null {
  const { v, yo } = m
  if (!v.opciones.obras) return null
  const listas = catapultasListas(v, yo)
  if (!listas.length) return null
  const tiro = (hacia: string): Accion | null => {
    const desde = listas.find((id) => blancosDe(v, yo, id).includes(hacia))
    if (!desde) return null
    const d = v.territorios[hacia]!, tropasNo = motivoNoDisparar(v, yo, desde, hacia, 'tropas')
    // Al castillo, si sacarlo baja más la defensa que sacar tropas.
    const fuerza = (n: number, castillo: boolean): number => probabilidadConquista(9, n, { ...condicionesDe(v, desde, hacia), castillo })
    const alCastillo = d.castillo && (tropasNo !== null || fuerza(d.tropas, false) > fuerza(Math.max(1, d.tropas - CONFIG.obras.catapulta.bajas), true))
    return { tipo: 'disparar', jugador: yo, desde, hacia, blanco: alCastillo ? 'castillo' : 'tropas' }
  }
  for (const x of planes(m).slice(0, 6)) if (x.puntaje > 0) { const a = tiro(x.hacia); if (a) return a }
  const resto = [...new Set(listas.flatMap((id) => blancosDe(v, yo, id)))]
  const peso = (id: string): number => tropas(v, id) + (v.territorios[id]!.dueno >= 0 ? 4 : 0) + (alcanzables(id).some((x) => v.territorios[x]!.dueno === yo) ? 4 : 0)
  return tiro(resto.reduce((a, b) => (peso(b) > peso(a) ? b : a)))
}

function tactica(m: Mirada, mano: readonly Carta[]): Accion | null {
  const { v, yo } = m
  if (!v.opciones.tacticas || v.turno.tacticaJugada || !mano.length) return null
  const tiene = (t: Tactica): Carta | undefined => mano.find((c) => c.tactica === t)
  const jugar = (c: Carta, extra: { territorio?: string; rival?: number } = {}): Accion =>
    ({ tipo: 'jugar_tactica', jugador: yo, carta: c.id, ...extra })

  if (v.fase === 'refuerzos') {
    const leva = tiene('leva')
    if (leva) {
      const plan = planes(m, 3)[0]
      if (plan) return jugar(leva, { territorio: plan.desde })
    }
    const espia = tiene('espia')
    if (espia && mano.length >= 4) {
      const rival = v.jugadores.filter((x) => x.vivo && !enPaz(v, yo, x.id)).sort((a, b) => b.cantidadCartas - a.cantidadCartas)[0]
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
    // Vale la pena si con el paso el mejor ataque por mar pasa a ser el mejor de todos.
    if (paso && motivoNoPasoSecreto(v) === null) {
      const con = planes({ ...m, v: { ...v, turno: { ...v.turno, pasoSecreto: true } } }).find((x) => x.p > 0.6)
      if (con && tropas(v, con.desde) > CONFIG.terreno.dadosFrenado + 1 && rutasDesde(con.desde).some((r) => r.entre.includes(con.hacia))) return jugar(paso)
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
  const piso = (m.obj?.condiciones ?? []).reduce((s, c) => (c.tipo === 'guarnicion' ? c.tropas : s), 1)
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

// ---------- Con el compañero ----------

/** Lo que sobra va al vecino del compañero que esté más apretado. `minimo`: desde cuántas tropas en contra vale la pena. */
function apoyar(m: Mirada, minimo: number): Accion | null {
  const { v, yo } = m, c = companeroDe(v, yo)
  if (c === null || v.turno.reagrupesRestantes < 1) return null
  let mejor: Accion | null = null, urge = minimo - 1
  for (const desde of territoriosDe(v, yo)) {
    const sobran = tropas(v, desde) - 1 - amenaza(v, yo, desde)
    if (sobran < 1) continue
    for (const hacia of alcanzables(desde)) {
      if (v.territorios[hacia]!.dueno !== c) continue
      const contra = amenaza(v, c, hacia), falta = contra - tropas(v, hacia)
      if (contra > 0 && falta > urge) { urge = falta; mejor = { tipo: 'reagrupar', jugador: yo, desde, hacia, tropas: sobran, comandante: false } }
    }
  }
  return mejor
}

/** La carta que al compañero le sirve ya: por el país, que es suyo, o porque le completa el canje. */
function darCarta(m: Mirada, mano: readonly Carta[]): Accion | null {
  const { v, yo } = m, c = companeroDe(v, yo)
  if (c === null || motivoNoDarCarta(v, yo) !== null || mejorCanje(mano, v.canjes)) return null
  const suya = v.jugadores[c]!.mano ?? [], junta = mejorCanje(suya, v.canjes) !== null
  const sirve = mano.find((x) => !junta && mejorCanje([...suya, x], v.canjes)) ?? mano.find((x) => !x.usada && v.territorios[x.pais]!.dueno === c)
  return sirve ? { tipo: 'dar_carta', jugador: yo, carta: sirve.id } : null
}

// ---------- Pactos ----------

/** Tropas de ese rival pegadas a países propios. */
function roce(v: Vista, yo: number, rival: number): number {
  const suyos = new Set(territoriosDe(v, yo).flatMap((id) => alcanzables(id).filter((x) => v.territorios[x]!.dueno === rival)))
  return [...suyos].reduce((s, id) => s + tropas(v, id), 0)
}
/** Países de ese rival que hoy caerían casi seguro. */
const servidos = (v: Vista, yo: number, rival: number): number => {
  const caen = territoriosDe(v, yo).filter((id) => tropas(v, id) > 3).flatMap((id) => alcanzables(id).filter((x) => v.territorios[x]!.dueno === rival && tropas(v, id) >= tropas(v, x) * 2 + 2))
  return new Set(caen).size
}
const porGanar = (v: Vista, j: number): boolean => cuantosTiene(v, j) >= metaDominio(v) - 4

/** Lo primero del turno: contestar lo que le propusieron, y romper si el pacto le deja la partida servida al otro. */
function pactar(m: Mirada): Accion | null {
  const { v, yo } = m
  const [p] = propuestasPara(v, yo)
  if (p) {
    // Conviene con quien molesta y no está por ganar.
    const acepta = !porGanar(v, p.de) && !porGanar(v, yo) && roce(v, yo, p.de) > 0 && m.rnd() < m.est.acepta
    return { tipo: 'responder_pacto', jugador: yo, rival: p.de, acepta }
  }
  const mio = pactoDe(v, yo)
  if (!mio || motivoNoRomper(v, yo) !== null) return null
  const otro = otraParte(mio, yo)
  // Solo se piensa al empezar: después de reforzar parecería siempre un buen momento.
  const conviene = m.est.rompe > 0 && v.fase === 'refuerzos' && v.jugadores[yo]!.porUbicar > 0 && servidos(v, yo, otro) >= 2 && m.rnd() < m.est.rompe
  return porGanar(v, otro) || conviene ? { tipo: 'romper_pacto', jugador: yo } : null
}
/** Al vecino que más aprieta. Se piensa una sola vez, con las tropas ya puestas. */
function proponer(m: Mirada): Accion | null {
  const { v, yo } = m
  if (porGanar(v, yo) || m.rnd() > m.est.propone) return null
  const rivales = v.jugadores.filter((j) => !porGanar(v, j.id) && motivoNoProponer(v, yo, j.id) === null).map((j) => ({ id: j.id, r: roce(v, yo, j.id) })).filter((x) => x.r >= 4)
  return rivales.length ? { tipo: 'proponer_pacto', jugador: yo, rival: rivales.reduce((a, b) => (b.r > a.r ? b : a)).id } : null
}
