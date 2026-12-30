/** Lo que viaja entre cada dispositivo y el servidor. */
import type { Accion, Casa, Control, Estilo, Evento, Opciones, Vista } from '@vendaval/engine'

/** El nombre de la sala en Colyseus. Su `roomId` es el código de cuatro letras. */
export const SALA = 'sala'
/** Con qué código vuelve un rechazo al entrar. Es también el estado HTTP. `afuera`: no tiene sentido reintentar. */
export const CODIGO = { rechazo: 409, afuera: 410 } as const

/**
 * Cómo se conecta un dispositivo. `crear` abre la sala; los demás entran por su código (`joinById`).
 * Lo que no es `t` ni `codigo` viaja en las opciones, y es lo que mira el servidor.
 */
export type Saludo =
  | { t: 'crear'; nombre: string; casa: Casa }
  /** Para ver qué colores quedan antes de entrar. */
  | { t: 'mirar'; codigo: string }
  | { t: 'entrar'; codigo: string; nombre: string; casa: Casa }
  /** Recuperar el lugar propio después de recargar o perder la conexión. */
  | { t: 'volver'; codigo: string; llave: string }

/** Cada mensaje de Colyseus lleva `t` como tipo y el objeto entero como contenido. */
export type AlServidor =
  /** Quien estaba mirando se sienta. */
  | { t: 'entrar'; nombre: string; casa: Casa }
  | { t: 'salir' }
  // Solo quien creó la sala, salvo el modo (`opciones.equipos`) y el equipo propio, que los elige cualquiera:
  | { t: 'sumar_bot'; nivel: 'tranquilo' | 'picante' }
  | { t: 'sacar'; lugar: number }
  | { t: 'opciones'; opciones: Partial<Opciones> }
  /** Pasa a esa persona al otro equipo; si está lleno, cambia de lugar con quien se sumó último. */
  | { t: 'cambiar_equipo'; lugar: number }
  | { t: 'empezar' }
  | { t: 'reemplazar'; lugar: number }
  | { t: 'revancha' }
  /** `n` es el último paso que vio: una jugada pensada sobre una mesa vieja no vale. */
  | { t: 'jugar'; n: number; accion: Accion }

export interface Lugar {
  nombre: string
  casa: Casa
  control: Control
  /** Cómo juega, si es un bot. */
  estilo: Estilo | null
  conectado: boolean
  /** Un bot juega por esta persona hasta que vuelva. */
  suplente: boolean
  /** 0 o 1: cuenta solo en 2 contra 2. */
  equipo: number
}
export interface SalaVista {
  codigo: string
  /** Tu lugar; null si todavía no entraste. Quien creó la sala es siempre el 0. */
  yo: number | null
  lugares: Lugar[]
  opciones: Opciones
  empezada: boolean
  /** Dirección en la red de la casa, para el link y el QR. */
  direccion: string
}
export interface PasoVisto { n: number; accion: { tipo: Accion['tipo']; jugador: number } | null; eventos: Evento[]; vista: Vista }

/** El reloj del turno, en milisegundos. Se manda cuando cambia; entre medio, cada pantalla descuenta sola. */
export interface RelojVisto {
  jugador: number
  resta: number
  /** Cuánto falta para que empiece a correr: mientras se ven los dados está quieto. */
  espera: number
  /** Falso si se cortó quien tiene que jugar. */
  corre: boolean
}

export type AlDispositivo =
  | { t: 'adentro'; codigo: string; llave: string }
  | { t: 'sala'; sala: SalaVista }
  /** La mesa entera, sin animar: al empezar y al volver. */
  | { t: 'foto'; n: number; vista: Vista; eventos: Evento[] }
  | ({ t: 'paso' } & PasoVisto)
  /** null: se juega sin límite, o le toca a un bot. */
  | { t: 'reloj'; reloj: RelojVisto | null }
  /** `afuera`: ya no estás en esa sala, no tiene sentido reintentar. */
  | { t: 'error'; texto: string; afuera: boolean }
