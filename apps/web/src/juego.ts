/**
 * La partida en pantalla. `estado` es la verdad del motor; `mesa` es lo que se está mostrando,
 * que durante una animación va un paso atrás.
 * En línea, `estado` es la vista que mandó el servidor: no tiene nada ajeno, y las jugadas las resuelve él.
 */
import { nombreCorto,
  aplicar, blancosDe, catapultasListas, crearPartida, decidir, destinosDe, elegibles, IDS, mejorCanje, motivoNoAtacar, motivoNoCargar, motivoNoConstruir, motivoNoDisparar, motivoNoReagrupar, motivoNoSabotear,
  nombre, objetivosDeAtaque, sonCompaneros, territoriosDe, turnoDe, vistaPara, AccionInvalida,
  type Accion, type Estado, type Evento, type Obra, type Tablero, type Tactica, type Vista,
} from '@vendaval/engine'
import type { PasoVisto, RelojVisto } from '@vendaval/server/protocolo'
import { create } from 'zustand'
import type { Escenario, Tirada, Velocidad } from './animacion/escenario.ts'
import { mostrar, type Mesa } from './animacion/mostrar.ts'
import { audioGuardado, despertarSonido, ponerAudio, type Audio } from './animacion/sonido.ts'
import { soltarGiro } from './pantalla.ts'
import { borrarPartida, guardarMesa, guardarPartida, partidaGuardada, type Mesa as Configuracion } from './guardado.ts'

/** Cuando hay que tocar un país para algo que no es atacar ni mover. */
export type Modo = { tipo: 'tactica'; carta: number; tactica: Tactica } | { tipo: 'comandante' } | { tipo: 'construir'; obra: Obra | null } | { tipo: 'disparar' }
export type Clima = Pick<Estado, 'terreno' | 'pronostico' | 'ronda'>
const climaDe = ({ terreno, pronostico, ronda }: Clima): Clima => ({ terreno, pronostico, ronda })
export interface Reloj { clave: string; jugador: number; resta: number; desde: number | null }
interface Juego {
  pantalla: 'inicio' | 'partida'
  /** Se juega por sala: este dispositivo es de una sola persona. */
  enLinea: boolean
  /** Se mandó una jugada y todavía no contestó el servidor. */
  enviando: boolean
  estado: Estado | Vista
  mesa: Mesa
  /** La condición del terreno que se está mostrando: cambia a mitad de su anuncio. */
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
  audio: Audio
  /** El tiempo del turno, si se juega con límite. `desde`: cuándo empezó a correr; null, en pausa. */
  reloj: Reloj | null
  /** A quién se le acaba de terminar el tiempo, mientras se avisa. */
  seAcabo: { nombre: string; n: number } | null
  /** Las páginas de prueba no guardan nada ni corren contra el reloj. */
  ensayo: boolean
  /** Lo que tardó la última animación, para la página de prueba. */
  duracion: number
}
const VELOCIDAD = 'vendaval.velocidad'
const guardada = localStorage.getItem(VELOCIDAD)
const vacia = crearPartida({ semilla: 1, jugadores: [{ nombre: '', casa: 'brasa', control: 'humano' }, { nombre: '', casa: 'petrel', control: 'humano' }] }).estado
const LIMPIO = { desde: null, hacia: null, modo: null, aviso: null } as const

export const usarJuego = create<Juego>()(() => ({
  pantalla: 'inicio', enLinea: false, enviando: false, estado: vacia, mesa: vacia.territorios, clima: climaDe(vacia), eventos: [], marcas: [], presente: null, vieron: [], ...LIMPIO, tirada: null, animando: false, duracion: 0, reloj: null, seAcabo: null, ensayo: false,
  velocidad: guardada === 'rapida' || guardada === 'instantanea' ? guardada : 'normal',
  audio: audioGuardado(),
}))
const { setState: poner, getState: leer } = usarJuego
/** El estado completo. Existe solo cuando se juega en este dispositivo. */
const local = (): Estado => leer().estado as Estado

let escenario: Escenario | null = null
export const conectarEscenario = (e: Escenario | null): void => { escenario = e }
let salteoEn = -1000
export const saltear = (): void => { salteoEn = performance.now(); escenario?.saltear() }
/** Un toque en el mapa mientras pasa algo. En un combate, corta la pausa de los dados y nada más. */
export const apurar = (): void => { if (performance.now() - salteoEn > 350) { salteoEn = performance.now(); escenario?.apurar() } }
export const mostrarTirada = (tirada: Tirada): void => poner({ tirada })
/** Una carta levantada se da vuelta en pantalla solo si quien juega es la única persona del dispositivo. */
export const seVeLaCarta = (jugador: number): boolean => { const { estado, enLinea, presente } = leer(); return enLinea ? jugador === presente : esHumano(estado, jugador) && !comparten(estado) }
export const aplicarAMesa = (ev: Evento): void => poner((j) => ({ mesa: mostrar(j.mesa, ev), ...(ev.tipo === 'terreno_cambio' && { clima: climaDe(ev) }) }))
export const bajaEnMesa = (id: string): void => poner((j) => ({ mesa: { ...j.mesa, [id]: { ...j.mesa[id]!, tropas: j.mesa[id]!.tropas - 1 } } }))

// ---------- Quién juega y quién mira ----------

export { turnoDe }
const esHumano = (t: Tablero, j: number): boolean => t.jugadores[j]!.control === 'humano'
export const comparten = (t: Tablero): boolean => !leer().enLinea && t.jugadores.filter((j) => j.control === 'humano').length > 1
/** Hay que pasarle el dispositivo a otra persona antes de seguir. */
export const faltaPasar = (e: Tablero, presente: number | null): boolean => !leer().enLinea && e.fase !== 'eleccion' && e.fase !== 'fin' && esHumano(e, turnoDe(e)) && presente !== turnoDe(e)

/** Antes de repartir, cada persona mira su objetivo; en equipos no hay. A quién le falta; null si ya está. */
export const leFaltaMirar = (e: Tablero, vieron: readonly number[]): number | null =>
  !leer().enLinea && !e.opciones.equipos && e.fase === 'eleccion' ? e.orden.find((id) => esHumano(e, id) && !vieron.includes(id)) ?? null : null
/** El reparto es público y va sin traspasos: el dispositivo es de quien elige. */
export function quienMira(e: Tablero, presente: number | null): number | null {
  if (e.fase !== 'eleccion' || !comparten(e)) return presente
  return esHumano(e, turnoDe(e)) ? turnoDe(e) : null
}

/** Lo que puede ver quien tiene el dispositivo. Si se comparte, los secretos existen solo durante el turno propio. */
export function vistaDe(estado: Estado | Vista, mesa: Mesa, presente: number | null, clima: Clima): Vista {
  if ('yo' in estado) return { ...estado, ...clima, territorios: mesa }
  presente = quienMira(estado, presente)
  const ajeno = presente !== turnoDe(estado) && comparten(estado)
  return { ...vistaPara(estado, ajeno ? null : presente, !comparten(estado)), ...clima, territorios: mesa }
}

// ---------- Empezar, seguir, salir ----------

function abrir(estado: Estado, eventos: Evento[], marcas: number[], vieron: number[] = [], reloj: Reloj | null = null): void {
  const humanos = estado.jugadores.filter((j) => j.control === 'humano')
  poner({ pantalla: 'partida', enLinea: false, enviando: false, estado, mesa: estado.territorios, clima: climaDe(estado), eventos, marcas, vieron, presente: humanos.length === 1 ? humanos[0]!.id : null, ...LIMPIO, tirada: null, animando: false, reloj, seAcabo: null })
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
  // El reloj vuelve con lo que le quedaba.
  if (g) abrir(g.estado, g.eventos, g.marcas, g.vieron, g.reloj && { ...g.reloj, jugador: turnoDe(g.estado), desde: null })
}
export function revancha(): void {
  if (leer().enLinea) return remoto?.revancha()
  const { jugadores, opciones } = leer().estado
  empezar({ jugadores: jugadores.map(({ nombre: n, casa, control, equipo, estilo }) => ({ nombre: n, casa, control, estilo, ...(equipo !== null && { equipo }) })), opciones })
}
export function irAlInicio(): void {
  vuelta++
  soltarGiro()
  if (leer().animando) saltear()
  if (leer().enLinea) { cola = []; remoto?.salir() }
  poner({ pantalla: 'inicio', enLinea: false, enviando: false, animando: false, seAcabo: null, ...LIMPIO })
}
export function tomarDispositivo(): void {
  despertarSonido()
  const { vieron } = leer(), estado = local()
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
  // El reloj se ve quieto: así las capturas salen siempre iguales.
  const reloj: Reloj = { clave: '', jugador: turnoDe(estado), resta: 107_000, desde: null }
  poner({ ensayo: true, reloj, pantalla: 'partida', estado, mesa: estado.territorios, clima: climaDe(estado), eventos, marcas: [], vieron: estado.orden, presente: turnoDe(estado), ...LIMPIO, desde, hacia })
}
let avisado = false
function guardar(): void {
  const { eventos, marcas, vieron, ensayo, reloj: r } = leer(), estado = local()
  if (ensayo) return
  if (estado.fase === 'fin') return borrarPartida()
  if (!guardarPartida({ v: 1, estado, eventos, marcas, vieron, ...(r && { reloj: { clave: r.clave, resta: Math.max(0, r.resta - (r.desde === null ? 0 : performance.now() - r.desde)) } }) }) && !avisado) {
    avisado = true
    avisar('Este navegador no deja guardar la partida: si cerrás, se pierde.')
  }
}

/** Al cerrar la página, para que recargar no devuelva el tiempo gastado. */
export const guardarReloj = (): void => { const { pantalla, enLinea } = leer(); if (pantalla === 'partida' && !enLinea) guardar() }

let borraAviso = 0
export function avisar(texto: string): void {
  clearTimeout(borraAviso)
  poner({ aviso: texto })
  borraAviso = window.setTimeout(() => poner({ aviso: null }), 2600)
}
let borraCartel = 0
function avisarTiempo(t: Tablero, eventos: readonly Evento[]): void {
  const ev = eventos.find((x) => x.tipo === 'tiempo_agotado')
  if (!ev) return
  clearTimeout(borraCartel)
  poner({ seAcabo: { nombre: nombreCorto(t.jugadores[ev.jugador]!.nombre), n: performance.now() } })
  borraCartel = window.setTimeout(() => poner({ seAcabo: null }), 3600)
}

// ---------- En línea ----------

/** El servidor avisa cuando cambia; entre medio se descuenta acá. */
export function recibirReloj(r: RelojVisto | null): void {
  poner({ reloj: r && { clave: '', jugador: r.jugador, resta: r.resta, desde: r.corre ? performance.now() + r.espera : null } })
}
/** Sin conexión, el servidor lo frena: acá también. */
export function frenarReloj(): void {
  const { reloj: r, enLinea } = leer()
  if (enLinea && r?.desde != null) poner({ reloj: { ...r, resta: Math.max(0, r.resta - Math.max(0, performance.now() - r.desde)), desde: null } })
}
/** Lo que `sala.ts` sabe hacer con el servidor. */
export interface Remoto { jugar: (a: Accion) => boolean; salir: () => void; revancha: () => void }
let remoto: Remoto | null = null
export const conectarRemoto = (r: Remoto): void => { remoto = r }
/** La mesa entera (`foto`) o una jugada para animar. */
type Llegada = { foto: true; vista: Vista; eventos: Evento[] } | ({ foto: false } & PasoVisto)
let cola: Llegada[] = []
let mostrando = false

export function recibirFoto(vista: Vista, eventos: Evento[]): void {
  // Lo que faltaba ver ya está en la foto.
  cola = [{ foto: true, vista, eventos }]
  if (leer().animando) saltear()
  void vaciarCola()
}
export function recibirPaso(p: PasoVisto): void {
  if (!leer().enLinea && !cola.length) return
  cola.push({ foto: false, ...p })
  // Con la pantalla apagada no hay nada que animar: al volver, ya está al día.
  if (document.hidden && leer().animando) saltear()
  void vaciarCola()
}
export const noSalio = (): void => poner({ enviando: false })
/** El servidor no espera a nadie: acá se muestran las jugadas en orden, y más rápido si se juntaron varias. */
async function vaciarCola(): Promise<void> {
  if (mostrando) return
  mostrando = true
  try {
    for (let x = cola.shift(); x; x = cola.shift()) {
      if (x.foto) { vuelta++; ponerFoto(x.vista, x.eventos); continue }
      const { estado } = leer(), { vista, eventos, accion } = x
      poner((j) => ({ estado: vista, animando: true, enviando: false, aviso: null, modo: null, tirada: accion && esHumano(estado, accion.jugador) ? null : j.tirada, eventos: [...j.eventos, ...eventos].slice(-MEMORIA) }))
      const suya = accion ? ritmo(estado, accion, eventos) : 'instantanea', dados = eventos.some((ev) => ev.tipo === 'dados_tirados')
      const atraso = cola.length
      await animar(vista, eventos, accion, document.hidden || atraso >= (dados ? 6 : 4) ? 'instantanea' : atraso >= 2 && suya === 'normal' ? 'rapida' : suya, vuelta)
    }
  } finally { mostrando = false }
}
function ponerFoto(vista: Vista, eventos: Evento[]): void {
  const { desde, hacia, estado, enLinea } = leer()
  // Si nada cambió mientras no había conexión, queda elegido lo que estaba.
  const igual = enLinea && JSON.stringify(estado) === JSON.stringify(vista)
  poner({ pantalla: 'partida', enLinea: true, enviando: false, estado: vista, mesa: vista.territorios, clima: climaDe(vista), eventos, marcas: [], vieron: [], presente: vista.yo, ...LIMPIO, ...(igual ? { desde, hacia } : { tirada: null }), animando: false })
}

// ---------- Jugar ----------

/** Con esto sobra para el registro y para el "mientras tanto". */
const MEMORIA = 400

export async function jugar(accion: Accion): Promise<void> {
  const { animando, enLinea, enviando } = leer()
  if (animando || enviando) return
  despertarSonido()
  if (enLinea) {
    // El servidor contesta con el paso ya resuelto, igual para todos.
    if (remoto?.jugar(accion)) poner({ enviando: true, aviso: null })
    else avisar('Sin conexión: tu jugada no salió.')
    return
  }
  const estado = local()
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
  await animar(paso.estado, paso.eventos, accion, ritmo(estado, accion, paso.eventos), mia)
  if (mia === vuelta) seguir()
}

async function animar(queda: Estado | Vista, eventos: readonly Evento[], accion: Pick<Accion, 'tipo' | 'jugador'> | null, velocidad: Velocidad, mia: number): Promise<void> {
  const t0 = performance.now()
  avisarTiempo(queda, eventos)
  try {
    await escenario?.reproducir(eventos, velocidad)
  } finally {
    // Pase lo que pase con la animación, la mesa termina igual que el motor. Salvo que ya se haya abierto otra partida.
    if (leer().estado === queda) poner({ animando: cola.length > 0, mesa: queda.territorios, clima: climaDe(queda), duracion: Math.round(performance.now() - t0), ...(accion ? seleccion(queda, accion) : {}) })
    else if (mia === vuelta) poner({ animando: false })
  }
}

/** Lo que hace un bot pasa rápido, salvo los dados, los disparos y los pactos: esos se ven siempre igual. */
function ritmo(e: Tablero, a: Pick<Accion, 'jugador'>, eventos: readonly Evento[]): Velocidad {
  const { velocidad } = leer()
  if (velocidad === 'instantanea' || esHumano(e, a.jugador)) return velocidad
  if (e.fase === 'ubicacion') return 'instantanea'
  return eventos.some((ev) => ev.tipo === 'dados_tirados' || ev.tipo === 'catapulta_disparada' || ev.tipo === 'pacto_firmado' || ev.tipo === 'pacto_roto') ? velocidad : 'rapida'
}

/** Cambia cada vez que se abre o se deja una partida: corta a los bots que quedaron pensando. */
let vuelta = 0
/** Un respiro antes de cada ataque ajeno, para llegar a ver de dónde sale. El resto va de corrido. */
const PAUSA: Record<Velocidad, number> = { normal: 260, rapida: 110, instantanea: 0 }
/** En el reparto espera un poco más: es el rato que hay para deshacer. */
const PAUSA_REPARTO: Record<Velocidad, number> = { normal: 700, rapida: 350, instantanea: 0 }
/** Si le toca a un bot, juega solo. */
function seguir(): void {
  const { velocidad, pantalla, vieron, enLinea } = leer(), estado = local(), quien = turnoDe(estado)
  const control = estado.jugadores[quien]!.control
  const mia = ++vuelta
  if (enLinea || pantalla !== 'partida' || estado.fase === 'fin' || control === 'humano' || leFaltaMirar(estado, vieron) !== null) return
  // El bot decide con lo mismo que vería una persona en su lugar.
  const accion = decidir(vistaPara(estado, quien, !comparten(estado)), quien, control, Math.random)
  setTimeout(() => { if (mia === vuelta) void jugar(accion) }, accion.tipo === 'atacar' || accion.tipo === 'disparar' ? PAUSA[velocidad] : accion.tipo === 'elegir_pais' ? PAUSA_REPARTO[velocidad] : 0)
}

/** Qué queda elegido después de cada jugada: seguir atacando no tiene que costar toques de más. */
function seleccion(e: Tablero, a: Pick<Accion, 'tipo' | 'jugador'>): Pick<Juego, 'desde' | 'hacia'> {
  const { desde, hacia, enLinea, presente } = leer()
  const p = e.turno.pendiente
  const yo = turnoDe(e), nada = { desde: null, hacia: null }
  if (!esHumano(e, yo) || a.jugador !== yo || (enLinea && yo !== presente)) return nada
  if (p) return { desde: p.desde, hacia: p.hacia }
  const puede = (id: string): boolean => objetivosDeAtaque(e, yo, id).length > 0
  if (a.tipo === 'atacar' || a.tipo === 'relanzar' || a.tipo === 'disparar' || (a.tipo === 'jugar_tactica' && e.fase === 'ataque')) {
    if (desde && hacia && motivoNoAtacar(e, yo, desde, hacia) === null) return { desde, hacia }
    return { desde: desde && puede(desde) ? desde : null, hacia: null }
  }
  if (a.tipo === 'ocupar' && hacia && puede(hacia)) return { desde: hacia, hacia: null }
  return nada
}

/** Territorios que se pueden tocar como próximo paso. */
export function posibles(v: Vista, desde: string | null, modo: Modo | null): string[] {
  const yo = turnoDe(v)
  if (v.fase === 'eleccion' && !leer().enLinea) return elegibles(v, yo)
  if (v.yo !== yo) return []
  if (v.fase === 'eleccion') return elegibles(v, yo)
  if (modo?.tipo === 'construir') return IDS.filter((id) => modo.obra && motivoNoConstruir(v, yo, id, modo.obra) === null)
  if (modo?.tipo === 'disparar') return desde ? blancosDe(v, yo, desde) : catapultasListas(v, yo)
  if (modo) return modo.tipo === 'tactica' && modo.tactica === 'sabotaje' ? IDS.filter((id) => motivoNoSabotear(v, yo, id) === null) : territoriosDe(v, yo)
  if (!desde || v.turno.pendiente) return []
  if (v.fase === 'ataque') return objetivosDeAtaque(v, yo, desde)
  return v.fase === 'reagrupar' && v.turno.reagrupesRestantes > 0 ? destinosDe(v, yo, desde).filter((id) => id !== desde) : []
}

export function tocar(id: string): void {
  const { estado, desde, animando, modo, vieron } = leer(), presente = quienMira(estado, leer().presente), yo = turnoDe(estado), t = estado.territorios[id]!
  if (animando) return apurar()
  if (presente !== yo || estado.fase === 'fin' || leFaltaMirar(estado, vieron) !== null) return
  if (estado.fase === 'eleccion') return void jugar({ tipo: 'elegir_pais', jugador: yo, territorio: id })
  if (modo?.tipo === 'construir') return modo.obra ? void jugar({ tipo: 'construir', jugador: yo, territorio: id, obra: modo.obra }) : avisar('Primero elegí qué vas a construir.')
  if (modo?.tipo === 'disparar') {
    // Los países propios solo sirven para elegir otra catapulta.
    if (t.dueno === yo) {
      const motivo = motivoNoCargar(estado, yo, id)
      return motivo ? avisar(motivo) : poner({ desde: id, hacia: null, aviso: null })
    }
    if (!desde) return avisar('Primero tocá una catapulta tuya.')
    const motivo = motivoNoDisparar(estado, yo, desde, id, 'tropas')
    return motivo && motivoNoDisparar(estado, yo, desde, id, 'castillo') ? avisar(motivo) : poner({ hacia: id, aviso: null })
  }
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
    if (desde && (t.dueno === yo || sonCompaneros(estado, yo, t.dueno))) {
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
/** Prepara el tiro. Con una sola catapulta lista, o con la suya ya elegida, falta solo el blanco. */
export function apuntar(): void {
  const { estado, desde } = leer(), listas = catapultasListas(estado, turnoDe(estado))
  poner({ modo: { tipo: 'disparar' }, desde: desde && listas.includes(desde) ? desde : listas.length === 1 ? listas[0]! : null, hacia: null, aviso: null })
}
export const elegirModo = (modo: Modo | null): void => poner({ modo, desde: null, hacia: null, aviso: null })

export function mejorTrio(v: Vista): number[] | null {
  const trio = mejorCanje(v.jugadores[turnoDe(v)]!.mano ?? [], v.canjes)
  return trio && trio.map((c) => c.id)
}
export function cambiarVelocidad(velocidad: Velocidad): void { try { localStorage.setItem(VELOCIDAD, velocidad) } catch { /* vale solo por esta vez */ } poner({ velocidad }) }
export function cambiarAudio(audio: Audio): void { ponerAudio(audio); despertarSonido(); poner({ audio }) }
export const hayAudio = (a: Audio): boolean => a.musica.si || a.efectos.si
let antes: Audio | null = null
/** El botón de la franja calla todo, y al volver a tocarlo queda como estaba. */
export function callarTodo(): void {
  const { audio: a } = leer(), poner2 = (musica: boolean, efectos: boolean): void => cambiarAudio({ musica: { ...a.musica, si: musica }, efectos: { ...a.efectos, si: efectos } })
  if (hayAudio(a)) { antes = a; poner2(false, false) } else poner2(antes?.musica.si ?? true, antes?.efectos.si ?? true)
}
