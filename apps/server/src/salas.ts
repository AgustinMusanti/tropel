/**
 * Las salas: quién está, a quién le toca y qué ve cada uno.
 * El servidor es el único que tiene el estado completo; hacia afuera salen solo `vistaPara` y `eventosPara`.
 */
import {
  AccionInvalida, aplicar, claveDelReloj, CONFIG, crearPartida, decidir, equipoDe, estadoAlDia, eventosAlDia, eventosPara, opcionesAlDia, segundosDe, sortearPersonaje, turnoDe, vistaPara,
  type Accion, type Casa, type Estado, type Estilo, type Evento, type Opciones,
} from '@vendaval/engine'
import { randomInt, randomUUID } from 'node:crypto'
import type { Deposito, LugarGuardado, SalaGuardada } from './guardado.ts'
import { leerAccion, leerCasa, leerCodigo, leerMensaje, leerNombre, leerOpciones } from './leer.ts'
import type { AlDispositivo, PasoVisto, RelojVisto } from './protocolo.ts'

/** Un dispositivo conectado, sin importar por dónde. */
export interface Dispositivo { mandar(texto: string): void }
export interface Ajustes {
  /** Qué dirección va en el link y en el QR. */
  direccion: () => Promise<string>
  /** 1: los bots esperan lo que tarda en verse cada jugada. 0: juegan de corrido, para las pruebas. */
  ritmo: number
  /** Cuánto se aguanta un corte antes de avisarles a los demás. */
  gracia?: number
  /** Milisegundos que dura un segundo del reloj: 1000, salvo en las pruebas. */
  segundo?: number
}
/** Sin letras que se confundan ni vocales, así no se arman palabras. */
const LETRAS = 'BCDFGHJKLMNPQRSTVWXZ'
const MEMORIA = 400, SALAS_MAX = 300
const ORDEN: Casa[] = ['brasa', 'petrel', 'anzuelo', 'junco', 'nacar', 'nudo']
/** El azar se renueva en cada jugada con el del sistema: ni mirando todos los dados se puede adivinar el próximo. */
const azarNuevo = (): number => randomInt(-(2 ** 31), 2 ** 31)
/** El mensaje está escrito para mostrárselo a la persona. */
class Rechazo extends Error { readonly afuera: boolean; constructor(texto: string, afuera = false) { super(texto); this.afuera = afuera } }
function exigir(ok: unknown, texto: string): asserts ok { if (!ok) throw new Rechazo(texto) }

interface Lugar extends LugarGuardado { equipo: number; aparatos: Set<Dispositivo>; conectado: boolean; reloj: NodeJS.Timeout | undefined }

class Sala {
  readonly codigo: string
  lugares: Lugar[] = []
  opciones: Opciones = { ...CONFIG.opciones }
  estado: Estado | null = null
  eventos: Evento[] = []
  n = 0
  tocada = Date.now()
  /** Miran la sala para elegir color, pero todavía no entraron. */
  readonly curiosos = new Set<Dispositivo>()
  private bot: NodeJS.Timeout | undefined
  /** El tiempo del turno. `desde`: cuándo empezó (o empieza) a correr; null, en pausa. */
  private reloj: { clave: string; resta: number; desde: number | null } | null = null
  private aviso: NodeJS.Timeout | undefined
  private readonly deposito: Deposito
  private readonly ajustes: Ajustes
  constructor(codigo: string, deposito: Deposito, ajustes: Ajustes) { this.codigo = codigo; this.deposito = deposito; this.ajustes = ajustes }

  static desde(g: SalaGuardada, deposito: Deposito, ajustes: Ajustes): Sala {
    const s = new Sala(g.codigo, deposito, ajustes)
    // Recién levantado el servidor nadie está conectado: se les da un momento para volver antes de avisar.
    s.lugares = g.lugares.map((l) => ({ ...l, equipo: l.equipo ?? 0, aparatos: new Set(), conectado: l.llave !== null, reloj: undefined }))
    for (const l of s.lugares) if (l.llave) s.esperarVuelta(l, 6000)
    Object.assign(s, { opciones: { ...CONFIG.opciones, ...opcionesAlDia(g.opciones) }, estado: g.estado && estadoAlDia(g.estado), eventos: eventosAlDia(g.eventos), n: g.n, tocada: g.tocada })
    // Hasta que vuelva quien tenía que jugar, queda en pausa.
    if (g.reloj) s.reloj = { ...g.reloj, desde: null }
    return s
  }
  guardar(): void {
    this.tocada = Date.now()
    this.deposito.guardar({
      v: 1, codigo: this.codigo, tocada: this.tocada, opciones: this.opciones, n: this.n, estado: this.estado, eventos: this.eventos,
      reloj: this.reloj && { clave: this.reloj.clave, resta: this.loQueResta() },
      lugares: this.lugares.map(({ nombre, casa, control, llave, suplente, equipo, estilo }) => ({ nombre, casa, control, llave, suplente, equipo, estilo })),
    })
  }
  cerrar(): void { clearTimeout(this.bot); clearTimeout(this.aviso); for (const l of this.lugares) clearTimeout(l.reloj) }

  // ---------- Quién está ----------

  sentar(nombre: string, casa: Casa, control: LugarGuardado['control'], estilo: Estilo | null = null): Lugar {
    exigir(!this.estado, 'Esa partida ya empezó.')
    const lleno = this.lugares.length >= (this.opciones.equipos ? CONFIG.equipos.jugadores : CONFIG.jugadoresMax), esBot = (l: Lugar): boolean => l.control !== 'humano'
    // Las personas van primero: si no hay lugar, se va un bot.
    const cede = lleno && control === 'humano' ? this.lugares.find((l) => esBot(l) && l.casa === casa) ?? this.lugares.findLast(esBot) : undefined
    exigir(!lleno || cede, 'La sala está llena.')
    exigir(nombre, 'Falta tu nombre.')
    exigir(!this.lugares.some((l) => l !== cede && l.nombre.toLowerCase() === nombre.toLowerCase()), 'Ya hay alguien con ese nombre.')
    const otro = this.lugares.find((l) => l !== cede && l.casa === casa), deBot = control === 'humano' && otro && esBot(otro)
    exigir(!otro || deBot, `Ese color ya lo tiene ${otro?.nombre}.`)
    if (cede) this.lugares.splice(this.lugares.indexOf(cede), 1)
    if (deBot) otro.casa = ORDEN.find((c) => c !== casa && !this.lugares.some((l) => l.casa === c))!
    const l: Lugar = { nombre, casa, control, estilo, llave: control === 'humano' ? randomUUID() : null, suplente: false, equipo: cede?.equipo ?? this.equipoLibre(), aparatos: new Set(), conectado: true, reloj: undefined }
    this.lugares.push(l)
    return l
  }
  /** Los dos primeros juegan juntos: es lo más común, dos personas contra dos bots. */
  private equipoLibre(): number { return this.lugares.filter((l) => l.equipo === 0).length < 2 ? 0 : 1 }
  cambiarEquipo(i: number): void {
    const l = this.lugares[i]
    exigir(!this.estado && this.opciones.equipos && l, 'No se puede cambiar de equipo.')
    const otro = 1 - l.equipo, alla = this.lugares.filter((x) => x.equipo === otro)
    if (alla.length >= 2) alla.at(-1)!.equipo = l.equipo
    l.equipo = otro
  }
  ponerOpciones(o: Partial<Opciones>): void {
    exigir(!o.equipos || this.lugares.length <= CONFIG.equipos.jugadores, 'En 2 contra 2 juegan cuatro: primero sacá a alguien.')
    // Al pasar a equipos se arman de nuevo, por orden de llegada.
    if (o.equipos && !this.opciones.equipos) this.lugares.forEach((l, k) => { l.equipo = k < 2 ? 0 : 1 })
    this.opciones = { ...this.opciones, ...o }
  }
  conectar(l: Lugar, d: Dispositivo): void {
    clearTimeout(l.reloj)
    l.aparatos.add(d)
    l.conectado = true
    const volvio = l.suplente
    if (volvio) this.cambiarControl(l, 'humano')
    this.mandarA(d, { t: 'adentro', codigo: this.codigo, llave: l.llave! })
    void this.contarSala()
    if (volvio) this.repartirPaso(null, [])
    this.mandarFoto(l, d)
    this.moverReloj()
    this.moverBots([])
  }
  desconectar(d: Dispositivo): void {
    this.curiosos.delete(d)
    const l = this.lugares.find((x) => x.aparatos.delete(d))
    if (!l || l.aparatos.size) return
    this.esperarVuelta(l, this.ajustes.gracia ?? 2500)
    // El reloj frena en el acto: el corte no le come tiempo a nadie.
    if (this.estado) this.moverReloj()
  }
  /** Recargar la página corta un instante: solo se avisa si no vuelve. */
  private esperarVuelta(l: Lugar, ms: number): void {
    clearTimeout(l.reloj)
    l.reloj = setTimeout(() => { if (!l.aparatos.size) { l.conectado = false; void this.contarSala() } }, ms)
  }
  private cambiarControl(l: Lugar, control: 'humano' | 'tranquilo'): void {
    l.suplente = control !== 'humano'
    l.control = control
    const i = this.lugares.indexOf(l)
    if (this.estado) { this.estado = { ...this.estado, jugadores: this.estado.jugadores.map((j) => (j.id === i ? { ...j, control } : j)) }; this.n++ }
    this.guardar()
  }
  reemplazar(i: number): void {
    const l = this.lugares[i]
    exigir(this.estado && this.estado.fase !== 'fin' && l?.llave && !l.suplente, 'No hay a quién reemplazar.')
    exigir(!l.conectado, `${l.nombre} ya volvió.`)
    this.cambiarControl(l, 'tranquilo')
    void this.contarSala()
    this.repartirPaso(null, [])
    this.moverReloj()
    this.moverBots([])
  }
  sacar(i: number): void {
    exigir(!this.estado && i > 0 && this.lugares[i], 'No se puede sacar a ese jugador.')
    const [l] = this.lugares.splice(i, 1)
    clearTimeout(l!.reloj)
    for (const d of l!.aparatos) this.mandarA(d, { t: 'error', texto: 'Ya no estás en la sala.', afuera: true })
  }
  sumarBot(nivel: 'tranquilo' | 'picante'): void {
    const casa = ORDEN.find((c) => !this.lugares.some((l) => l.casa === c)), quien = sortearPersonaje(this.lugares.map((l) => l.nombre), Math.random)
    exigir(casa, 'La sala está llena.')
    this.sentar(quien.nombre, casa, nivel, quien.estilo)
  }

  // ---------- Jugar ----------

  empezar(): void {
    exigir(!this.estado || this.estado.fase === 'fin', 'La partida ya empezó.')
    if (this.opciones.equipos) {
      exigir(this.lugares.length === CONFIG.equipos.jugadores, 'En 2 contra 2 hacen falta cuatro. Podés sumar bots.')
      exigir(this.lugares.filter((l) => l.equipo === 0).length === 2, 'Tienen que quedar dos por equipo.')
    }
    exigir(this.lugares.length >= CONFIG.jugadoresMin, 'Hacen falta al menos dos jugadores.')
    const { estado, eventos } = crearPartida({ semilla: azarNuevo(), opciones: this.opciones, jugadores: this.lugares.map(({ nombre, casa, control, equipo, estilo }) => ({ nombre, casa, control, equipo, estilo: estilo ?? null })) })
    // El mazo se mezcla aparte: que nadie pueda deducirlo de lo que se ve al empezar.
    for (let i = estado.mazo.length - 1; i > 0; i--) { const k = randomInt(i + 1); [estado.mazo[i], estado.mazo[k]] = [estado.mazo[k]!, estado.mazo[i]!] }
    this.estado = estado
    this.eventos = eventos
    this.n++
    this.reloj = null
    this.ajustarReloj(0)
    this.guardar()
    void this.contarSala()
    for (const l of this.lugares) for (const d of l.aparatos) this.mandarFoto(l, d)
    this.contarReloj()
    this.moverBots([])
  }
  jugar(accion: Accion): void {
    const e = this.estado
    exigir(e, 'La partida todavía no empezó.')
    const deshace = e.fase === 'eleccion' && accion.tipo === 'deshacer'
    exigir(deshace || e.fase === 'fin' || turnoDe(e) === accion.jugador, `Está jugando ${e.jugadores[turnoDe(e)]!.nombre}.`)
    const paso = aplicar({ ...e, azar: azarNuevo() }, accion)
    this.estado = paso.estado
    this.eventos = [...this.eventos, ...paso.eventos].slice(-MEMORIA)
    this.n++
    this.ajustarReloj(this.ajustes.ritmo * pausaDelReloj(paso.eventos))
    this.guardar()
    this.repartirPaso(accion, paso.eventos)
    this.contarReloj()
    this.moverBots(paso.eventos)
  }
  /** Si le toca a un bot, juega solo. Sin nadie mirando, espera. */
  private moverBots(vistos: readonly Evento[]): void {
    clearTimeout(this.bot)
    const e = this.estado
    if (!e || e.fase === 'fin' || !this.lugares.some((l) => l.aparatos.size)) return
    const yo = turnoDe(e), { control } = e.jugadores[yo]!
    if (control === 'humano') return
    this.bot = setTimeout(() => {
      try { this.jugar(decidir(vistaPara(e, yo), yo, control, Math.random)) } catch (err) { console.error(`Sala ${this.codigo}: el bot no pudo jugar.`, err) }
    }, this.ajustes.ritmo * loQueTarda(e, vistos))
  }

  // ---------- El reloj ----------

  /** Milisegundos que le quedan al turno. */
  private loQueResta(): number { const r = this.reloj; return !r ? 0 : Math.max(0, r.resta - (r.desde === null ? 0 : Math.max(0, Date.now() - r.desde))) }
  /** Lo pone al día con la partida: arranca de nuevo si cambió el turno, y corre solo si quien juega está conectado. `pausa`: lo que tarda en verse la última jugada. */
  private ajustarReloj(pausa: number): void {
    clearTimeout(this.aviso)
    const e = this.estado, segundos = e ? segundosDe(e) : 0
    if (!e || !segundos) { this.reloj = null; return }
    const yo = turnoDe(e), clave = claveDelReloj(e), mismo = this.reloj?.clave === clave, corre = this.lugares[yo]!.control === 'humano' && this.lugares[yo]!.aparatos.size > 0
    const resta = mismo ? this.loQueResta() : segundos * (this.ajustes.segundo ?? 1000)
    // Si todavía se estaba viendo la jugada anterior, esa pausa se respeta.
    const falta = Math.max(pausa, mismo && this.reloj!.desde !== null ? this.reloj!.desde - Date.now() : 0)
    this.reloj = { clave, resta, desde: corre ? Date.now() + falta : null }
    if (!corre) return
    this.aviso = setTimeout(() => {
      try { this.jugar({ tipo: 'tiempo_agotado', jugador: yo }) } catch (err) { console.error(`Sala ${this.codigo}: no pude cerrar el turno.`, err) }
    }, resta + falta)
  }
  private moverReloj(): void { this.ajustarReloj(0); this.contarReloj() }
  private contarReloj(): void { for (const l of this.lugares) for (const d of l.aparatos) this.mandarA(d, { t: 'reloj', reloj: this.relojVisto() }) }
  private relojVisto(): RelojVisto | null {
    const r = this.reloj, e = this.estado
    if (!r || !e || this.lugares[turnoDe(e)]!.control !== 'humano') return null
    return { jugador: turnoDe(e), resta: Math.round(this.loQueResta()), espera: r.desde === null ? 0 : Math.max(0, Math.round(r.desde - Date.now())), corre: r.desde !== null }
  }

  // ---------- Contarle a cada uno ----------

  private mandarA(d: Dispositivo, m: AlDispositivo): void { d.mandar(JSON.stringify(m)) }
  private repartirPaso(accion: Accion | null, eventos: readonly Evento[]): void {
    this.lugares.forEach((l, i) => {
      if (!l.aparatos.size) return
      const paso: PasoVisto = { n: this.n, accion: accion && { tipo: accion.tipo, jugador: accion.jugador }, eventos: eventosPara(eventos, i, equipoDe(this.estado!, i)), vista: vistaPara(this.estado!, i) }
      for (const d of l.aparatos) this.mandarA(d, { t: 'paso', ...paso })
    })
  }
  private mandarFoto(l: Lugar, d: Dispositivo): void {
    if (!this.estado) return
    const i = this.lugares.indexOf(l)
    this.mandarA(d, { t: 'foto', n: this.n, vista: vistaPara(this.estado, i), eventos: eventosPara(this.eventos, i, equipoDe(this.estado, i)) })
  }
  async contarSala(solo?: Dispositivo): Promise<void> {
    const direccion = await this.ajustes.direccion()
    const lugares = this.lugares.map(({ nombre, casa, control, conectado, suplente, llave, equipo, estilo }) => ({ nombre, casa, control, conectado: llave === null || conectado, suplente, equipo, estilo: estilo ?? null }))
    const contar = (d: Dispositivo, yo: number | null): void => {
      if (!solo || solo === d) this.mandarA(d, { t: 'sala', sala: { codigo: this.codigo, yo, lugares, opciones: this.opciones, empezada: this.estado !== null, direccion } })
    }
    this.lugares.forEach((l, i) => { for (const d of l.aparatos) contar(d, i) })
    for (const d of this.curiosos) contar(d, null)
  }
  echarATodos(): void { for (const l of this.lugares) for (const d of l.aparatos) this.mandarA(d, { t: 'error', texto: 'Quien armó la sala la cerró.', afuera: true }); for (const d of this.curiosos) this.mandarA(d, { t: 'error', texto: 'Quien armó la sala la cerró.', afuera: true }) }
}

/** Lo que tarda en verse una jugada ajena: el bot no se le adelanta a la pantalla. Los tiempos de los dados están en `ritmo.ts` de la web. */
function loQueTarda(e: Estado, vistos: readonly Evento[]): number {
  if (e.fase === 'eleccion') return 900
  if (e.fase === 'ubicacion') return 150
  const tiradas = vistos.filter((ev) => ev.tipo === 'dados_tirados').length
  const gano = vistos.some((ev) => ev.tipo === 'territorio_conquistado')
  if (tiradas) return 3900 + (tiradas - 1) * 1500 + (gano ? 900 : 600)
  if (vistos.some((ev) => ev.tipo === 'catapulta_disparada')) return 1500
  if (vistos.some((ev) => ev.tipo === 'pacto_firmado' || ev.tipo === 'pacto_roto')) return 1300
  return vistos.length ? 650 : 300
}

/** Cuánto se queda quieto el reloj para que se vea la jugada. Ubicar tropas o elegir un país no lo frena. */
function pausaDelReloj(vistos: readonly Evento[]): number {
  const hay = (...tipos: Evento['tipo'][]): boolean => vistos.some((ev) => tipos.includes(ev.tipo)), tiradas = vistos.filter((ev) => ev.tipo === 'dados_tirados').length
  return (tiradas ? 3900 + (tiradas - 1) * 1500 + (hay('territorio_conquistado') ? 900 : 600) : 0)
    + (hay('region_completada') ? 1200 : 0) + (hay('comandante_cae') ? 1200 : 0) + (hay('jugador_eliminado') ? 1100 : 0) + (hay('terreno_cambio') ? 1500 : 0) + (hay('tactica_jugada', 'obra_construida', 'pacto_firmado', 'pacto_roto') ? 1000 : 0) + (hay('catapulta_disparada') ? 1200 : 0)
    + (hay('tropas_movidas', 'carta_levantada', 'canje_realizado', 'bono_pais_usado', 'carta_dada') ? 700 : 0)
}

export class Salas {
  private readonly salas = new Map<string, Sala>()
  /** En qué sala está cada dispositivo. */
  private readonly donde = new Map<Dispositivo, Sala>()
  private readonly deposito: Deposito
  private readonly ajustes: Ajustes
  constructor(deposito: Deposito, ajustes: Ajustes) {
    this.deposito = deposito
    this.ajustes = ajustes
    for (const g of deposito.leer()) this.salas.set(g.codigo, Sala.desde(g, deposito, ajustes))
  }
  /** Solo para las pruebas: el estado completo no sale por ningún otro lado. */
  estadoDe(codigo: string): Estado | null { return this.salas.get(codigo)?.estado ?? null }
  cerrar(): void { for (const s of this.salas.values()) s.cerrar() }

  seFue(d: Dispositivo): void {
    this.donde.get(d)?.desconectar(d)
    this.donde.delete(d)
  }
  recibir(d: Dispositivo, crudo: string): void {
    try { this.atender(d, crudo) } catch (err) {
      const conocido = err instanceof Rechazo || err instanceof AccionInvalida
      if (!conocido) console.error(err)
      d.mandar(JSON.stringify({ t: 'error', texto: conocido ? err.message : 'Algo salió mal con esa jugada.', afuera: err instanceof Rechazo && err.afuera } satisfies AlDispositivo))
    }
  }
  private buscar(x: unknown): Sala {
    const codigo = leerCodigo(x), s = this.salas.get(codigo)
    if (!s && this.deposito.viejas.has(codigo)) throw new Rechazo('La partida de esa sala es de antes: el mapa cambió y ya no se puede continuar. Armá una sala nueva.', true)
    if (!s) throw new Rechazo('No encuentro esa sala. Fijate si el código está bien.', true)
    return s
  }
  private mudar(d: Dispositivo, s: Sala): void { this.seFue(d); this.donde.set(d, s) }

  private atender(d: Dispositivo, crudo: string): void {
    const m = leerMensaje(crudo)
    exigir(m, 'No entiendo ese mensaje.')
    switch (m.t) {
      case 'latido': return d.mandar('{"t":"latido"}')
      case 'crear': {
        const casa = leerCasa(m.casa), nombre = leerNombre(m.nombre)
        exigir(casa, 'Elegí un color.')
        const s = new Sala(this.codigoLibre(), this.deposito, this.ajustes), l = s.sentar(nombre, casa, 'humano')
        s.guardar()
        this.salas.set(s.codigo, s)
        this.mudar(d, s)
        return s.conectar(l, d)
      }
      case 'mirar': {
        const s = this.buscar(m.codigo)
        this.mudar(d, s)
        s.curiosos.add(d)
        return void s.contarSala(d)
      }
      case 'entrar': {
        const s = this.buscar(m.codigo), casa = leerCasa(m.casa)
        exigir(casa, 'Elegí un color.')
        // Un toque repetido no ocupa dos lugares.
        exigir(!s.lugares.some((l) => l.aparatos.has(d)), 'Ya estás en la sala.')
        const l = s.sentar(leerNombre(m.nombre), casa, 'humano')
        s.guardar()
        this.mudar(d, s)
        return s.conectar(l, d)
      }
      case 'volver': {
        const s = this.buscar(m.codigo), l = s.lugares.find((x) => x.llave !== null && x.llave === m.llave)
        if (!l) throw new Rechazo('Ya no estás en esa sala.', true)
        this.mudar(d, s)
        return s.conectar(l, d)
      }
    }
    const s = this.donde.get(d), yo = s ? s.lugares.findIndex((l) => l.aparatos.has(d)) : -1
    exigir(s && yo >= 0, 'Primero entrá a una sala.')
    if (m.t === 'jugar') {
      const a = leerAccion(m.accion, yo)
      exigir(a, 'No entiendo esa jugada.')
      // Pasó algo que todavía no vio: se la descarta sin retarlo; su pantalla ya se está poniendo al día.
      exigir(m.n === s.n, 'La mesa cambió: fijate de nuevo.')
      return s.jugar(a)
    }
    if (m.t === 'salir') {
      if (s.estado) return this.seFue(d)
      if (yo > 0) { this.seFue(d); s.sacar(yo) } else return this.cerrarSala(s)
    } else {
      // El modo y el equipo propio los elige cualquiera que esté sentado; lo demás, quien armó la sala.
      const suyo = (m.t === 'opciones' && Object.keys(leerOpciones(m.opciones)).every((k) => k === 'equipos')) || (m.t === 'cambiar_equipo' && Number(m.lugar) === yo)
      exigir(yo === 0 || suyo, 'Eso lo decide quien armó la sala.')
      switch (m.t) {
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
  private cerrarSala(s: Sala): void {
    s.echarATodos()
    s.cerrar()
    this.salas.delete(s.codigo)
    this.deposito.borrar(s.codigo)
    for (const [d, x] of this.donde) if (x === s) this.donde.delete(d)
  }
  private codigoLibre(): string {
    if (this.salas.size >= SALAS_MAX) {
      // Se cae la que hace más tiempo que nadie toca.
      const vieja = [...this.salas.values()].filter((s) => !s.lugares.some((l) => l.aparatos.size)).sort((a, b) => a.tocada - b.tocada)[0]
      exigir(vieja, 'Hay demasiadas salas abiertas. Probá en un rato.')
      this.cerrarSala(vieja)
    }
    for (;;) {
      const c = Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join('')
      if (!this.salas.has(c) && !this.deposito.viejas.has(c)) return c
    }
  }
}
