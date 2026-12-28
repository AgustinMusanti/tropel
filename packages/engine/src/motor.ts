import { dado, entero, mezclar, siguiente } from './azar.ts'
import {
  companeroDe, dominioDe, equipoDe, hayPactos, metaDominio, motivoNoDarCarta, motivoNoProponer, motivoNoResponder, motivoNoRomper, otraParte, pactoDe, sonCompaneros,
} from './alianzas.ts'
import { crearMazo, INFO_TACTICA, mejorCanje, valorCanje } from './cartas.ts'
import {
  comparar, condicionesDe, convieneRelanzar, dadosDeLaDefensa, dadosDelAtaque, relanzarMenor,
} from './combate.ts'
import { CONFIG } from './config.ts'
import { existe, IDS, MAPA, nombre, territorio } from './mapa.ts'
import { motivoNoConstruir, motivoNoDisparar, OBRAS, obrasDe } from './obras.ts'
import { sortearTerreno } from './terreno.ts'
import { cumpleObjetivo, IDS_OBJETIVOS, objetivo } from './objetivos.ts'
import {
  alcanzables, conexion, cuantosTiene, elegibles, jugadorActivo, cupoDe, debeCanjear, motivoNoAtacar, motivoNoBono, motivoNoElegir, motivoNoPasoSecreto, motivoNoReagrupar,
  motivoNoSabotear, puntosDe, refuerzosDe, regionCompleta, territoriosDe,
} from './tablero.ts'
import {
  NEUTRAL, VERSION, type Accion, type Carta, type Casa, type Control, type Estado, type Estilo, type Evento, type Jugador,
  type MotivoVictoria, type Opciones, type Pacto, type Turno,
} from './tipos.ts'

/** La acción no respeta las reglas. El mensaje está escrito para mostrárselo al jugador. */
export class AccionInvalida extends Error {
  override name = 'AccionInvalida'
}
function exigir(ok: unknown, mensaje: string): asserts ok {
  if (!ok) throw new AccionInvalida(mensaje)
}
const permitir = (motivo: string | null): void => exigir(motivo === null, motivo ?? '')
const esCantidad = (n: unknown, max: number, min = 1): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max

export interface ConfigPartida {
  semilla: number
  jugadores: { nombre: string; casa: Casa; control: Control; estilo?: Estilo | null; /** 0 o 1: hace falta en 2 contra 2. */ equipo?: number | null }[]
  opciones?: Partial<Opciones>
}
export interface Paso { estado: Estado; eventos: Evento[] }

const turnoNuevo = (): Turno => ({
  conquistas: 0, tacticaJugada: false, reagrupesRestantes: 1, pasoSecreto: false, moralAlta: 'no',
  relanceUsado: false, disparos: [], cartaDada: false, combate: null, pendiente: null, levantadas: [], espia: null,
})

export function crearPartida(cfg: ConfigPartida): Paso {
  const n = cfg.jugadores.length
  const prep = CONFIG.preparacion[n]
  exigir(prep, `Se juega de ${CONFIG.jugadoresMin} a ${CONFIG.jugadoresMax}.`)
  exigir(new Set(cfg.jugadores.map((j) => j.casa)).size === n, 'Cada jugador necesita una casa distinta.')
  const az = { azar: cfg.semilla | 0 }
  const opciones: Opciones = { ...CONFIG.opciones, ...cfg.opciones }
  if (opciones.equipos) exigir(n === CONFIG.equipos.jugadores && [0, 1].every((q) => cfg.jugadores.filter((j) => j.equipo === q).length === 2), 'En 2 contra 2 hacen falta cuatro jugadores, dos por equipo.')
  let orden = mezclar(az, cfg.jugadores.map((_, i) => i))
  // Un turno de cada equipo, empezando por el que salió sorteado.
  if (opciones.equipos) {
    const de = (q: number): number[] => orden.filter((i) => cfg.jugadores[i]!.equipo === q), primero = cfg.jugadores[orden[0]!]!.equipo!
    const [a, b] = [de(primero), de(1 - primero)]
    orden = [a[0]!, b[0]!, a[1]!, b[1]!]
  }

  const objetivos = mezclar(az, IDS_OBJETIVOS)
  const jugadores = cfg.jugadores.map((j, id): Jugador => {
    return {
      id, nombre: j.nombre, casa: j.casa, control: j.control, estilo: j.control === 'humano' ? null : j.estilo ?? null, equipo: opciones.equipos ? j.equipo! : null, vivo: true,
      comandante: { territorio: null, vuelveEn: 0, reubicable: false }, porUbicar: 0, reserva: 0,
      listo: false, deshacer: [], mano: [], objetivo: opciones.equipos ? '' : objetivos[id]!,
    }
  })
  const mazo = mezclar(az, crearMazo())
  const terreno = opciones.terreno ? sortearTerreno(az, null) : 'despejado'
  const pronostico = opciones.terreno ? sortearTerreno(az, terreno) : 'despejado'
  const estado: Estado = {
    version: VERSION,
    opciones,
    jugadores,
    territorios: Object.fromEntries(IDS.map((id) => [id, { dueno: NEUTRAL, tropas: 0, niebla: false, muralla: false, catapulta: false, castillo: false }])),
    orden, puesto: 0, ronda: 1, fase: 'eleccion', vuelta: 1, ultimaEleccion: null, turno: turnoNuevo(), terreno, pronostico,
    canjes: 0, pactos: [], resultado: null, azar: az.azar, mazo, descarte: [],
    resumen: {
      dominio: [jugadores.map(() => prep.territorios)], disputas: {},
      jugadores: jugadores.map(() => ({ conquistas: 0, mejorRacha: 0, peorCombate: null })),
    },
  }
  const eventos: Evento[] = [{ tipo: 'partida_iniciada', orden }]
  if (opciones.terreno) eventos.push({ tipo: 'terreno_cambio', ronda: 1, terreno, pronostico })
  if (opciones.repartoAlAzar) {
    sortearPaises(estado, prep.territorios)
    empezarUbicacion(estado, eventos)
  }
  return { estado, eventos }
}

/** Mismos cupos que eligiendo, y tampoco nadie arranca con un continente. */
function sortearPaises(e: Estado, cupo: number): void {
  const fichas = e.orden.flatMap((j) => Array<number>(cupo).fill(j))
  fichas.push(...Array<number>(IDS.length - fichas.length).fill(NEUTRAL))
  do {
    const reparto = mezclar(e, fichas)
    IDS.forEach((id, i) => { const dueno = reparto[i]!; Object.assign(e.territorios[id]!, { dueno, tropas: dueno === NEUTRAL ? 0 : 1 }) })
  } while (MAPA.regiones.some((r) => new Set(r.territorios.map((t) => e.territorios[t]!.dueno)).size === 1))
}

/** Se ocupan los neutrales y cada uno recibe la mitad de sus tropas extra; la otra mitad, en la segunda vuelta. */
function empezarUbicacion(e: Estado, ev: Evento[]): void {
  const n = e.jugadores.length, neutrales = territoriosDe(e, NEUTRAL)
  for (const id of neutrales) e.territorios[id]!.tropas = CONFIG.tropasNeutrales
  Object.assign(e, { fase: 'ubicacion', puesto: 0, vuelta: 1, ultimaEleccion: null })
  for (const j of e.jugadores) {
    const total = CONFIG.preparacion[n]!.tropasExtra + e.orden.indexOf(j.id) * CONFIG.compensacionPorPuesto[n]!
    j.porUbicar = Math.ceil(total / 2)
    j.reserva = total - j.porUbicar
    const propios = territoriosDe(e, j.id)
    if (e.opciones.comandante) j.comandante = { territorio: propios[entero(e, propios.length)]!, vuelveEn: 0, reubicable: true }
  }
  ev.push({ tipo: 'neutrales_ubicados', territorios: neutrales, tropas: CONFIG.tropasNeutrales })
}

/** Copia de trabajo: el estado que entra nunca se toca. */
function copiar(e: Estado): Estado {
  const territorios: Estado['territorios'] = {}
  for (const id of IDS) territorios[id] = { ...e.territorios[id]! }
  return {
    ...e, territorios,
    jugadores: e.jugadores.map((j) => ({
      ...j, comandante: { ...j.comandante }, deshacer: [...j.deshacer], mano: [...j.mano],
    })),
    turno: { ...e.turno, levantadas: [...e.turno.levantadas], disparos: [...e.turno.disparos], combate: e.turno.combate && { ...e.turno.combate } },
    pactos: e.pactos.map((p) => ({ ...p })), mazo: [...e.mazo], descarte: [...e.descarte],
    resumen: {
      dominio: [...e.resumen.dominio], disputas: { ...e.resumen.disputas },
      jugadores: e.resumen.jugadores.map((r) => ({ ...r })),
    },
  }
}

export function aplicar(previo: Estado, accion: Accion): Paso {
  const e = copiar(previo)
  const ev: Evento[] = []
  exigir(e.fase !== 'fin', 'La partida ya terminó.')
  const j = e.jugadores[accion.jugador]
  exigir(j, 'Ese jugador no existe.')
  if (e.fase === 'eleccion') {
    const deshace = accion.tipo === 'deshacer' && e.ultimaEleccion?.jugador === j.id
    exigir(deshace || jugadorActivo(e) === j.id, `Le toca elegir a ${e.jugadores[jugadorActivo(e)]!.nombre}.`)
  } else if (e.fase === 'ubicacion') {
    exigir(!j.listo, 'Ya confirmaste tu ubicación. Falta que terminen los demás.')
  } else {
    exigir(jugadorActivo(e) === j.id, `Es el turno de ${e.jugadores[jugadorActivo(e)]!.nombre}.`)
    const p = e.turno.pendiente
    if (p && accion.tipo !== 'tiempo_agotado') {
      exigir(accion.tipo === p.tipo, p.tipo === 'relanzar'
        ? 'Primero decidí si tu comandante vuelve a tirar el dado más bajo.'
        : `Primero decidí cuántas tropas entran en ${nombre(p.hacia)}.`)
    }
  }
  ejecutar(e, ev, j, accion)
  return { estado: e, eventos: ev }
}

/** Mensaje de por qué la acción no vale, o null si vale. */
export function motivoInvalida(e: Estado, a: Accion): string | null {
  try {
    aplicar(e, a)
    return null
  } catch (err) {
    if (err instanceof AccionInvalida) return err.message
    throw err
  }
}

function ejecutar(e: Estado, ev: Evento[], j: Jugador, a: Accion): void {
  const enFase = (...fases: Estado['fase'][]): void => exigir(fases.includes(e.fase), {
    eleccion: 'Primero se reparten los países.',
    ubicacion: 'Todavía se están ubicando las tropas iniciales.',
    refuerzos: 'Primero ubicá tus refuerzos.',
    ataque: 'Estás en la fase de ataque.',
    reagrupar: 'Ya pasaste a reagrupar.',
    carta: 'Ya cerraste tus ataques: solo falta la carta.',
    fin: 'La partida ya terminó.',
  }[e.fase])

  const sinCanjePendiente = (): void => exigir(!debeCanjear(e, j.mano.length), `Tenés ${CONFIG.manoMaxima} cartas: primero canjeá tres.`)

  switch (a.tipo) {
    case 'elegir_pais': {
      exigir(e.fase === 'eleccion', 'El reparto ya terminó.')
      permitir(motivoNoElegir(e, j.id, a.territorio))
      Object.assign(e.territorios[a.territorio]!, { dueno: j.id, tropas: 1 })
      const cupo = cupoDe(e), van = cuantosTiene(e, j.id)
      e.ultimaEleccion = { jugador: j.id, territorio: a.territorio }
      ev.push({ tipo: 'pais_elegido', jugador: j.id, territorio: a.territorio, van, cupo })
      e.puesto = (e.puesto + 1) % e.orden.length
      if (e.puesto === 0 && van === cupo) empezarUbicacion(e, ev)
      return
    }
    case 'ubicar': {
      enFase('ubicacion', 'refuerzos')
      sinCanjePendiente()
      exigir(e.territorios[a.territorio]?.dueno === j.id, 'Solo podés poner tropas en territorios tuyos.')
      exigir(esCantidad(a.cantidad, j.porUbicar), j.porUbicar ? `Te quedan ${j.porUbicar} tropas por ubicar.` : 'No te quedan tropas por ubicar.')
      ubicar(e, ev, j, a.territorio, a.cantidad, 'refuerzo')
      j.deshacer.push({ tipo: 'ubicar', territorio: a.territorio, cantidad: a.cantidad })
      return
    }
    case 'ubicar_comandante': {
      enFase('ubicacion', 'refuerzos')
      exigir(j.comandante.reubicable, 'Tu comandante solo se mueve junto con sus tropas.')
      exigir(e.territorios[a.territorio]?.dueno === j.id, 'Tu comandante tiene que estar en un territorio tuyo.')
      j.comandante.territorio = a.territorio
      ev.push({ tipo: 'comandante_ubicado', jugador: j.id, territorio: a.territorio, regreso: false })
      return
    }
    case 'repartir_por_mi': {
      enFase('ubicacion')
      repartir(e, ev, j)
      return
    }
    case 'confirmar_ubicacion': {
      enFase('ubicacion')
      exigir(j.porUbicar === 0, `Te quedan ${j.porUbicar} tropas por ubicar.`)
      j.listo = true
      j.deshacer = []
      ev.push({ tipo: 'ubicacion_confirmada', jugador: j.id })
      if (!e.jugadores.every((x) => x.listo)) return
      if (e.vuelta === 1) {
        e.vuelta = 2
        for (const x of e.jugadores) Object.assign(x, { listo: false, porUbicar: x.reserva, reserva: 0 })
        ev.push({ tipo: 'vuelta_iniciada', vuelta: 2 })
        return
      }
      for (const x of e.jugadores) x.comandante.reubicable = false
      iniciarTurno(e, ev)
      return
    }
    case 'canjear': {
      exigir(e.fase === 'refuerzos', 'Las cartas se canjean en tus refuerzos, antes de atacar.')
      exigir(Array.isArray(a.cartas), 'Elegí 3 cartas.')
      const trio = j.mano.filter((c) => a.cartas.includes(c.id))
      const tropas = a.cartas.length === 3 ? valorCanje(trio, e.canjes) : null
      exigir(tropas !== null, 'Para canjear necesitás 3 símbolos iguales o 3 distintos.')
      j.mano = j.mano.filter((c) => !trio.includes(c))
      devolver(e, trio)
      e.canjes++
      j.porUbicar += tropas
      ev.push({ tipo: 'canje_realizado', jugador: j.id, cartas: trio, tropas })
      return
    }
    case 'jugar_tactica': {
      enFase('refuerzos', 'ataque', 'reagrupar')
      sinCanjePendiente()
      jugarTactica(e, ev, j, a)
      return
    }
    case 'construir': {
      exigir(e.fase === 'refuerzos', 'Se construye en tus refuerzos, antes de atacar.')
      sinCanjePendiente()
      exigir(e.opciones.obras, 'En esta partida no hay catapultas ni castillos.')
      exigir(OBRAS.includes(a.obra), 'Elegí una catapulta o un castillo.')
      permitir(motivoNoConstruir(e, j.id, a.territorio, a.obra))
      const { costo } = CONFIG.obras[a.obra], t = e.territorios[a.territorio]!
      t.tropas -= costo
      t[a.obra] = true
      j.deshacer.push({ tipo: 'construir', territorio: a.territorio, obra: a.obra })
      ev.push({ tipo: 'obra_construida', jugador: j.id, territorio: a.territorio, obra: a.obra, costo })
      return
    }
    case 'disparar': {
      exigir(e.fase === 'ataque', 'Las catapultas disparan en la fase de ataque.')
      exigir(a.blanco === 'tropas' || a.blanco === 'castillo', 'Elegí si le tirás a las tropas o al castillo.')
      permitir(motivoNoDisparar(e, j.id, a.desde, a.hacia, a.blanco))
      const d = e.territorios[a.hacia]!, tropas = a.blanco === 'tropas' ? Math.min(CONFIG.obras.catapulta.bajas, d.tropas - 1) : 0
      d.tropas -= tropas
      if (a.blanco === 'castillo') d.castillo = false
      e.turno.disparos.push(a.desde)
      ev.push({ tipo: 'catapulta_disparada', jugador: j.id, desde: a.desde, hacia: a.hacia, defensor: d.dueno, blanco: a.blanco, tropas })
      return
    }
    case 'terminar_refuerzos': {
      enFase('refuerzos')
      sinCanjePendiente()
      exigir(j.porUbicar === 0, `Te quedan ${j.porUbicar} tropas por ubicar.`)
      j.comandante.reubicable = false
      cambiarFase(e, ev, j, 'ataque')
      return
    }
    case 'atacar': {
      enFase('ataque')
      permitir(motivoNoAtacar(e, j.id, a.desde, a.hacia))
      atacar(e, ev, j, a)
      return
    }
    case 'relanzar': {
      const p = e.turno.pendiente
      exigir(p?.tipo === 'relanzar', 'No hay dados para volver a tirar.')
      e.turno.pendiente = null
      if (a.usar) e.turno.relanceUsado = true
      const dados = a.usar ? relanzarMenor(p.dadosAtaque, dado(e)) : p.dadosAtaque
      resolverAsalto(e, ev, p.desde, p.hacia, dados, p.dadosDefensa, a.usar === true, 'asalto')
      return
    }
    case 'ocupar': {
      const p = e.turno.pendiente
      exigir(p?.tipo === 'ocupar', 'No hay ningún territorio recién conquistado.')
      exigir(esCantidad(a.tropas, p.maximo), `Podés mover entre 1 y ${p.maximo} tropas.`)
      e.turno.pendiente = null
      // Una tropa ya entró al conquistar.
      mover(e, ev, j, p.desde, p.hacia, a.tropas - 1, a.comandante, 'ocupar')
      return
    }
    case 'terminar_ataque': {
      enFase('ataque')
      e.turno.combate = null
      cambiarFase(e, ev, j, 'reagrupar')
      return
    }
    case 'reagrupar': {
      exigir(e.fase === 'reagrupar', e.fase === 'ataque' ? 'Primero terminá la fase de ataque.' : 'Todavía no podés reagrupar.')
      permitir(motivoNoReagrupar(e, j.id, a.desde, a.hacia))
      const max = e.territorios[a.desde]!.tropas - 1
      exigir(esCantidad(a.tropas, max), `Podés mover entre 1 y ${max} tropas.`)
      const para = e.territorios[a.hacia]!.dueno
      const conComandante = para === j.id && a.comandante && j.comandante.territorio === a.desde
      e.turno.reagrupesRestantes--
      mover(e, ev, j, a.desde, a.hacia, a.tropas, conComandante, 'reagrupar', para)
      j.deshacer.push({ tipo: 'reagrupar', desde: a.desde, hacia: a.hacia, tropas: a.tropas, comandante: conComandante })
      return
    }
    case 'levantar_carta': {
      exigir(e.fase === 'carta', 'Las cartas se levantan al terminar un turno en el que conquistaste.')
      exigir(puedeLevantar(e, j), 'Ya levantaste tu carta.')
      levantar(e, ev, j)
      return
    }
    case 'usar_bono': {
      const c = j.mano.find((x) => x.id === a.carta)
      exigir(c, 'No tenés esa carta.')
      permitir(motivoNoBono(e, j.id, c))
      const carta = { ...c, usada: true }
      j.mano = j.mano.map((x) => (x === c ? carta : x))
      e.territorios[c.pais]!.tropas += CONFIG.bonoPais
      ev.push({ tipo: 'bono_pais_usado', jugador: j.id, carta, territorio: c.pais, tropas: CONFIG.bonoPais })
      return
    }
    case 'dar_carta': {
      enFase('refuerzos', 'ataque', 'reagrupar', 'carta')
      sinCanjePendiente()
      permitir(motivoNoDarCarta(e, j.id))
      const c = j.mano.find((x) => x.id === a.carta)
      exigir(c, 'No tenés esa carta.')
      const para = e.jugadores[companeroDe(e, j.id)!]!
      j.mano = j.mano.filter((x) => x !== c)
      para.mano.push(c)
      e.turno.cartaDada = true
      ev.push({ tipo: 'carta_dada', jugador: j.id, para: para.id, carta: c })
      return
    }
    case 'proponer_pacto': {
      permitir(motivoNoProponer(e, j.id, a.rival))
      e.pactos.push({ de: j.id, a: a.rival, estado: 'propuesto', ronda: e.ronda })
      ev.push({ tipo: 'pacto_propuesto', jugador: j.id, rival: a.rival })
      return
    }
    case 'responder_pacto': {
      permitir(motivoNoResponder(e, j.id, a.rival))
      const p = e.pactos.find((x) => x.estado === 'propuesto' && x.de === a.rival && x.a === j.id)!
      if (a.acepta !== true) {
        e.pactos = e.pactos.filter((x) => x !== p)
        ev.push({ tipo: 'pacto_rechazado', jugador: j.id, rival: a.rival })
        return
      }
      // Uno por jugador: al firmar, se caen las otras propuestas de los dos.
      const de = [j.id, a.rival]
      e.pactos = e.pactos.filter((x) => x === p || !(de.includes(x.de) || de.includes(x.a)))
      Object.assign(p, { estado: 'firme', ronda: e.ronda })
      ev.push({ tipo: 'pacto_firmado', jugador: j.id, rival: a.rival, rondas: CONFIG.pactos.rondas })
      return
    }
    case 'romper_pacto': {
      permitir(motivoNoRomper(e, j.id))
      const p = pactoDe(e, j.id)!
      p.estado = 'roto'
      ev.push({ tipo: 'pacto_roto', jugador: j.id, rival: otraParte(p, j.id) })
      return
    }
    case 'terminar_turno': {
      enFase('ataque', 'reagrupar', 'carta')
      if (e.fase === 'carta') exigir(!puedeLevantar(e, j), 'Primero levantá tu carta.')
      j.deshacer = []
      const gano = motivoVictoria(e, j)
      if (gano) terminar(e, ev, j.id, gano)
      else if (e.fase !== 'carta' && e.turno.conquistas > 0 && puedeLevantar(e, j)) cambiarFase(e, ev, j, 'carta')
      else cerrarTurno(e, ev)
      return
    }
    case 'deshacer': {
      if (e.fase === 'eleccion') {
        const u = e.ultimaEleccion
        exigir(u?.jugador === j.id, 'No hay nada para deshacer.')
        Object.assign(e.territorios[u.territorio]!, { dueno: NEUTRAL, tropas: 0 })
        e.puesto = e.orden.indexOf(j.id)
        e.ultimaEleccion = null
        ev.push({ tipo: 'eleccion_deshecha', jugador: j.id, territorio: u.territorio })
        return
      }
      const inv = j.deshacer.pop()
      exigir(inv, 'No hay nada para deshacer.')
      if (inv.tipo === 'ubicar') {
        e.territorios[inv.territorio]!.tropas -= inv.cantidad
        j.porUbicar += inv.cantidad
      } else if (inv.tipo === 'construir') {
        const t = e.territorios[inv.territorio]!
        t[inv.obra] = false
        t.tropas += CONFIG.obras[inv.obra].costo
      } else {
        e.territorios[inv.hacia]!.tropas -= inv.tropas
        e.territorios[inv.desde]!.tropas += inv.tropas
        if (inv.comandante) j.comandante.territorio = inv.desde
        e.turno.reagrupesRestantes++
      }
      ev.push({ tipo: 'deshecho', jugador: j.id, inversa: inv })
      return
    }
    case 'tiempo_agotado': {
      ev.push({ tipo: 'tiempo_agotado', jugador: j.id })
      agotar(e, ev, j)
      return
    }
    default:
      throw new AccionInvalida('No entiendo esa jugada.')
  }
}

/** Se terminó el tiempo: se cierra el turno con las mismas jugadas que haría una persona, sin atacar ni gastar nada que no sea obligatorio. */
function agotar(e: Estado, ev: Evento[], j: Jugador): void {
  const jugador = j.id
  const hacer = (a: Accion): void => ejecutar(e, ev, j, a)
  if (e.fase === 'eleccion') {
    const libres = elegibles(e, jugador)
    return hacer({ tipo: 'elegir_pais', jugador, territorio: libres[entero(e, libres.length)]! })
  }
  if (e.fase === 'ubicacion') {
    repartir(e, ev, j, true)
    return hacer({ tipo: 'confirmar_ubicacion', jugador })
  }
  // El combate en curso termina con los dados que ya salieron, y entran las tropas que proponía la pantalla.
  if (e.turno.pendiente?.tipo === 'relanzar') hacer({ tipo: 'relanzar', jugador, usar: false })
  const p = e.turno.pendiente
  if (p?.tipo === 'ocupar') hacer({ tipo: 'ocupar', jugador, tropas: p.maximo, comandante: true })
  if (e.resultado) return
  if (e.fase === 'refuerzos') {
    while (debeCanjear(e, j.mano.length)) hacer({ tipo: 'canjear', jugador, cartas: mejorCanje(j.mano, e.canjes)!.map((c) => c.id) })
    repartir(e, ev, j, true)
    hacer({ tipo: 'terminar_refuerzos', jugador })
  }
  if (e.fase === 'carta') {
    if (puedeLevantar(e, j)) levantar(e, ev, j)
    return hacer({ tipo: 'terminar_turno', jugador })
  }
  hacer({ tipo: 'terminar_turno', jugador })
  if (faltaCarta(e, j)) {
    levantar(e, ev, j)
    hacer({ tipo: 'terminar_turno', jugador })
  }
}

// ---------- Tropas ----------

function ubicar(e: Estado, ev: Evento[], j: Jugador, id: string, cantidad: number, motivo: 'refuerzo' | 'reparto'): void {
  e.territorios[id]!.tropas += cantidad
  j.porUbicar -= cantidad
  ev.push({ tipo: 'tropas_ubicadas', jugador: j.id, territorio: id, cantidad, motivo })
}

/** "Repartir por mí": refuerza las fronteras, con más peso donde hay más enemigos al lado. `soloFrontera`: a los de adentro no va ninguna. */
function repartir(e: Estado, ev: Evento[], j: Jugador, soloFrontera = false): void {
  const ajeno = (v: string): boolean => { const d = e.territorios[v]!.dueno; return d !== j.id && !sonCompaneros(e, j.id, d) }
  const todos = territoriosDe(e, j.id), frontera = todos.filter((id) => alcanzables(id).some(ajeno))
  const propios = soloFrontera && frontera.length ? frontera : todos
  const suma = new Map<string, number>()
  while (j.porUbicar - [...suma.values()].reduce((s, x) => s + x, 0) > 0) {
    let mejor = propios[0]!, puntaje = -Infinity
    for (const id of propios) {
      const enemigos = alcanzables(id).filter(ajeno).length
      const p = (enemigos + 0.5 + siguiente(e)) / (e.territorios[id]!.tropas + (suma.get(id) ?? 0))
      if (p > puntaje) { puntaje = p; mejor = id }
    }
    suma.set(mejor, (suma.get(mejor) ?? 0) + 1)
  }
  for (const [id, n] of suma) {
    ubicar(e, ev, j, id, n, 'reparto')
    j.deshacer.push({ tipo: 'ubicar', territorio: id, cantidad: n })
  }
}

function mover(
  e: Estado, ev: Evento[], j: Jugador, desde: string, hacia: string, tropas: number, comandante: boolean, motivo: 'ocupar' | 'reagrupar', para = j.id,
): void {
  const va = comandante && j.comandante.territorio === desde
  e.territorios[desde]!.tropas -= tropas
  e.territorios[hacia]!.tropas += tropas
  if (va) j.comandante.territorio = hacia
  if (tropas || va) ev.push({ tipo: 'tropas_movidas', jugador: j.id, desde, hacia, tropas, comandante: va, motivo, ...(para !== j.id && { para }) })
}

// ---------- Combate ----------

function atacar(e: Estado, ev: Evento[], j: Jugador, a: Extract<Accion, { tipo: 'atacar' }>): void {
  const { desde, hacia } = a
  const o = e.territorios[desde]!, d = e.territorios[hacia]!
  const puedeRelanzar = (): boolean => !e.turno.relanceUsado && j.comandante.territorio === desde
  const tirar = (): { ataque: number[]; defensa: number[] } => ({
    ataque: Array.from({ length: dadosDelAtaque(o.tropas, condicionesDe(e, desde, hacia)) }, () => dado(e)),
    defensa: Array.from({ length: dadosDeLaDefensa(d.tropas, condicionesDe(e, desde, hacia)) }, () => dado(e)),
  })

  if (a.modo === 'asalto') {
    const { ataque, defensa } = tirar()
    if (puedeRelanzar()) {
      const dados = { dadosAtaque: ataque.sort((x, y) => y - x), dadosDefensa: defensa.sort((x, y) => y - x) }
      e.turno.pendiente = { tipo: 'relanzar', desde, hacia, ...dados }
      ev.push({ tipo: 'relance_ofrecido', jugador: j.id, desde, hacia, ...dados })
      return
    }
    resolverAsalto(e, ev, desde, hacia, ataque, defensa, false, 'asalto')
    return
  }
  exigir(a.modo === 'a_fondo', 'Elegí un asalto o a fondo.')
  const piso = a.hastaQuedar ?? 1
  exigir(esCantidad(piso, o.tropas - 1), `Podés frenar cuando te queden entre 1 y ${o.tropas - 1} tropas.`)
  while (d.dueno !== j.id && o.tropas > piso) {
    let { ataque, defensa } = tirar()
    const relanza = a.usarComandante === true && puedeRelanzar() && convieneRelanzar(ataque, defensa, condicionesDe(e, desde, hacia))
    if (relanza) {
      e.turno.relanceUsado = true
      ataque = relanzarMenor(ataque, dado(e))
    }
    resolverAsalto(e, ev, desde, hacia, ataque, defensa, relanza, 'a_fondo')
  }
}

function resolverAsalto(
  e: Estado, ev: Evento[], desde: string, hacia: string, ataque: number[], defensa: number[], relanzado: boolean, modo: 'asalto' | 'a_fondo',
): void {
  const o = e.territorios[desde]!, d = e.territorios[hacia]!
  const atacante = o.dueno, defensor = d.dueno
  const cond = condicionesDe(e, desde, hacia)
  const con = conexion(desde, hacia)
  const ruta = con?.via === 'mar' ? con.ruta.id : null
  const r = comparar(ataque, defensa, cond)
  const bajasDefensa = Math.min(r.bajasDefensa, d.tropas)

  const t = e.turno
  if (t.combate?.desde !== desde || t.combate.hacia !== hacia) {
    // Empieza otro combate: la Moral alta se gasta en este, o se apaga si era del anterior.
    t.combate = { desde, hacia, asaltos: 0, bajasAtaque: 0, bajasDefensa: 0 }
    t.moralAlta = t.moralAlta === 'lista' ? 'en_uso' : 'no'
  } else if (t.moralAlta === 'lista') t.moralAlta = 'en_uso'
  t.combate.asaltos++
  t.combate.bajasAtaque += r.bajasAtaque
  t.combate.bajasDefensa += bajasDefensa
  o.tropas -= r.bajasAtaque
  d.tropas -= bajasDefensa

  e.resumen.disputas[hacia] = (e.resumen.disputas[hacia] ?? 0) + 1
  const res = e.resumen.jugadores[atacante]!
  const { bajasAtaque: perdidas, bajasDefensa: causadas } = t.combate
  if (perdidas > causadas && (!res.peorCombate || perdidas - causadas > res.peorCombate.perdidas - res.peorCombate.causadas))
    res.peorCombate = { perdidas, causadas, territorio: hacia }

  ev.push({
    tipo: 'dados_tirados', desde, hacia, atacante, defensor, ruta, dadosAtaque: r.dadosAtaque, dadosDefensa: r.dadosDefensa,
    bajasAtaque: r.bajasAtaque, bajasDefensa, nieve: cond.nieve,
    // Con 3 tropas o menos ya tiraba 2 dados: el terreno no le sacó nada.
    freno: o.tropas + r.bajasAtaque - 1 > ataque.length ? cond.freno : null, castillo: defensa.length > dadosDeLaDefensa(d.tropas + bajasDefensa, { ...cond, castillo: false }), comandanteDefiende: cond.comandanteDefiende,
    moralAlta: cond.moralAlta, relanzado, modo, asalto: t.combate.asaltos,
  })
  if (d.tropas <= 0) conquistar(e, ev, desde, hacia, ruta)
}

function conquistar(e: Estado, ev: Evento[], desde: string, hacia: string, ruta: string | null): void {
  const o = e.territorios[desde]!
  const j = e.jugadores[o.dueno]!
  const anterior = e.territorios[hacia]!.dueno
  const maximo = o.tropas - 1, { castillo, catapulta: habia } = e.territorios[hacia]!
  // La catapulta cambia de manos si entra en el máximo; el castillo se pierde siempre.
  const toma = habia && obrasDe(e, j.id, 'catapulta').length < CONFIG.obras.catapulta.porJugador
  o.tropas--
  // En el lugar: el ataque a fondo tiene referencias a este objeto.
  Object.assign(e.territorios[hacia]!, { dueno: j.id, tropas: 1, niebla: false, muralla: false, catapulta: toma, castillo: false })
  e.turno.conquistas++
  e.turno.combate = null
  if (e.turno.moralAlta === 'en_uso') e.turno.moralAlta = 'no'
  const res = e.resumen.jugadores[j.id]!
  res.conquistas++
  res.mejorRacha = Math.max(res.mejorRacha, e.turno.conquistas)
  ev.push({ tipo: 'territorio_conquistado', desde, hacia, jugador: j.id, anterior, ruta, castillo, catapulta: habia ? (toma ? 'tomada' : 'destruida') : null })

  const victima = e.jugadores[anterior]
  if (victima?.comandante.territorio === hacia) {
    victima.comandante = { territorio: null, vuelveEn: CONFIG.turnosSinComandante, reubicable: false }
    ev.push({ tipo: 'comandante_cae', jugador: anterior, territorio: hacia, por: j.id })
  }
  const reg = territorio(hacia).region
  if (regionCompleta(e, reg, j.id)) ev.push({ tipo: 'region_completada', jugador: j.id, region: reg })
  if (victima && cuantosTiene(e, anterior) === 0) eliminar(e, ev, victima, j)
  if (e.resultado) return
  // Si no hay nada que decidir, se sigue de largo.
  if (maximo > 1 || j.comandante.territorio === desde) e.turno.pendiente = { tipo: 'ocupar', desde, hacia, maximo }
}

function eliminar(e: Estado, ev: Evento[], victima: Jugador, por: Jugador): void {
  victima.vivo = false
  victima.comandante = { territorio: null, vuelveEn: 0, reubicable: false }
  const cupo = Math.max(0, CONFIG.manoMaxima - por.mano.length)
  const botin = victima.mano.slice(0, cupo)
  por.mano.push(...botin)
  devolver(e, victima.mano.slice(cupo))
  victima.mano = []
  ev.push({ tipo: 'jugador_eliminado', jugador: victima.id, por: por.id, cartas: botin.length })
  const quedan = e.jugadores.filter((x) => x.vivo)
  if (quedan.every((x) => equipoDe(e, por.id).includes(x.id))) return terminar(e, ev, por.id, 'ultimo_en_pie')
  e.pactos = e.pactos.filter((p) => p.de !== victima.id && p.a !== victima.id)
  if (!hayPactos(e)) soltarPactos(e, ev, () => 'quedan_dos')
}

// ---------- Cartas ----------

/** Al volver al mazo, la carta recupera sus tropas de país. */
const devolver = (e: Estado, cartas: readonly Carta[]): void => { e.descarte.push(...cartas.map((c) => ({ ...c, usada: false }))) }
function soltarCarta(e: Estado, j: Jugador, c: Carta): void {
  j.mano = j.mano.filter((x) => x.id !== c.id)
  devolver(e, [c])
}

const puedeLevantar = (e: Estado, j: Jugador): boolean =>
  e.turno.levantadas.length < CONFIG.cartasPorTurno && j.mano.length < CONFIG.manoMaxima && e.mazo.length + e.descarte.length > 0

/** Todavía es su turno y le toca levantar: se mira de nuevo porque terminar el turno cambia la fase. */
const faltaCarta = (e: Estado, j: Jugador): boolean => e.fase === 'carta' && jugadorActivo(e) === j.id && puedeLevantar(e, j)

function levantar(e: Estado, ev: Evento[], j: Jugador): void {
  if (!e.mazo.length) {
    e.mazo = mezclar(e, e.descarte)
    e.descarte = []
  }
  const carta = e.mazo.pop()!
  j.mano.push(carta)
  e.turno.levantadas.push(carta.id)
  ev.push({ tipo: 'carta_levantada', jugador: j.id, carta })
}

function jugarTactica(e: Estado, ev: Evento[], j: Jugador, a: Extract<Accion, { tipo: 'jugar_tactica' }>): void {
  exigir(e.opciones.tacticas, 'En esta partida las cartas sirven solo para canjearlas por tropas.')
  const c = j.mano.find((x) => x.id === a.carta)
  exigir(c, 'No tenés esa carta.')
  exigir(!e.turno.tacticaJugada, 'Ya jugaste una táctica este turno.')
  const t = c.tactica
  const propio = () => {
    const x = a.territorio === undefined ? undefined : e.territorios[a.territorio]
    exigir(x?.dueno === j.id, `${INFO_TACTICA[t].nombre} se juega sobre un territorio tuyo.`)
    return x
  }
  const hecho: Extract<Evento, { tipo: 'tactica_jugada' }> = { tipo: 'tactica_jugada', jugador: j.id, tactica: t }
  let mano: Extract<Evento, { tipo: 'mano_revelada' }> | null = null
  switch (t) {
    case 'niebla': propio().niebla = true; hecho.territorio = a.territorio; break
    case 'muralla': propio().muralla = true; hecho.territorio = a.territorio; break
    case 'leva':
      propio().tropas += CONFIG.tropasLeva
      hecho.territorio = a.territorio
      hecho.tropas = CONFIG.tropasLeva
      break
    case 'paso_secreto':
      permitir(motivoNoPasoSecreto(e))
      e.turno.pasoSecreto = true
      break
    case 'doble_marcha': e.turno.reagrupesRestantes++; break
    case 'moral_alta': e.turno.moralAlta = 'lista'; break
    case 'sabotaje': {
      const id = a.territorio ?? ''
      permitir(existe(id) ? motivoNoSabotear(e, j.id, id) : 'Elegí qué territorio sabotear.')
      const x = e.territorios[id]!
      hecho.territorio = id
      hecho.tropas = Math.min(CONFIG.bajasSabotaje, x.tropas - 1)
      x.tropas -= hecho.tropas
      break
    }
    case 'espia': {
      const r = a.rival === undefined ? undefined : e.jugadores[a.rival]
      exigir(r && r.id !== j.id && r.vivo && !sonCompaneros(e, j.id, r.id), 'Elegí a qué rival espiar.')
      e.turno.espia = { rival: r.id, mano: [...r.mano] }
      hecho.rival = r.id
      mano = { tipo: 'mano_revelada', jugador: j.id, rival: r.id, mano: [...r.mano] }
      break
    }
  }
  e.turno.tacticaJugada = true
  soltarCarta(e, j, c)
  ev.push(hecho)
  if (mano) ev.push(mano)
}

// ---------- Pactos ----------

/** Saca los que ya no valen y lo cuenta. `motivo` devuelve null para los que siguen. */
function soltarPactos(e: Estado, ev: Evento[], motivo: (p: Pacto) => Extract<Evento, { tipo: 'pacto_terminado' }>['motivo'] | null): void {
  e.pactos = e.pactos.filter((p) => {
    const m = motivo(p)
    if (m) ev.push({ tipo: 'pacto_terminado', jugador: p.de, rival: p.a, motivo: m })
    return !m
  })
}

// ---------- Turnos y rondas ----------

function cambiarFase(e: Estado, ev: Evento[], j: Jugador, fase: Estado['fase']): void {
  e.fase = fase
  j.deshacer = []
  ev.push({ tipo: 'fase_cambio', jugador: j.id, fase })
}

function iniciarTurno(e: Estado, ev: Evento[]): void {
  const j = e.jugadores[jugadorActivo(e)]!
  e.fase = 'refuerzos'
  e.turno = turnoNuevo()
  // Las propuestas vencen al volverle el turno a quien las hizo; lo firmado, al empezar el turno de quien aceptó: así ata a los dos por igual.
  soltarPactos(e, ev, (p) => p.estado === 'propuesto' ? (p.de === j.id ? 'sin_respuesta' : null) : p.a === j.id && e.ronda >= p.ronda + CONFIG.pactos.rondas ? 'cumplido' : null)
  for (const id of IDS) {
    const t = e.territorios[id]!
    if (t.dueno === j.id) { t.niebla = false; t.muralla = false }
  }
  const { base, bonos, cosecha, total } = refuerzosDe(e, j.id)
  j.porUbicar = total
  ev.push({ tipo: 'turno_iniciado', jugador: j.id, ronda: e.ronda, base, bonos, cosecha })
  if (e.opciones.comandante && j.comandante.territorio === null && --j.comandante.vuelveEn <= 0) {
    // Vuelve donde hay más tropas; durante estos refuerzos el jugador puede cambiarlo.
    const destino = territoriosDe(e, j.id).reduce((a, b) => (e.territorios[b]!.tropas > e.territorios[a]!.tropas ? b : a))
    j.comandante = { territorio: destino, vuelveEn: 0, reubicable: true }
    ev.push({ tipo: 'comandante_ubicado', jugador: j.id, territorio: destino, regreso: true })
  }
}

function motivoVictoria(e: Estado, j: Jugador): MotivoVictoria | null {
  if (dominioDe(e, j.id) >= metaDominio(e)) return 'dominio'
  if (e.opciones.equipos) return null
  return cumpleObjetivo(e, j.id, objetivo(j.objetivo, e.jugadores.length)) ? 'objetivo' : null
}

function cerrarTurno(e: Estado, ev: Evento[]): void {
  e.pactos = e.pactos.filter((p) => p.estado !== 'roto')
  do {
    e.puesto = (e.puesto + 1) % e.orden.length
    if (e.puesto === 0) {
      e.resumen.dominio.push(e.jugadores.map((x) => cuantosTiene(e, x.id)))
      if (e.opciones.partidaCorta && e.ronda >= CONFIG.rondasPartidaCorta) return terminar(e, ev, ganadorPorPuntos(e), 'puntos')
      e.ronda++
      if (e.opciones.terreno) {
        e.terreno = e.pronostico
        e.pronostico = sortearTerreno(e, e.terreno)
        ev.push({ tipo: 'terreno_cambio', ronda: e.ronda, terreno: e.terreno, pronostico: e.pronostico })
      }
    }
  } while (!e.jugadores[jugadorActivo(e)]!.vivo)
  iniciarTurno(e, ev)
}

/** Más puntos (en equipos, sumados); si empatan, más tropas; si siguen empatados, quien jugó más tarde en la ronda. */
function ganadorPorPuntos(e: Estado): number {
  const sumar = (j: number, f: (x: number) => number): number => equipoDe(e, j).reduce((s, x) => s + f(x), 0)
  const tropas = (j: number): number => sumar(j, (x) => territoriosDe(e, x).reduce((s, id) => s + e.territorios[id]!.tropas, 0))
  const puntos = (j: number): number => sumar(j, (x) => puntosDe(e, x))
  return e.orden.filter((j) => e.jugadores[j]!.vivo).reduce((a, b) => {
    const dif = puntos(b) - puntos(a) || tropas(b) - tropas(a)
    return dif >= 0 ? b : a
  })
}

function terminar(e: Estado, ev: Evento[], ganador: number, motivo: MotivoVictoria): void {
  e.fase = 'fin'
  e.turno.pendiente = null
  e.resultado = { ganador, motivo }
  // Por puntos se termina con la ronda ya cerrada y anotada.
  if (motivo !== 'puntos') e.resumen.dominio.push(e.jugadores.map((x) => cuantosTiene(e, x.id)))
  ev.push({ tipo: 'partida_terminada', ganador, motivo, objetivo: e.jugadores[ganador]!.objetivo || null })
}
