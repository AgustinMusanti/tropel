/**
 * La partida en pantalla. `estado` es la verdad del motor; `mesa` es lo que se está mostrando,
 * que durante una animación va un paso atrás.
 */
import {
  aplicar, cadenaPropia, crearPartida, decidir, elegibles, IDS, jugadorActivo, mejorCanje, motivoNoAtacar, motivoNoReagrupar, motivoNoSabotear,
  nombre, objetivosDeAtaque, territoriosDe, vistaPara, AccionInvalida,
  type Accion, type Estado, type Evento, type Tablero, type Tactica, type Vista,
} from '@vendaval/engine'
import { create } from 'zustand'
import type { Escenario, Tirada, Velocidad } from './animacion/escenario.ts'
import { mostrar, type Mesa } from './animacion/mostrar.ts'
import { despertarSonido, haySonido, ponerSonido } from './animacion/sonido.ts'
import { borrarPartida, guardarMesa, guardarPartida, partidaGuardada, type Mesa as Configuracion } from './guardado.ts'

/** Cuando hay que tocar un país para algo que no es atacar ni mover. */
export type Modo = { tipo: 'tactica'; carta: number; tactica: Tactica } | { tipo: 'comandante' }
export type Clima = Pick<Estado, 'viento' | 'pronostico' | 'ronda'>
const climaDe = ({ viento, pronostico, ronda }: Clima): Clima => ({ viento, pronostico, ronda })
interface Juego {
  pantalla: 'inicio' | 'partida'
  estado: Estado
  mesa: Mesa
  /** El viento que se está mostrando: cambia cuando pasa la ráfaga. */
  clima: Clima
  eventos: Evento[]
  /** Por jugador: en qué evento terminó su último turno. Desde ahí cuenta su "mientras tanto". */
  marcas: number[]
  /** Quién tiene el dispositivo en la mano. null: todavía no se sabe, así que no se muestra ningún secreto. */
  presente: number | null
  /** Quiénes ya miraron su objetivo antes del reparto. */
  vieron: number[]
  desde: string | null
  hacia: string | null
  modo: Modo | null
  animando: boolean
  aviso: string | null
  /** La última tirada, a la vista en el panel hasta que una persona juegue otra cosa. */
  tirada: Tirada | null
  velocidad: Velocidad
  sonido: boolean
  /** Lo que tardó la última animación, para la página de prueba. */
  duracion: number
}
const VELOCIDAD = 'vendaval.velocidad'
const guardada = localStorage.getItem(VELOCIDAD)
const vacia = crearPartida({ semilla: 1, jugadores: [{ nombre: '', casa: 'brasa', control: 'humano' }, { nombre: '', casa: 'petrel', control: 'humano' }] }).estado
const LIMPIO = { desde: null, hacia: null, modo: null, aviso: null } as const

export const usarJuego = create<Juego>()(() => ({
  pantalla: 'inicio', estado: vacia, mesa: vacia.territorios, clima: climaDe(vacia), eventos: [], marcas: [], presente: null, vieron: [], ...LIMPIO, tirada: null, animando: false, duracion: 0,
  velocidad: guardada === 'rapida' || guardada === 'instantanea' ? guardada : 'normal',
  sonido: haySonido(),
}))
const { setState: poner, getState: leer } = usarJuego

let escenario: Escenario | null = null
/** Las páginas de prueba no guardan nada. */
let ensayo = false
export const conectarEscenario = (e: Escenario | null): void => { escenario = e }
let salteoEn = -1000
export const saltear = (): void => { salteoEn = performance.now(); escenario?.saltear() }
/** Un toque en el mapa mientras pasa algo. En un combate, corta la pausa de los dados y nada más. */
export const apurar = (): void => { if (performance.now() - salteoEn > 350) { salteoEn = performance.now(); escenario?.apurar() } }
export const mostrarTirada = (tirada: Tirada): void => poner({ tirada })
/** Una carta levantada se da vuelta en pantalla solo si quien juega es la única persona del dispositivo. */
export const seVeLaCarta = (jugador: number): boolean => { const { estado } = leer(); return esHumano(estado, jugador) && !comparten(estado) }
export const aplicarAMesa = (ev: Evento): void => poner((j) => ({ mesa: mostrar(j.mesa, ev), ...(ev.tipo === 'viento_cambio' && { clima: climaDe(ev) }) }))
export const bajaEnMesa = (id: string): void => poner((j) => ({ mesa: { ...j.mesa, [id]: { ...j.mesa[id]!, tropas: j.mesa[id]!.tropas - 1 } } }))

// ---------- Quién juega y quién mira ----------

/** A quién le toca. En la ubicación inicial, en un mismo dispositivo, se va por turnos. */
export const turnoDe = (t: Tablero): number => (t.fase === 'ubicacion' ? t.orden.find((id) => !t.jugadores[id]!.listo) ?? t.orden[0]! : jugadorActivo(t))
const esHumano = (t: Tablero, j: number): boolean => t.jugadores[j]!.control === 'humano'
export const comparten = (t: Tablero): boolean => t.jugadores.filter((j) => j.control === 'humano').length > 1
/** Hay que pasarle el dispositivo a otra persona antes de seguir. */
export const faltaPasar = (e: Estado, presente: number | null): boolean => e.fase !== 'eleccion' && e.fase !== 'fin' && esHumano(e, turnoDe(e)) && presente !== turnoDe(e)

/** Antes de repartir, cada persona mira su objetivo. A quién le falta; null si ya está. */
export const leFaltaMirar = (e: Estado, vieron: readonly number[]): number | null =>
  e.fase === 'eleccion' ? e.orden.find((id) => esHumano(e, id) && !vieron.includes(id)) ?? null : null
/** El reparto es público y va sin traspasos: el dispositivo es de quien elige. */
export function quienMira(e: Estado, presente: number | null): number | null {
  if (e.fase !== 'eleccion' || !comparten(e)) return presente
  return esHumano(e, turnoDe(e)) ? turnoDe(e) : null
}

/** Lo que puede ver quien tiene el dispositivo. Si se comparte, los secretos existen solo durante el turno propio. */
export function vistaDe(estado: Estado, mesa: Mesa, presente: number | null, clima: Clima): Vista {
  presente = quienMira(estado, presente)
  const ajeno = presente !== turnoDe(estado) && comparten(estado)
  return { ...vistaPara(estado, ajeno ? null : presente), ...clima, territorios: mesa }
}

// ---------- Empezar, seguir, salir ----------

function abrir(estado: Estado, eventos: Evento[], marcas: number[], vieron: number[] = []): void {
  const humanos = estado.jugadores.filter((j) => j.control === 'humano')
  poner({ pantalla: 'partida', estado, mesa: estado.territorios, clima: climaDe(estado), eventos, marcas, vieron, presente: humanos.length === 1 ? humanos[0]!.id : null, ...LIMPIO, tirada: null, animando: false })
  guardar()
  seguir()
}
export function empezar(cfg: Configuracion): void {
  despertarSonido()
  guardarMesa(cfg)
  const semilla = crypto.getRandomValues(new Int32Array(1))[0]!
  const { estado, eventos } = crearPartida({ semilla, ...cfg })
  abrir(estado, eventos, [])
}
export function continuar(): void {
  const g = partidaGuardada()
  if (g) abrir(g.estado, g.eventos, g.marcas, g.vieron)
}
export function revancha(): void {
  const { jugadores, opciones } = leer().estado
  empezar({ jugadores: jugadores.map(({ nombre: n, casa, control }) => ({ nombre: n, casa, control })), opciones })
}
export function irAlInicio(): void {
  vuelta++
  if (leer().animando) saltear()
  poner({ pantalla: 'inicio', ...LIMPIO })
}
export function tomarDispositivo(): void {
  despertarSonido()
  const { estado, vieron } = leer()
  poner({ presente: leFaltaMirar(estado, vieron) ?? turnoDe(estado), ...LIMPIO })
}
/** Ya vio su objetivo: le toca a la próxima persona, o arranca el reparto. */
export function objetivoVisto(): void {
  const { estado, vieron } = leer(), quien = leFaltaMirar(estado, vieron)
  if (quien === null) return
  poner({ vieron: [...vieron, quien], ...(comparten(estado) && { presente: null }) })
  guardar()
  seguir()
}
export function ponerEscena(estado: Estado, desde: string | null, hacia: string | null, eventos: Evento[] = []): void {
  ensayo = true
  poner({ pantalla: 'partida', estado, mesa: estado.territorios, clima: climaDe(estado), eventos, marcas: [], vieron: estado.orden, presente: turnoDe(estado), ...LIMPIO, desde, hacia })
}
let avisado = false
function guardar(): void {
  if (ensayo) return
  const { estado, eventos, marcas, vieron } = leer()
  if (estado.fase === 'fin') return borrarPartida()
  if (!guardarPartida({ v: 1, estado, eventos, marcas, vieron }) && !avisado) {
    avisado = true
    avisar('Este navegador no deja guardar la partida: si cerrás, se pierde.')
  }
}

let reloj = 0
export function avisar(texto: string): void {
  clearTimeout(reloj)
  poner({ aviso: texto })
  reloj = window.setTimeout(() => poner({ aviso: null }), 2600)
}

// ---------- Jugar ----------

/** Con esto sobra para el registro y para el "mientras tanto". */
const MEMORIA = 400

export async function jugar(accion: Accion): Promise<void> {
  const { estado, animando } = leer()
  if (animando) return
  despertarSonido()
  let paso
  try {
    paso = aplicar(estado, accion)
  } catch (err) {
    if (err instanceof AccionInvalida) return avisar(err.message)
    throw err
  }
  const mia = vuelta
  poner((j) => {
    const todos = [...j.eventos, ...paso.eventos], sobran = Math.max(0, todos.length - MEMORIA)
    // Mientras alguien juega, su marca avanza con cada jugada: queda clavada en la última.
    const marcas = estado.jugadores.map((x) => Math.max(0, (x.id === accion.jugador ? todos.length : j.marcas[x.id] ?? 0) - sobran))
    return { estado: paso.estado, animando: true, aviso: null, modo: null, tirada: esHumano(estado, accion.jugador) ? null : j.tirada, eventos: todos.slice(sobran), marcas }
  })
  // Se guarda antes de animar: cerrar la página en medio de un combate no vuelve a tirar los dados.
  guardar()
  const t0 = performance.now()
  try {
    await escenario?.reproducir(paso.eventos, ritmo(estado, accion, paso.eventos))
  } finally {
    // Pase lo que pase con la animación, la mesa termina igual que el motor. Salvo que ya se haya abierto otra partida.
    if (leer().estado === paso.estado) poner({ animando: false, mesa: paso.estado.territorios, clima: climaDe(paso.estado), duracion: Math.round(performance.now() - t0), ...seleccion(paso.estado, accion) })
    else if (mia === vuelta) poner({ animando: false })
  }
  if (mia === vuelta) seguir()
}

/** Lo que hace un bot pasa rápido, salvo los dados: esos se leen siempre igual. */
function ritmo(e: Estado, a: Accion, eventos: readonly Evento[]): Velocidad {
  const { velocidad } = leer()
  if (velocidad === 'instantanea' || esHumano(e, a.jugador)) return velocidad
  if (e.fase === 'ubicacion') return 'instantanea'
  return eventos.some((ev) => ev.tipo === 'dados_tirados') ? velocidad : 'rapida'
}

/** Cambia cada vez que se abre o se deja una partida: corta a los bots que quedaron pensando. */
let vuelta = 0
/** Un respiro antes de cada ataque ajeno, para llegar a ver de dónde sale. El resto va de corrido. */
const PAUSA: Record<Velocidad, number> = { normal: 260, rapida: 110, instantanea: 0 }
/** En el reparto espera un poco más: es el rato que hay para deshacer. */
const PAUSA_REPARTO: Record<Velocidad, number> = { normal: 700, rapida: 350, instantanea: 0 }
/** Si le toca a un bot, juega solo. */
function seguir(): void {
  const { estado, velocidad, pantalla, vieron } = leer(), quien = turnoDe(estado)
  const control = estado.jugadores[quien]!.control
  const mia = ++vuelta
  if (pantalla !== 'partida' || estado.fase === 'fin' || control === 'humano' || leFaltaMirar(estado, vieron) !== null) return
  // El bot decide con lo mismo que vería una persona en su lugar.
  const accion = decidir(vistaPara(estado, quien), quien, control, Math.random)
  setTimeout(() => { if (mia === vuelta) void jugar(accion) }, accion.tipo === 'atacar' ? PAUSA[velocidad] : accion.tipo === 'elegir_pais' ? PAUSA_REPARTO[velocidad] : 0)
}

/** Qué queda elegido después de cada jugada: seguir atacando no tiene que costar toques de más. */
function seleccion(e: Estado, a: Accion): Pick<Juego, 'desde' | 'hacia'> {
  const { desde, hacia } = leer()
  const p = e.turno.pendiente
  const yo = turnoDe(e), nada = { desde: null, hacia: null }
  if (!esHumano(e, yo) || a.jugador !== yo) return nada
  if (p) return { desde: p.desde, hacia: p.hacia }
  const puede = (id: string): boolean => objetivosDeAtaque(e, yo, id).length > 0
  if (a.tipo === 'atacar' || a.tipo === 'relanzar' || (a.tipo === 'jugar_tactica' && e.fase === 'ataque')) {
    if (desde && hacia && motivoNoAtacar(e, yo, desde, hacia) === null) return { desde, hacia }
    return { desde: desde && puede(desde) ? desde : null, hacia: null }
  }
  if (a.tipo === 'ocupar' && hacia && puede(hacia)) return { desde: hacia, hacia: null }
  return nada
}

/** Territorios que se pueden tocar como próximo paso. */
export function posibles(v: Vista, desde: string | null, modo: Modo | null): string[] {
  const yo = turnoDe(v)
  if (v.fase === 'eleccion') return elegibles(v, yo)
  if (v.yo !== yo) return []
  if (modo) return modo.tipo === 'tactica' && modo.tactica === 'sabotaje' ? IDS.filter((id) => motivoNoSabotear(v, yo, id) === null) : territoriosDe(v, yo)
  if (!desde || v.turno.pendiente) return []
  if (v.fase === 'ataque') return objetivosDeAtaque(v, yo, desde)
  return v.fase === 'reagrupar' && v.turno.reagrupesRestantes > 0 ? [...cadenaPropia(v, yo, desde)].filter((id) => id !== desde) : []
}

export function tocar(id: string): void {
  const { estado, desde, animando, modo, vieron } = leer(), presente = quienMira(estado, leer().presente), yo = turnoDe(estado), t = estado.territorios[id]!
  if (animando) return apurar()
  if (presente !== yo || estado.fase === 'fin' || leFaltaMirar(estado, vieron) !== null) return
  if (estado.fase === 'eleccion') return void jugar({ tipo: 'elegir_pais', jugador: yo, territorio: id })
  if (modo) {
    void jugar(modo.tipo === 'comandante' ? { tipo: 'ubicar_comandante', jugador: yo, territorio: id } : { tipo: 'jugar_tactica', jugador: yo, carta: modo.carta, territorio: id })
    return
  }
  if (estado.fase === 'ubicacion' || estado.fase === 'refuerzos') {
    if (estado.jugadores[yo]!.porUbicar > 0) void jugar({ tipo: 'ubicar', jugador: yo, territorio: id, cantidad: 1 })
    return
  }
  if (estado.fase === 'carta') return avisar(estado.turno.levantadas.length ? 'Ya cerraste tus ataques: terminá el turno.' : 'Tocá el mazo para levantar tu carta.')
  // El toque que salteó un combate no elige nada.
  if (estado.turno.pendiente || performance.now() - salteoEn < 350) return
  if (id === desde) return poner({ desde: null, hacia: null })
  if (estado.fase === 'reagrupar') {
    if (!estado.turno.reagrupesRestantes) return avisar('Ya reagrupaste este turno.')
    if (desde && t.dueno === yo) {
      const motivo = motivoNoReagrupar(estado, yo, desde, id)
      return motivo ? avisar(motivo) : poner({ hacia: id })
    }
  } else if (desde && t.dueno !== yo) {
    const motivo = motivoNoAtacar(estado, yo, desde, id)
    return motivo ? avisar(motivo) : poner({ hacia: id })
  }
  if (t.dueno !== yo) return avisar(estado.fase === 'ataque' ? 'Primero elegí un país tuyo con 2 tropas o más.' : `${nombre(id)} no es tuyo.`)
  if (t.tropas < 2) return avisar(`En ${nombre(id)} hay una sola tropa: tiene que quedarse.`)
  poner({ desde: id, hacia: null })
}
export const elegirModo = (modo: Modo | null): void => poner({ modo, desde: null, hacia: null, aviso: null })

export function mejorTrio(v: Vista): number[] | null {
  const trio = mejorCanje(v.jugadores[turnoDe(v)]!.mano ?? [], v.canjes)
  return trio && trio.map((c) => c.id)
}
export function cambiarVelocidad(velocidad: Velocidad): void { try { localStorage.setItem(VELOCIDAD, velocidad) } catch { /* vale solo por esta vez */ } poner({ velocidad }) }
export function cambiarSonido(sonido: boolean): void { ponerSonido(sonido); if (sonido) despertarSonido(); poner({ sonido }) }
