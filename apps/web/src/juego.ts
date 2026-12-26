/**
 * La partida en pantalla. `estado` es la verdad del motor; `mesa` es lo que se está mostrando,
 * que durante una animación va un paso atrás.
 */
import {
  aplicar, cadenaPropia, jugadorActivo, mejorCanje, motivoNoAtacar, objetivosDeAtaque, vistaPara, AccionInvalida, nombre,
  type Accion, type Estado, type Evento, type Opciones, type Vista,
} from '@vendaval/engine'
import { create } from 'zustand'
import type { Escenario, Velocidad } from './animacion/escenario.ts'
import { mostrar, type Mesa } from './animacion/mostrar.ts'
import { ponerSonido, haySonido, despertarSonido } from './animacion/sonido.ts'
import { escenaDeMuestra } from './demo.ts'

const guardada = localStorage.getItem('vendaval.velocidad')
interface Juego {
  estado: Estado
  mesa: Mesa
  eventos: Evento[]
  desde: string | null
  hacia: string | null
  animando: boolean
  aviso: string | null
  velocidad: Velocidad
  sonido: boolean
  /** Lo que tardó la última animación, para la página de prueba. */
  duracion: number
}
export const usarJuego = create<Juego>()(() => ({
  ...arrancar(), animando: false, aviso: null, duracion: 0,
  velocidad: guardada === 'rapida' || guardada === 'instantanea' ? guardada : 'normal',
  sonido: haySonido(),
}))
const { setState: poner, getState: leer } = usarJuego

function arrancar(opciones?: Partial<Opciones>): Pick<Juego, 'estado' | 'mesa' | 'eventos' | 'desde' | 'hacia'> {
  const e = escenaDeMuestra(opciones)
  return { estado: e.estado, mesa: e.estado.territorios, eventos: e.eventos, desde: e.desde, hacia: e.hacia }
}

let escenario: Escenario | null = null
export const conectarEscenario = (e: Escenario | null): void => { escenario = e }
export const saltear = (): void => escenario?.saltear()
export const aplicarAMesa = (ev: Evento): void => poner((j) => ({ mesa: mostrar(j.mesa, ev) }))
export const bajaEnMesa = (id: string): void => poner((j) => ({ mesa: { ...j.mesa, [id]: { ...j.mesa[id]!, tropas: j.mesa[id]!.tropas - 1 } } }))

/** Lo que ve quien tiene el turno, con la mesa tal como se está mostrando. */
export function vistaDe(estado: Estado, mesa: Mesa): Vista {
  return { ...vistaPara(estado, jugadorActivo(estado)), territorios: mesa }
}

let reloj = 0
export function avisar(texto: string): void {
  clearTimeout(reloj)
  poner({ aviso: texto })
  reloj = window.setTimeout(() => poner({ aviso: null }), 2600)
}

export async function jugar(accion: Accion): Promise<void> {
  const { estado, animando, velocidad } = leer()
  if (animando) return
  despertarSonido()
  let paso
  try {
    paso = aplicar(estado, accion)
  } catch (err) {
    if (err instanceof AccionInvalida) return avisar(err.message)
    throw err
  }
  poner((j) => ({ estado: paso.estado, animando: true, aviso: null, eventos: [...j.eventos, ...paso.eventos] }))
  const t0 = performance.now()
  try {
    await escenario?.reproducir(paso.eventos, velocidad)
  } finally {
    // Pase lo que pase con la animación, la mesa termina igual que el motor.
    poner({ animando: false, mesa: paso.estado.territorios, duracion: Math.round(performance.now() - t0), ...seleccion(paso.estado, accion) })
  }
}

/** Qué queda elegido después de cada jugada: seguir atacando no tiene que costar toques de más. */
function seleccion(e: Estado, a: Accion): Pick<Juego, 'desde' | 'hacia'> {
  const { desde, hacia } = leer()
  const p = e.turno.pendiente
  if (p) return { desde: p.desde, hacia: p.hacia }
  const yo = jugadorActivo(e)
  if (a.tipo === 'atacar' || a.tipo === 'relanzar') {
    if (desde && hacia && motivoNoAtacar(e, yo, desde, hacia) === null) return { desde, hacia }
    return { desde: desde && objetivosDeAtaque(e, yo, desde).length && e.territorios[desde]!.tropas > 1 ? desde : null, hacia: null }
  }
  if (a.tipo === 'ocupar' && hacia && e.territorios[hacia]!.tropas > 1 && objetivosDeAtaque(e, yo, hacia).length) return { desde: hacia, hacia: null }
  return { desde: null, hacia: null }
}

/** Territorios que se pueden elegir como segundo paso, según la fase. */
export function posibles(v: Vista, desde: string | null): string[] {
  if (!desde || v.turno.pendiente) return []
  const yo = jugadorActivo(v)
  if (v.fase === 'ataque') return objetivosDeAtaque(v, yo, desde)
  return v.fase === 'reagrupar' && v.turno.reagrupesRestantes > 0 ? [...cadenaPropia(v, yo, desde)] : []
}

export function tocar(id: string): void {
  const { estado, mesa, desde, animando } = leer()
  if (animando) return saltear()
  const v = vistaDe(estado, mesa), yo = jugadorActivo(estado), t = estado.territorios[id]!
  if (estado.fase === 'refuerzos' || estado.fase === 'descarte') {
    if (estado.jugadores[yo]!.porUbicar > 0) void jugar({ tipo: 'ubicar', jugador: yo, territorio: id, cantidad: 1 })
    return
  }
  if (estado.turno.pendiente || estado.fase === 'fin') return
  if (posibles(v, desde).includes(id)) return poner({ hacia: id })
  if (id === desde) return poner({ desde: null, hacia: null })
  if (t.dueno === yo) {
    if (t.tropas < 2) return avisar(`En ${nombre(id)} hay una sola tropa: tiene que quedarse.`)
    if (estado.fase === 'reagrupar' && !estado.turno.reagrupesRestantes) return avisar('Ya reagrupaste este turno.')
    return poner({ desde: id, hacia: null })
  }
  if (desde && estado.fase === 'ataque') return avisar(motivoNoAtacar(estado, yo, desde, id) ?? '')
  avisar(estado.fase === 'ataque' ? 'Primero elegí un país tuyo con 2 tropas o más.' : `${nombre(id)} no es tuyo.`)
}
export const soltarSeleccion = (): void => poner({ desde: null, hacia: null })

export function mejorTrio(e: Estado): number[] | null {
  const trio = mejorCanje(e.jugadores[jugadorActivo(e)]!.mano, e.canjes)
  return trio && trio.map((c) => c.id)
}
export function escenaNueva(opciones?: Partial<Opciones>): void {
  if (leer().animando) saltear()
  poner({ ...arrancar({ ...leer().estado.opciones, ...opciones }), aviso: null })
}
export function ponerEscena(estado: Estado, desde: string | null, hacia: string | null): void {
  poner({ estado, mesa: estado.territorios, eventos: [], desde, hacia, aviso: null })
}
export function cambiarVelocidad(velocidad: Velocidad): void { localStorage.setItem('vendaval.velocidad', velocidad); poner({ velocidad }) }
export function cambiarSonido(sonido: boolean): void { ponerSonido(sonido); if (sonido) despertarSonido(); poner({ sonido }) }
