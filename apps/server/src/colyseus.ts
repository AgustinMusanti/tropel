/**
 * La sala vista por Colyseus: quién se conecta, qué manda y cuándo se cierra. Lo que pasa adentro lo decide `Sala`.
 * No se usa el estado sincronizado de Colyseus: cada jugador ve una mesa distinta, así que a cada uno se le manda la suya.
 */
import { AccionInvalida } from '@vendaval/engine'
import { Room, type Client } from '@colyseus/core'
import { randomInt } from 'node:crypto'
import type { Estado } from '@vendaval/engine'
import type { Deposito, SalaGuardada } from './guardado.ts'
import { leerAccion, leerCasa, leerNombre, leerOpciones, leerSuelto, type Suelto } from './leer.ts'
import type { AlServidor } from './protocolo.ts'
import { exigir, Rechazo, Sala, type Ajustes, type Dispositivo } from './salas.ts'

/** Sin letras que se confundan ni vocales, así no se arman palabras. */
const LETRAS = 'BCDFGHJKLMNPQRSTVWXZ', SALAS_MAX = 300

interface Abierta { sala: Sala; cerrar: () => void }
/** Las salas abiertas en este servidor. */
export class Registro {
  readonly abiertas = new Map<string, Abierta>()
  /** Las que estaban guardadas al prender: cada una espera a que se cree su sala de Colyseus. */
  readonly porAbrir = new Map<string, SalaGuardada>()
  readonly deposito: Deposito
  readonly ajustes: Ajustes
  readonly tope: number
  constructor(deposito: Deposito, ajustes: Ajustes, tope: number) {
    this.deposito = deposito
    this.ajustes = ajustes
    this.tope = tope
    for (const g of deposito.leer()) this.porAbrir.set(g.codigo, g)
  }
  /** Solo para las pruebas: el estado completo no sale por ningún otro lado. */
  estadoDe(codigo: string): Estado | null { return this.abiertas.get(codigo)?.sala.estado ?? null }
  codigoLibre(): string {
    if (this.abiertas.size >= SALAS_MAX) {
      // Se cae la que hace más tiempo que nadie toca.
      const vieja = [...this.abiertas.values()].filter(({ sala }) => !sala.lugares.some((l) => l.aparatos.size)).sort((a, b) => a.sala.tocada - b.sala.tocada)[0]
      exigir(vieja, 'Hay demasiadas salas abiertas. Probá en un rato.')
      vieja.cerrar()
    }
    for (;;) {
      const c = Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join('')
      if (!this.abiertas.has(c) && !this.deposito.viejas.has(c)) return c
    }
  }
}

/** La clase que se le da a Colyseus, atada a las salas de este servidor. */
export const salaDe = (registro: Registro) => class SalaDeJuego extends Room {
  /** No hay estado que sincronizar: esto solo marca el paso del reloj que cuenta los mensajes por segundo. */
  override patchRate = 250
  override maxMessagesPerSecond = registro.tope
  private sala!: Sala
  private cerrada = false
  private readonly aparatos = new Map<string, Dispositivo>()

  override onCreate(opciones: unknown): void {
    const o = leerSuelto(opciones), codigo = String(o.codigo), guardada = registro.porAbrir.get(codigo)
    // `porAbrir` queda vacío antes de aceptar a nadie: desde afuera no se puede elegir el código.
    registro.porAbrir.delete(codigo)
    if (guardada) this.sala = Sala.desde(guardada, registro.deposito, registro.ajustes)
    else {
      exigir(leerCasa(o.casa), 'Elegí un color.')
      exigir(leerNombre(o.nombre), 'Falta tu nombre.')
      this.sala = new Sala(registro.codigoLibre(), registro.deposito, registro.ajustes)
    }
    this.roomId = this.sala.codigo
    registro.abiertas.set(this.roomId, { sala: this.sala, cerrar: () => this.cerrarSala() })
    // Una sala vive aunque no quede nadie conectado. Una nueva, recién cuando se sienta quien la armó.
    if (guardada) this.autoDispose = false
    this.onMessage('*', (c, tipo, m) => this.recibir(c, tipo, m))
  }
  override onJoin(c: Client, opciones: unknown): void {
    const o = leerSuelto(opciones), d: Dispositivo = { mandar: (m) => c.send(m.t, m), cortar: () => c.leave() }
    this.aparatos.set(c.sessionId, d)
    if (o.llave !== undefined) {
      const l = this.sala.lugares.find((x) => x.llave !== null && x.llave === o.llave)
      if (!l) throw new Rechazo('Ya no estás en esa sala.', true)
      return this.sala.conectar(l, d)
    }
    if (o.nombre === undefined) return this.mirar(d)
    // Si no puede sentarse, se queda mirando: así elige otro color o nombre.
    try { this.entrar(d, o) } catch (err) { this.mirar(d); this.avisar(d, err) }
  }
  override onLeave(c: Client): void {
    const d = this.aparatos.get(c.sessionId)
    this.aparatos.delete(c.sessionId)
    if (d && !this.cerrada) this.sala.desconectar(d)
  }
  override onDispose(): void {
    this.sala.cerrar()
    if (registro.abiertas.get(this.roomId)?.sala === this.sala) registro.abiertas.delete(this.roomId)
  }

  private mirar(d: Dispositivo): void { this.sala.curiosos.add(d); void this.sala.contarSala(d) }
  private entrar(d: Dispositivo, o: Suelto): void {
    const s = this.sala, casa = leerCasa(o.casa)
    exigir(casa, 'Elegí un color.')
    // Un toque repetido no ocupa dos lugares.
    exigir(!s.lugares.some((l) => l.aparatos.has(d)), 'Ya estás en la sala.')
    const l = s.sentar(leerNombre(o.nombre), casa, 'humano')
    s.guardar()
    this.autoDispose = false
    s.curiosos.delete(d)
    s.conectar(l, d)
  }
  private avisar(d: Dispositivo, err: unknown): void {
    const conocido = err instanceof Rechazo || err instanceof AccionInvalida
    if (!conocido) console.error(err)
    d.mandar({ t: 'error', texto: conocido ? err.message : 'Algo salió mal con esa jugada.', afuera: err instanceof Rechazo && err.afuera })
  }
  private recibir(c: Client, tipo: string | number, m: unknown): void {
    const d = this.aparatos.get(c.sessionId)
    if (!d || this.cerrada) return
    try { this.atender(d, tipo as AlServidor['t'], leerSuelto(m)) } catch (err) { this.avisar(d, err) }
  }
  private atender(d: Dispositivo, tipo: AlServidor['t'], m: Suelto): void {
    const s = this.sala
    if (tipo === 'entrar') return this.entrar(d, m)
    const yo = s.lugares.findIndex((l) => l.aparatos.has(d))
    exigir(yo >= 0, 'Primero entrá a una sala.')
    if (tipo === 'jugar') {
      const a = leerAccion(m.accion, yo)
      exigir(a, 'No entiendo esa jugada.')
      // Pasó algo que todavía no vio: se la descarta sin retarlo; su pantalla ya se está poniendo al día.
      exigir(m.n === s.n, 'La mesa cambió: fijate de nuevo.')
      return s.jugar(a)
    }
    if (tipo === 'salir') {
      if (s.estado) return d.cortar()
      if (yo === 0) return this.cerrarSala()
      s.desconectar(d)
      s.sacar(yo)
      d.cortar()
    } else {
      // El modo y el equipo propio los elige cualquiera que esté sentado; lo demás, quien armó la sala.
      const suyo = (tipo === 'opciones' && Object.keys(leerOpciones(m.opciones)).every((k) => k === 'equipos')) || (tipo === 'cambiar_equipo' && Number(m.lugar) === yo)
      exigir(yo === 0 || suyo, 'Eso lo decide quien armó la sala.')
      switch (tipo) {
        case 'empezar': exigir(!s.estado, 'La partida ya empezó.'); return s.empezar()
        case 'revancha': exigir(s.estado?.fase === 'fin', 'La partida todavía no terminó.'); return s.empezar()
        case 'reemplazar': return s.reemplazar(Number(m.lugar))
        case 'sumar_bot': exigir(!s.estado, 'La partida ya empezó.'); s.sumarBot(m.nivel === 'picante' ? 'picante' : 'tranquilo'); break
        case 'sacar': s.sacar(Number(m.lugar)); break
        case 'opciones': exigir(!s.estado, 'La partida ya empezó.'); s.ponerOpciones(leerOpciones(m.opciones)); break
        case 'cambiar_equipo': s.cambiarEquipo(Number(m.lugar)); break
        default: throw new Rechazo('No entiendo ese mensaje.')
      }
    }
    s.guardar()
    void s.contarSala()
  }
  private cerrarSala(): void {
    this.cerrada = true
    this.sala.echarATodos()
    this.sala.cerrar()
    registro.abiertas.delete(this.roomId)
    registro.deposito.borrar(this.roomId)
    void this.disconnect()
  }
}

/** Ocupa el código de una partida de antes de un cambio de mapa, para explicarle a quien vuelva por qué no se abre. */
export class SalaVieja extends Room {
  override patchRate = null
  override autoDispose = false
  override onCreate(o: { codigo: string }): void { this.roomId = o.codigo }
  override onJoin(): void { throw new Rechazo('La partida de esa sala es de antes: el mapa cambió y ya no se puede continuar. Armá una sala nueva.', true) }
}
