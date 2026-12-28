/**
 * La conexión con la sala: entrar, volver solo después de un corte y pasarle a `juego.ts` lo que manda el servidor.
 */
import { VERSION, type Casa, type Vista } from '@vendaval/engine'
import type { AlDispositivo, AlServidor, SalaVista } from '@vendaval/server/protocolo'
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

let ws: WebSocket | null = null
/** Lo primero que se dice al conectar. null: no hay que estar conectado. */
let saludo: AlServidor | null = null
let reintento = 0, oido = 0, espera = 300, pasos = -1

function conectar(): void {
  clearTimeout(reintento)
  soltar()
  if (!saludo) return
  const s = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
  ws = s
  oido = performance.now()
  s.onopen = () => { if (saludo) s.send(JSON.stringify(saludo)) }
  s.onmessage = (ev) => { oido = performance.now(); recibir(JSON.parse(String(ev.data)) as AlDispositivo) }
  s.onclose = () => { if (ws === s) seCorto() }
}
function soltar(): void {
  if (!ws) return
  ws.onopen = ws.onmessage = ws.onclose = null
  ws.close()
  ws = null
}
function seCorto(): void {
  soltar()
  noSalio()
  frenarReloj()
  poner({ conectado: false })
  if (!saludo) return
  if (saludo.t === 'crear' || saludo.t === 'entrar') {
    // Todavía no hay lugar propio: se avisa y se vuelve a tocar el botón, así no se crean dos.
    const { codigo } = saludo as { codigo?: string }
    saludo = codigo ? { t: 'mirar', codigo } : null
    poner({ error: 'No me pude conectar. Probá de nuevo.' })
  }
  clearTimeout(reintento)
  reintento = window.setTimeout(conectar, espera)
  espera = Math.min(3000, espera * 1.7)
}
const mandar = (m: AlServidor): boolean => {
  if (ws?.readyState !== WebSocket.OPEN) return false
  ws.send(JSON.stringify(m))
  return true
}
// Un corte de wifi no siempre avisa: si el servidor no contesta, se arranca de nuevo.
setInterval(() => {
  if (!saludo || !ws) return
  if (performance.now() - oido > 9000) return seCorto()
  mandar({ t: 'latido' })
}, 3000)
/** Al desbloquear el celular o recuperar la red no se espera: se prueba ya. */
function despertar(): void {
  if (!saludo || document.hidden) return
  if (ws?.readyState !== WebSocket.OPEN) { espera = 300; return conectar() }
  const antes = oido
  mandar({ t: 'latido' })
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
    case 'latido': return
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

const saludar = (m: AlServidor): void => { poner({ error: null }); saludo = m; if (!mandar(m)) conectar() }
export const crearSala = (nombre: string, casa: Casa): void => saludar({ t: 'crear', nombre, casa })
export const mirarSala = (codigo: string): void => { poner({ codigo }); saludar({ t: 'mirar', codigo }) }
export const entrarASala = (nombre: string, casa: Casa): void => { const { codigo } = leer(); if (codigo) saludar({ t: 'entrar', codigo, nombre, casa }) }
export function volverASala(): void { const p = pase(); if (p) { poner({ codigo: p.codigo }); saludar({ t: 'volver', ...p }) } }
export const enSala = (m: Extract<AlServidor, { t: 'sumar_bot' | 'sacar' | 'cambiar_equipo' | 'opciones' | 'empezar' | 'reemplazar' }>): void => { if (!mandar(m)) poner({ error: 'Sin conexión. Probá de nuevo en un momento.' }) }
/** Dejar la sala antes de empezar libera el lugar. */
export function dejarSala(): void {
  if (leer().sala?.yo !== null && leer().sala) { mandar({ t: 'salir' }); guardarPase(null) }
  // El cierre espera a que salga lo que ya se mandó.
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
