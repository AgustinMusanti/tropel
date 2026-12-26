/**
 * La pantalla del celular: se juega siempre acostado y, donde se puede, a pantalla completa.
 * Donde el navegador no deja bloquear la orientación, la interfaz se gira por CSS (`data-girado` en `.marco`).
 */
import { create } from 'zustand'

const CHICA = matchMedia('(pointer: coarse) and (max-width: 520px), (pointer: coarse) and (max-height: 520px)')
const VERTICAL = matchMedia('(pointer: coarse) and (max-width: 520px) and (orientation: portrait)')
export const esCelular = (): boolean => CHICA.matches

/** iPhone solo tiene pantalla completa para videos. */
const puedeCompleta = (): boolean => document.fullscreenEnabled === true
/** Abierto desde el ícono de inicio: ya no hay barras del navegador. */
const desdeInicio = (): boolean => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

const leer = (): { celular: boolean; vertical: boolean; completa: boolean; puede: boolean } => ({ celular: CHICA.matches, vertical: VERTICAL.matches, completa: document.fullscreenElement !== null, puede: puedeCompleta() })
export const usarPantalla = create(leer)
const alDia = (): void => usarPantalla.setState(leer())
CHICA.addEventListener('change', alDia)
VERTICAL.addEventListener('change', alDia)
document.addEventListener('fullscreenchange', alDia)

type Giro = ScreenOrientation & { lock?: (o: string) => Promise<void> }
/** Se llama desde un toque: entrar, empezar o volver. En la compu no hace nada. Si algo no se puede, se juega igual. */
export async function acostar(): Promise<void> {
  if (!CHICA.matches || !puedeCompleta()) return
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    await (screen.orientation as Giro).lock?.('landscape')
  } catch { /* sin bloqueo, gira el CSS */ }
}
export function alternarCompleta(): void {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
  else void acostar()
}
/** De vuelta en el inicio, el celular se puede poner como se quiera. */
export function soltarGiro(): void { try { screen.orientation?.unlock() } catch { /* no estaba bloqueado */ } }

/** Dónde se tocó, en las coordenadas de la interfaz: con el giro puesto, no son las de la pantalla. */
export function puntoEn(el: Element, ev: { clientX: number; clientY: number }): { x: number; y: number } {
  return el.closest('.marco[data-girado="true"]') ? { x: ev.clientY, y: innerWidth - ev.clientX } : { x: ev.clientX, y: ev.clientY }
}

// iPhone no respeta que se le pida no hacer zoom: se le corta el gesto.
for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, (x) => x.preventDefault(), { passive: false })

const OFRECIDO = 'vendaval.ofrecido'
/** Sin pantalla completa, lo mejor es abrirlo desde un ícono propio. Se ofrece una sola vez. */
export function ofrecerIcono(): 'apple' | 'otro' | null {
  if (!CHICA.matches || puedeCompleta() || desdeInicio()) return null
  try { if (localStorage.getItem(OFRECIDO)) return null } catch { return null }
  return /iPhone|iPod/.test(navigator.userAgent) ? 'apple' : 'otro'
}
export const iconoOfrecido = (): void => { try { localStorage.setItem(OFRECIDO, 'si') } catch { /* se vuelve a ofrecer */ } }
