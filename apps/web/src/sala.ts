/**
 * La conexión con la sala de Colyseus: entrar, volver solo después de un corte y pasarle a `juego.ts` lo que manda el servidor.
 */
import { Client, type Room } from '@colyseus/sdk'
import { VERSION, type Casa, type Vista } from '@vendaval/engine'
import { CODIGO, SALA, type AlDispositivo, type AlServidor, type SalaVista, type Saludo } from '@vendaval/server/protocolo'
import { create } from 'zustand'
import { avisar, conectarRemoto, frenarReloj, irAlInicio, noSalio, recibirFoto, recibirPaso, recibirReloj, usarJuego } from './juego.ts'

interface EnSala {
  /** Código con el que se está intentando entrar o en el que se está. */
  codigo: string | null
  sala: SalaVista | null
  conectado: boolean
  error: string | null
}
export const usarSala = create<EnSala>()(() => ({ codigo: null, sala: null, conectado: false, error: null }))
const { setState: poner, getState: leer } = usarSala

// ---------- El lugar propio, guardado en este dispositivo ----------

interface Pase { codigo: string; llave: string }
const PASE = 'vendaval.sala'
export function pase(): Pase | null {
  try {
    const p = JSON.parse(localStorage.getItem(PASE) ?? 'null') as Pase | null
    return typeof p?.codigo === 'string' && typeof p.llave === 'string' ? p : null
  } catch { return null }
}
const guardarPase = (p: Pase | null): void => { try { if (p) localStorage.setItem(PASE, JSON.stringify(p)); else localStorage.removeItem(PASE) } catch { /* sin guardar igual se puede jugar */ } }
const direccionar = (codigo: string | null): void => history.replaceState(null, '', codigo ? `/?sala=${codigo}` : '/')

// ---------- Conexión ----------

/**
 * Dónde está el servidor. Si la web se publica aparte (Vercel), se compila con `VITE_SERVIDOR=https://…`;
 * si no, es la misma dirección de la página. Al programar con Vite, el puerto de `npm run dev`.
 */
const cliente = new Client(import.meta.env.VITE_SERVIDOR || (__PUERTO_SALAS__ ? `${location.protocol}//${location.hostname}:${__PUERTO_SALAS__}` : location.origin))
/** El que da Colyseus cuando no hay ninguna sala con ese código. */
const NO_EXISTE = 522
let room: Room | null = null
/** Lo primero que se dice al conectar. null: no hay que estar conectado. */
let saludo: Saludo | null = null
/** Cambia con cada intento: lo que conteste uno viejo no cuenta. */
let intento = 0, conectando = false
let reintento = 0, oido = 0, espera = 300, pasos = -1

async function conectar(): Promise<void> {
  clearTimeout(reintento)
  soltar()
  if (!saludo) return
  const mio = intento, dicho = saludo, { t: _, ...opciones } = dicho
  conectando = true
  oido = performance.now()
  let r: Room
  try {
    r = dicho.t === 'crear' ? await cliente.create(SALA, opciones) : await cliente.joinById(dicho.codigo.toUpperCase(), opciones)
  } catch (err) {
    if (mio !== intento) return
    const { code, message } = err as { code?: number; message: string }
    if (code === NO_EXISTE) recibir({ t: 'error', texto: 'No encuentro esa sala. Fijate si el código está bien.', afuera: true })
    else if (code === CODIGO.rechazo || code === CODIGO.afuera) { conectando = false; recibir({ t: 'error', texto: message, afuera: code === CODIGO.afuera }) }
    else seCorto()
    return
  }
  // De volver a entrar se encarga este archivo, con la llave: sirve también si se reinició el servidor.
  r.reconnection.enabled = false
  if (mio !== intento) {
    // Llegó tarde: que no quede un lugar ocupado por nadie.
    r.onMessage('*', () => undefined)
    if (dicho.t === 'crear' || dicho.t === 'entrar') r.send('salir', {})
    void r.leave()
    return
  }
  conectando = false
  room = r
  oido = performance.now()
  r.onMessage('*', (_tipo, m: AlDispositivo) => { oido = performance.now(); recibir(m) })
  r.onLeave(() => { if (room === r) seCorto() })
}
function soltar(): void {
  intento++
  conectando = false
  const r = room
  room = null
  if (!r) return
  r.removeAllListeners()
  r.onMessage('*', () => undefined)
  // El cierre sale después de lo que ya se mandó.
  void r.leave()
}
function seCorto(): void {
  soltar()
  noSalio()
  frenarReloj()
  poner({ conectado: false })
  if (!saludo) return
  if (saludo.t === 'crear' || saludo.t === 'entrar') {
    // Todavía no hay lugar propio: se avisa y se vuelve a tocar el botón, así no se crean dos.
    saludo = saludo.t === 'entrar' ? { t: 'mirar', codigo: saludo.codigo } : null
    poner({ error: 'No me pude conectar. Probá de nuevo.' })
  }
  clearTimeout(reintento)
  reintento = window.setTimeout(() => void conectar(), espera)
  espera = Math.min(3000, espera * 1.7)
}
const abierta = (): boolean => !!room?.connection.isOpen
const mandar = (m: AlServidor): boolean => {
  if (!abierta()) return false
  room!.send(m.t, m)
  return true
}
const latir = (): void => room?.ping(() => { oido = performance.now() })
// Un corte de wifi no siempre avisa: si el servidor no contesta, se arranca de nuevo.
setInterval(() => {
  if (!saludo || (!room && !conectando)) return
  if (performance.now() - oido > 9000) return seCorto()
  latir()
}, 3000)
/** Al desbloquear el celular o recuperar la red no se espera: se prueba ya. */
function despertar(): void {
  if (!saludo || document.hidden) return
  // Si ya se está conectando se le da un momento; creando o entrando no se repite nunca: serían dos lugares.
  if (conectando && (saludo.t === 'crear' || saludo.t === 'entrar' || performance.now() - oido < 1800)) return
  if (!abierta()) { espera = 300; return void conectar() }
  const antes = oido
  latir()
  setTimeout(() => { if (oido === antes && saludo) { espera = 300; seCorto() } }, 1800)
}
document.addEventListener('visibilitychange', despertar)
addEventListener('online', despertar)
addEventListener('pageshow', despertar)

/** El servidor no se actualiza solo: si quedó prendido desde antes de un cambio de mapa o de reglas, su mesa no se puede mostrar. */
function otraVersion(v: Vista): boolean {
  const suya: number = v.version
  if (suya === VERSION) return false
  cortar()
  if (usarJuego.getState().enLinea) irAlInicio()
  poner({ error: suya < VERSION ? 'El servidor quedó abierto con una versión anterior del juego. Hay que cerrarlo, volver a abrirlo y armar una sala nueva.' : 'Hay una versión nueva del juego. Recargá la página.' })
  return true
}

function recibir(m: AlDispositivo): void {
  switch (m.t) {
    case 'adentro':
      espera = 300
      guardarPase({ codigo: m.codigo, llave: m.llave })
      saludo = { t: 'volver', codigo: m.codigo, llave: m.llave }
      direccionar(m.codigo)
      return poner({ codigo: m.codigo, conectado: true, error: null })
    case 'sala': espera = 300; return poner({ sala: m.sala, codigo: m.sala.codigo, conectado: true })
    case 'foto': if (otraVersion(m.vista)) return; pasos = m.n; return recibirFoto(m.vista, m.eventos)
    case 'paso': if (otraVersion(m.vista)) return; pasos = m.n; return recibirPaso(m)
    case 'reloj': return recibirReloj(m.reloj)
    case 'error':
      noSalio()
      if (m.afuera) {
        cortar()
        guardarPase(null)
        if (usarJuego.getState().enLinea) irAlInicio()
        return poner({ error: m.texto })
      }
      if (usarJuego.getState().enLinea) return avisar(m.texto)
      // No se pudo entrar: se sigue mirando la sala para elegir otro color o nombre.
      if (saludo?.t === 'entrar') saludo = { t: 'mirar', codigo: saludo.codigo }
      if (saludo?.t === 'crear') saludo = null
      return poner({ error: m.texto })
  }
}
function cortar(): void {
  saludo = null
  clearTimeout(reintento)
  soltar()
  direccionar(null)
  poner({ codigo: null, sala: null, conectado: false, error: null })
}

// ---------- Lo que se puede hacer ----------

const saludar = (m: Saludo): void => {
  poner({ error: null })
  const mirando = saludo?.t === 'mirar' && m.t === 'entrar' && saludo.codigo === m.codigo
  saludo = m
  // Quien ya está mirando la sala se sienta sin volver a conectarse.
  if (!(mirando && m.t === 'entrar' && mandar({ t: 'entrar', nombre: m.nombre, casa: m.casa }))) void conectar()
}
export const crearSala = (nombre: string, casa: Casa): void => saludar({ t: 'crear', nombre, casa })
export const mirarSala = (escrito: string): void => { const codigo = escrito.toUpperCase(); poner({ codigo }); saludar({ t: 'mirar', codigo }) }
export const entrarASala = (nombre: string, casa: Casa): void => { const { codigo } = leer(); if (codigo) saludar({ t: 'entrar', codigo, nombre, casa }) }
export function volverASala(): void { const p = pase(); if (p) { poner({ codigo: p.codigo }); saludar({ t: 'volver', ...p }) } }
export const enSala = (m: Extract<AlServidor, { t: 'sumar_bot' | 'sacar' | 'cambiar_equipo' | 'opciones' | 'empezar' | 'reemplazar' }>): void => { if (!mandar(m)) poner({ error: 'Sin conexión. Probá de nuevo en un momento.' }) }
/** Dejar la sala antes de empezar libera el lugar. */
export function dejarSala(): void {
  if (leer().sala?.yo !== null && leer().sala) { mandar({ t: 'salir' }); guardarPase(null) }
  cortar()
}
/** Salir en medio de la partida no regala el lugar: se puede volver. */
conectarRemoto({ jugar: (accion) => mandar({ t: 'jugar', n: pasos, accion }), revancha: () => void mandar({ t: 'revancha' }), salir: cortar })

/** Link para entrar. Desde esta misma compu la dirección es `localhost`, que a otro no le sirve: va la de la red. */
export const linkDe = (s: SalaVista): string => `${/^(localhost|127\.|\[::1\])/.test(location.hostname) ? s.direccion : location.origin}/?sala=${s.codigo}`

/** Al abrir la página: si la dirección es de una sala, se entra o se vuelve al lugar propio. */
export function arrancar(): void {
  const codigo = new URLSearchParams(location.search).get('sala')?.toUpperCase()
  if (!codigo) return
  if (pase()?.codigo === codigo) volverASala()
  else mirarSala(codigo)
}
