import { decidir, IDS_OBJETIVOS, PERSONAJES, turnoDe, type Carta, type Estado, type Evento, type Vista } from '@vendaval/engine'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Client, type Room } from '@colyseus/sdk'
import { CODIGO, SALA, type AlDispositivo, type AlServidor, type RelojVisto, type SalaVista, type Saludo } from '../src/protocolo.ts'
import { direcciones, ipDeLaRed } from '../src/red.ts'
import { levantar, type Servidor } from '../src/servidor.ts'

let datos: string, servidor: Servidor
// Los tests juegan mucho más rápido que una persona.
const prender = async (puerto = 0, tope = 5000, segundo = 1000): Promise<void> => { servidor = await levantar({ puerto, host: '127.0.0.1', datos, web: null, puertoWeb: 5173, ritmo: 0, gracia: 40, tope, segundo }) }
beforeEach(async () => { datos = mkdtempSync(join(tmpdir(), 'vendaval-')); await prender() })
afterEach(async () => { await servidor.cerrar(); rmSync(datos, { recursive: true, force: true }) })

/** Un dispositivo de prueba: guarda cada byte que le llega. */
class Aparato {
  crudos: string[] = []
  sala: SalaVista | null = null
  vista: Vista | null = null
  n = -1
  llave = ''
  reloj: RelojVisto | null = null
  errores: { texto: string; afuera: boolean }[] = []
  alRecibir: ((m: AlDispositivo, crudo: string) => void) | null = null
  cerro = false
  private sala_: Room | null = null
  async abrir(primero: Saludo): Promise<this> {
    const { t: como, ...opciones } = primero, cliente = new Client(`http://127.0.0.1:${servidor.puerto}`)
    try {
      this.sala_ = 'codigo' in opciones ? await cliente.joinById(opciones.codigo.toUpperCase(), opciones) : await cliente.create(SALA, opciones)
    } catch (err) {
      const { code, message } = err as { code: number; message: string }
      this.errores.push({ texto: message, afuera: code === CODIGO.afuera || code === 522 })
      return this
    }
    expect(como).toBeTruthy()
    this.sala_.reconnection.enabled = false
    this.sala_.onLeave(() => { this.cerro = true })
    this.sala_.onMessage('*', (_tipo, m: AlDispositivo) => {
      const crudo = JSON.stringify(m)
      this.crudos.push(crudo)
      if (m.t === 'sala') this.sala = m.sala
      if (m.t === 'reloj') this.reloj = m.reloj
      if (m.t === 'adentro') this.llave = m.llave
      if (m.t === 'foto' || m.t === 'paso') { this.vista = m.vista; this.n = m.n }
      if (m.t === 'error') this.errores.push(m)
      this.alRecibir?.(m, crudo)
    })
    return this
  }
  mandar(m: AlServidor | (Record<string, unknown> & { t: string })): void { this.sala_!.send(m.t, m) }
  cortar(): void { void this.sala_!.leave(false) }
}
const hasta = async (f: () => unknown, que = 'algo que no llegó'): Promise<void> => {
  for (let i = 0; i < 1000; i++) { if (f()) return; await new Promise((ok) => setTimeout(ok, 5)) }
  throw new Error(`Se venció esperando ${que}`)
}
async function armar(nombres: string[], bots = 0, opciones: Record<string, boolean | number> = {}): Promise<Aparato[]> {
  const casas = ['brasa', 'petrel', 'anzuelo', 'junco'] as const, uno = await new Aparato().abrir({ t: 'crear', nombre: nombres[0]!, casa: 'brasa' })
  await hasta(() => uno.sala)
  const todos = [uno]
  for (const [i, nombre] of nombres.slice(1).entries()) { const a = await new Aparato().abrir({ t: 'entrar', codigo: uno.sala!.codigo, nombre, casa: casas[i + 1]! }); await hasta(() => a.sala?.yo === i + 1); todos.push(a) }
  for (let i = 0; i < bots; i++) uno.mandar({ t: 'sumar_bot', nivel: 'picante' })
  uno.mandar({ t: 'opciones', opciones })
  await hasta(() => uno.sala!.lugares.length === nombres.length + bots)
  uno.mandar({ t: 'empezar' })
  await hasta(() => todos.every((a) => a.vista), 'el comienzo')
  return todos
}
const codigo = (a: Aparato): string => a.sala!.codigo
const real = (a: Aparato): Estado => servidor.salas.estadoDe(codigo(a))!
/** Juega solo por quienes les toque, con lo que ve cada uno en su pantalla. */
async function avanzar(todos: Aparato[], basta: () => boolean): Promise<void> {
  for (let i = 0; i < 6000 && !basta(); i++) {
    const v = todos[0]!.vista!, yo = turnoDe(v), n = todos[0]!.n
    if (v.fase === 'fin') return
    if (yo < todos.length && v.jugadores[yo]!.control === 'humano') {
      const a = todos[yo]!
      await hasta(() => a.n >= n)
      if (a.n !== n) continue
      a.mandar({ t: 'jugar', n, accion: decidir(a.vista!, yo, 'picante', Math.random) })
    }
    await hasta(() => todos[0]!.n > n, `el paso ${n + 1}`)
  }
}

/** Todas las cartas que aparecen en un mensaje, estén donde estén. */
function cartasEn(x: unknown, res: Carta[] = []): Carta[] {
  if (x && typeof x === 'object') { if ('simbolo' in x && 'pais' in x) res.push(x as Carta); else for (const v of Object.values(x)) cartasEn(v, res) }
  return res
}
/** Revisa lo que de verdad viajó: nada que ese dispositivo no pueda ver. */
function vigilar(todos: Aparato[]): { revisados: () => number } {
  let revisados = 0
  todos.forEach((a, yo) => {
    a.alRecibir = (m, crudo) => {
      revisados++
      for (const clave of ['azar', 'semilla', 'mazo', 'descarte']) expect(crudo, clave).not.toContain(`"${clave}"`)
      for (const [i, otro] of todos.entries()) if (i !== yo && otro.llave) expect(crudo).not.toContain(otro.llave)
      if (m.t !== 'paso' && m.t !== 'foto') return
      if (m.vista.fase === 'fin') return
      const mio = m.vista.jugadores[yo]!, companero = m.vista.jugadores.find((j) => j.id !== yo && j.equipo !== null && j.equipo === mio.equipo), ven = [yo, companero?.id]
      for (const o of IDS_OBJETIVOS) if (o !== mio.objetivo) expect(crudo).not.toContain(`"${o}"`)
      for (const j of m.vista.jugadores) if (j.id !== yo) { if (j === companero) expect(j.mano).not.toBeNull(); else expect(j.mano).toBeNull(); expect(j.objetivo).toBeNull() }
      // Lo que se muestra sobre la mesa lo ve todo el mundo; el resto, solo su dueño.
      const privados = m.eventos.filter((ev: Evento) => ev.tipo !== 'canje_realizado' && ev.tipo !== 'bono_pais_usado')
      for (const ev of privados) if (cartasEn(ev).length) expect(ven).toContain((ev as { jugador: number }).jugador)
      const permitidas = new Set([...mio.mano!, ...(companero?.mano ?? []), ...(m.vista.turno.espia?.mano ?? [])].map((c) => c.id))
      for (const c of cartasEn(m.vista)) expect(permitidas.has(c.id), `una carta ajena en la vista de ${yo}`).toBe(true)
      if (m.vista.turno.espia) expect(turnoDe(m.vista)).toBe(yo)
    }
  })
  return { revisados: () => revisados }
}

describe('salas', () => {
  it('se arma una sala, se entra con el código y se ven los lugares', async () => {
    const a = await new Aparato().abrir({ t: 'crear', nombre: '  Agus  ', casa: 'brasa' })
    await hasta(() => a.sala)
    expect(codigo(a)).toMatch(/^[A-Z]{4}$/)
    expect(a.sala!.direccion).toBe(`http://${await ipDeLaRed()}:5173`)
    if (direcciones().length) expect(a.sala!.direccion).not.toMatch(/localhost|127\.0/)
    const b = await new Aparato().abrir({ t: 'mirar', codigo: codigo(a).toLowerCase() })
    await hasta(() => b.sala)
    expect(b.sala!.yo).toBeNull()
    b.mandar({ t: 'entrar', codigo: codigo(a), nombre: 'Valen', casa: 'brasa' })
    b.mandar({ t: 'entrar', codigo: codigo(a), nombre: 'agus', casa: 'petrel' })
    await hasta(() => b.errores.length === 2)
    expect(b.errores.map((e) => e.texto)).toEqual(['Ese color ya lo tiene Agus.', 'Ya hay alguien con ese nombre.'])
    b.mandar({ t: 'entrar', codigo: codigo(a), nombre: 'Valen', casa: 'petrel' })
    await hasta(() => a.sala!.lugares.length === 2)
    expect(a.sala!.lugares.map((l) => l.nombre)).toEqual(['Agus', 'Valen'])
    // Solo decide quien la creó.
    b.mandar({ t: 'empezar' })
    await hasta(() => b.errores.length === 3)
    a.mandar({ t: 'sacar', lugar: 1 })
    await hasta(() => b.errores.length === 4)
    expect(b.errores[3]!.afuera).toBe(true)
    const c = await new Aparato().abrir({ t: 'mirar', codigo: 'NADA' })
    await hasta(() => c.errores.length)
    expect(c.errores[0]!.afuera).toBe(true)
  })
  it('no se puede entrar a una partida empezada, ni más de seis', async () => {
    const [a] = await armar(['Agus', 'Valen'], 1)
    const x = await new Aparato().abrir({ t: 'entrar', codigo: codigo(a!), nombre: 'Tarde', casa: 'nudo' })
    await hasta(() => x.errores.length)
    expect(x.errores[0]!.texto).toBe('Esa partida ya empezó.')
    const b = await new Aparato().abrir({ t: 'crear', nombre: 'Sola', casa: 'nudo' })
    for (let i = 0; i < 6; i++) b.mandar({ t: 'sumar_bot', nivel: 'tranquilo' })
    await hasta(() => b.errores.length)
    expect(b.sala!.lugares).toHaveLength(6)
  })
})

describe('equipos en la sala', () => {
  it('se arman por orden de llegada, los cambia quien la creó y hacen falta cuatro', async () => {
    const a = await new Aparato().abrir({ t: 'crear', nombre: 'Agus', casa: 'brasa' }), equipos = (): number[] => a.sala!.lugares.map((l) => l.equipo)
    await hasta(() => a.sala)
    a.mandar({ t: 'cambiar_equipo', lugar: 0 })
    a.mandar({ t: 'opciones', opciones: { equipos: true } })
    a.mandar({ t: 'empezar' })
    await hasta(() => a.errores.length === 2)
    expect(a.errores.map((e) => e.texto)).toEqual(['No se puede cambiar de equipo.', 'En 2 contra 2 hacen falta cuatro. Podés sumar bots.'])
    const b = await new Aparato().abrir({ t: 'entrar', codigo: codigo(a), nombre: 'Valen', casa: 'petrel' })
    await hasta(() => b.sala)
    // Al resto no lo mueve quien no armó la sala.
    b.mandar({ t: 'cambiar_equipo', lugar: 0 })
    await hasta(() => b.errores.length)
    for (let i = 0; i < 3; i++) a.mandar({ t: 'sumar_bot', nivel: 'tranquilo' })
    await hasta(() => a.errores.length === 3)
    expect(equipos()).toEqual([0, 0, 1, 1])
    // Uno en cada equipo: Valen cambia de lugar con el último bot.
    a.mandar({ t: 'cambiar_equipo', lugar: 1 })
    await hasta(() => equipos()[1] === 1)
    expect(equipos()).toEqual([0, 1, 1, 0])
    a.mandar({ t: 'cambiar_equipo', lugar: 9 })
    a.mandar({ t: 'empezar' })
    await hasta(() => a.vista && b.vista)
    expect(a.vista!.jugadores.map((j) => j.equipo)).toEqual([0, 1, 1, 0])
    expect(a.vista!.orden.map((j) => a.vista!.jugadores[j]!.equipo! + a.vista!.jugadores[a.vista!.orden[0]!]!.equipo!).map((x) => x % 2)).toEqual([0, 1, 0, 1])
  })
  it('una persona ocupa el lugar de un bot si está lleno, y elige el modo y su equipo', async () => {
    const a = await new Aparato().abrir({ t: 'crear', nombre: 'Agus', casa: 'brasa' })
    await hasta(() => a.sala)
    a.mandar({ t: 'opciones', opciones: { equipos: true } })
    for (let i = 0; i < 3; i++) a.mandar({ t: 'sumar_bot', nivel: 'tranquilo' })
    await hasta(() => a.sala!.lugares.length === 4)
    const deBot = a.sala!.lugares[1]!.casa
    const b = await new Aparato().abrir({ t: 'entrar', codigo: codigo(a), nombre: 'Valen', casa: deBot })
    await hasta(() => b.sala)
    expect(b.sala!.lugares.map((l) => l.control)).toEqual(['humano', 'tranquilo', 'tranquilo', 'humano'])
    expect(b.sala!.lugares.map((l) => l.equipo).sort()).toEqual([0, 0, 1, 1])
    expect(new Set(b.sala!.lugares.map((l) => l.casa)).size).toBe(4)
    b.mandar({ t: 'opciones', opciones: { equipos: false } })
    await hasta(() => !a.sala!.opciones.equipos)
    b.mandar({ t: 'opciones', opciones: { tiempo: 0 } })
    await hasta(() => b.errores.length === 1)
    // Sin llenar la sala, el bot que tenía ese color cambia de color y se queda.
    const c = await new Aparato().abrir({ t: 'entrar', codigo: codigo(a), nombre: 'Lola', casa: a.sala!.lugares[1]!.casa })
    await hasta(() => c.sala)
    expect(c.sala!.lugares).toHaveLength(5)
    expect(new Set(c.sala!.lugares.map((l) => l.casa)).size).toBe(5)
  })
  it('con más de cuatro no se puede pasar a equipos', async () => {
    const a = await new Aparato().abrir({ t: 'crear', nombre: 'Agus', casa: 'brasa' })
    for (let i = 0; i < 4; i++) a.mandar({ t: 'sumar_bot', nivel: 'tranquilo' })
    a.mandar({ t: 'opciones', opciones: { equipos: true } })
    await hasta(() => a.errores.length)
    expect(a.errores[0]!.texto).toContain('primero sacá a alguien')
    expect(a.sala!.opciones.equipos).toBe(false)
  })
})

describe('partida', () => {
  it('nada secreto sale hacia quien no corresponde, en partidas enteras con todo prendido', async () => {
    for (const opciones of [{ terreno: true, tacticas: true, comandante: true, partidaCorta: true }, {}] as Record<string, boolean>[]) {
      const todos = await armar(['Agus', 'Valen', 'Lola'], 1, opciones), v = vigilar(todos)
      await avanzar(todos, () => false)
      expect(todos[0]!.vista!.fase).toBe('fin')
      expect(todos.flatMap((a) => a.errores)).toEqual([])
      expect(v.revisados()).toBeGreaterThan(200)
      // Al final se revela todo.
      expect(todos[1]!.vista!.jugadores.every((j) => j.objetivo)).toBe(true)
    }
  }, 60_000)
  it('en 2 contra 2 los compañeros se ven las cartas y los rivales nunca, en partidas enteras', async () => {
    // Los dos primeros juegan juntos; el otro equipo es una persona y un bot.
    const todos = await armar(['Agus', 'Valen', 'Lola'], 1, { equipos: true, tacticas: true }), v = vigilar(todos)
    expect(todos[0]!.vista!.jugadores.map((j) => j.equipo)).toEqual([0, 0, 1, 1])
    await avanzar(todos, () => false)
    const fin = todos[0]!.vista!
    expect(fin.fase).toBe('fin')
    expect(fin.jugadores.every((j) => j.objetivo === null)).toBe(true)
    expect(todos.flatMap((a) => a.errores)).toEqual([])
    expect(v.revisados()).toBeGreaterThan(200)
    // La carta dada le llega con su país al equipo, y tapada a los de enfrente.
    const dadas = (a: Aparato): (Carta | null)[] => a.crudos.flatMap((x) => { const m = JSON.parse(x) as AlDispositivo; return m.t === 'paso' ? m.eventos.flatMap((ev) => (ev.tipo === 'carta_dada' && ev.jugador < 2 ? [ev.carta] : [])) : [] })
    expect(dadas(todos[1]!).length).toBeGreaterThan(0)
    expect(dadas(todos[0]!)).toEqual(dadas(todos[1]!))
    expect(dadas(todos[1]!)).not.toContain(null)
    expect(dadas(todos[2]!)).toEqual(dadas(todos[1]!).map(() => null))
  }, 60_000)
  it('valida cada jugada: ni fuera de turno, ni por otro, ni inventada, ni sobre una mesa vieja', async () => {
    const todos = await armar(['Agus', 'Valen'])
    const activo = turnoDe(real(todos[0]!)), yo = todos[activo]!, otro = todos[1 - activo]!, antes = JSON.stringify(real(yo))
    otro.mandar({ t: 'jugar', n: otro.n, accion: { tipo: 'elegir_pais', jugador: activo, territorio: 'brasil' } })
    await hasta(() => otro.errores.length === 1)
    for (const accion of [{ tipo: 'elegir_pais', territorio: '__proto__' }, { tipo: 'elegir_pais' }, { tipo: 'regalar' }, { tipo: 'dar_carta', carta: 'todas' }, { tipo: 'proponer_pacto', rival: 1 }, { tipo: 'responder_pacto', rival: 1, acepta: 'si' }, { tipo: 'romper_pacto' }, { tipo: 'construir', territorio: 'brasil', obra: 'misil' }, { tipo: 'disparar', desde: 'brasil', hacia: 'chile', blanco: 'todo' }, { tipo: 'construir', territorio: 'brasil', obra: 'castillo' }, { tipo: 'ubicar', territorio: 'brasil', cantidad: 1e9 }, null]) yo.mandar({ t: 'jugar', n: yo.n, accion })
    yo.mandar({ t: 'jugar', n: yo.n - 1, accion: { tipo: 'elegir_pais', territorio: 'brasil' } })
    await hasta(() => yo.errores.length === 13)
    expect(JSON.stringify(real(yo))).toBe(antes)
    const n = yo.n
    yo.mandar({ t: 'jugar', n, accion: { tipo: 'elegir_pais', territorio: 'brasil' } })
    yo.mandar({ t: 'jugar', n, accion: { tipo: 'elegir_pais', territorio: 'argentina' } })
    await hasta(() => otro.n === n + 1 && yo.errores.length === 14)
    expect(real(yo).territorios.brasil!.dueno).toBe(activo)
    expect(real(yo).territorios.argentina!.dueno).toBe(-1)
  })
  it('quien se corta vuelve a su lugar con todo lo suyo', async () => {
    const todos = await armar(['Agus', 'Valen'])
    await avanzar(todos, () => todos[0]!.vista!.ronda >= 2)
    const b = todos[1]!, antes = b.vista
    b.cortar()
    await hasta(() => todos[0]!.sala!.lugares[1]!.conectado === false, 'el aviso de desconexión')
    const vuelto = await new Aparato().abrir({ t: 'volver', codigo: codigo(b), llave: b.llave })
    await hasta(() => vuelto.vista && todos[0]!.sala!.lugares[1]!.conectado)
    expect(vuelto.vista).toEqual(antes)
    const falso = await new Aparato().abrir({ t: 'volver', codigo: codigo(b), llave: 'inventada' })
    await hasta(() => falso.errores.length)
    expect(falso.vista).toBeNull()
  })
  it('un bot lo reemplaza y al volver recupera el lugar', async () => {
    const todos = await armar(['Agus', 'Valen'])
    const [a, b] = todos as [Aparato, Aparato]
    await avanzar(todos, () => a.vista!.fase === 'refuerzos')
    b.mandar({ t: 'reemplazar', lugar: 0 })
    a.mandar({ t: 'reemplazar', lugar: 1 })
    await hasta(() => a.errores.length && b.errores.length)
    b.cortar()
    await hasta(() => !a.sala!.lugares[1]!.conectado)
    a.mandar({ t: 'reemplazar', lugar: 1 })
    await hasta(() => a.sala!.lugares[1]!.suplente && a.vista!.jugadores[1]!.control === 'tranquilo')
    const ronda = a.vista!.ronda
    await avanzar([a], () => a.vista!.ronda > ronda + 1 || a.vista!.fase === 'fin')
    if (a.vista!.fase === 'fin') return
    const vuelto = await new Aparato().abrir({ t: 'volver', codigo: codigo(b), llave: b.llave })
    await hasta(() => vuelto.vista?.jugadores[1]!.control === 'humano' && !a.sala!.lugares[1]!.suplente)
    expect(vuelto.vista!.jugadores[1]!.objetivo).toBe(b.vista!.jugadores[1]!.objetivo)
  }, 20_000)
  it('si se reinicia el servidor, la partida sigue donde estaba', async () => {
    const todos = await armar(['Agus', 'Valen'], 1)
    await avanzar(todos, () => todos[0]!.vista!.fase === 'refuerzos')
    const quieto = todos[0]!.vista!.jugadores[turnoDe(todos[0]!.vista!)]!.control === 'humano'
    const { puerto } = servidor
    await servidor.cerrar()
    const antes = todos.map((a) => a.vista!)
    await prender(puerto)
    const nuevos = await Promise.all(todos.map((a) => new Aparato().abrir({ t: 'volver', codigo: codigo(a), llave: a.llave })))
    await hasta(() => nuevos.every((a) => a.vista && a.sala))
    if (quieto) expect(nuevos.map((a) => a.vista)).toEqual(antes)
    expect(nuevos[0]!.n).toBeGreaterThanOrEqual(todos[0]!.n)
    const n = nuevos[0]!.n
    await avanzar(nuevos, () => nuevos[0]!.n > n + 20)
    expect(nuevos.flatMap((a) => a.errores)).toEqual([])
  }, 20_000)
  it('una sala guardada con el mapa viejo no rompe nada: se avisa y se puede armar otra', async () => {
    const [a] = await armar(['Agus'], 1), archivo = join(datos, `${codigo(a!)}.json`), { puerto } = servidor
    await servidor.cerrar()
    const g = JSON.parse(readFileSync(archivo, 'utf8')) as { estado: { version: number; territorios: Record<string, unknown> } }
    g.estado.version = 2
    delete g.estado.territorios.kamchatka
    writeFileSync(archivo, JSON.stringify(g))
    await prender(puerto)
    const b = await new Aparato().abrir({ t: 'volver', codigo: codigo(a!), llave: a!.llave })
    await hasta(() => b.errores.length)
    expect(b.errores[0]).toMatchObject({ afuera: true, texto: 'La partida de esa sala es de antes: el mapa cambió y ya no se puede continuar. Armá una sala nueva.' })
    const c = await new Aparato().abrir({ t: 'crear', nombre: 'Agus', casa: 'brasa' })
    await hasta(() => c.sala)
    expect(codigo(c)).not.toBe(codigo(a!))
  })
})

describe('reloj', () => {
  it('lo ven todos, es de quien juega y baja solo', async () => {
    const todos = await armar(['Agus', 'Valen'], 0, { tiempo: 90 })
    await hasta(() => todos.every((a) => a.reloj))
    expect(todos[0]!.reloj).toMatchObject({ jugador: turnoDe(real(todos[0]!)), corre: true })
    expect(todos[0]!.reloj!.resta).toBeGreaterThan(19_000)
    await avanzar(todos, () => todos[0]!.vista!.fase === 'refuerzos')
    await hasta(() => todos.every((a) => a.reloj!.resta > 80_000 && a.reloj!.resta <= 90_000 && a.reloj!.jugador === turnoDe(real(a))), 'el reloj del turno')
  })
  it('sin límite no hay reloj, y solo valen los tiempos de la lista', async () => {
    const [a] = await armar(['Agus', 'Valen'], 0, { tiempo: 0 })
    expect(a!.reloj).toBeNull()
    const b = await new Aparato().abrir({ t: 'crear', nombre: 'Lola', casa: 'nudo' })
    await hasta(() => b.sala)
    expect(b.sala!.opciones.tiempo).toBe(150)
    b.mandar({ t: 'opciones', opciones: { tiempo: 1, terreno: true } })
    await hasta(() => b.sala!.opciones.terreno)
    expect(b.sala!.opciones.tiempo).toBe(150)
  })
  it('se pausa si se corta quien juega, y sigue con lo que quedaba', async () => {
    const todos = await armar(['Agus', 'Valen'])
    await avanzar(todos, () => todos[0]!.vista!.fase === 'refuerzos' && turnoDe(todos[0]!.vista!) === 1)
    const [a, b] = todos as [Aparato, Aparato]
    await hasta(() => a.reloj?.jugador === 1 && a.reloj.corre && a.reloj.resta > 100_000)
    b.cortar()
    await hasta(() => a.reloj?.corre === false, 'la pausa')
    const queda = a.reloj!.resta
    await new Promise((ok) => setTimeout(ok, 120))
    const vuelto = await new Aparato().abrir({ t: 'volver', codigo: codigo(b), llave: b.llave })
    await hasta(() => a.reloj!.corre && vuelto.reloj?.corre, 'que siga')
    expect(Math.abs(a.reloj!.resta - queda)).toBeLessThan(30)
  })
  it('nadie puede mandar el fin del tiempo de otro ni el propio', async () => {
    const todos = await armar(['Agus', 'Valen']), antes = JSON.stringify(real(todos[0]!))
    for (const a of todos) a.mandar({ t: 'jugar', n: a.n, accion: { tipo: 'tiempo_agotado', jugador: turnoDe(a.vista!) } })
    await hasta(() => todos.every((a) => a.errores.length))
    expect(JSON.stringify(real(todos[0]!))).toBe(antes)
  })
  it('si nadie toca nada, el servidor cierra cada turno, avisa y no cuenta ningún secreto', async () => {
    await servidor.cerrar()
    await prender(0, 5000, 0.2)
    const todos = await armar(['Agus', 'Valen', 'Lola'], 0, { partidaCorta: true, tacticas: true, comandante: true, terreno: true }), v = vigilar(todos)
    await hasta(() => todos.every((a) => a.vista!.fase === 'fin'), 'el final')
    expect(v.revisados()).toBeGreaterThan(60)
    for (const a of todos) expect(a.crudos.some((x) => x.includes('"tipo":"tiempo_agotado"'))).toBe(true)
    expect(todos.flatMap((a) => a.errores)).toEqual([])
  }, 20_000)
})

it('sirve la web compilada y nada de afuera de su carpeta', async () => {
  mkdirSync(join(datos, 'web'))
  writeFileSync(join(datos, 'web', 'index.html'), 'la web')
  writeFileSync(join(datos, 'secreto.txt'), 'no')
  await servidor.cerrar()
  const s = servidor = await levantar({ puerto: 0, host: '127.0.0.1', datos, web: `${datos}/web`.replaceAll('\\', '/') })
  for (const ruta of ['/', '/?sala=ABCD', '/demo-mesa', '/..%2fsecreto.txt', '/..%5csecreto.txt']) expect(await (await fetch(`http://127.0.0.1:${s.puerto}${ruta}`)).text(), ruta).toBe('la web')
})

it('a quien manda mensajes sin parar se le corta', async () => {
  await servidor.cerrar()
  await prender(0, 40)
  const a = await new Aparato().abrir({ t: 'crear', nombre: 'Agus', casa: 'brasa' })
  await hasta(() => a.sala)
  for (let i = 0; i < 200; i++) a.mandar({ t: 'cambiar_equipo', lugar: 0 })
  await hasta(() => a.cerro, 'el corte')
})
it('desde afuera no se puede elegir el código, listar salas ni caer en una cualquiera', async () => {
  const [a] = await armar(['Agus', 'Valen']), pedir = async (metodo: string, sala: string, cuerpo: object): Promise<Response> => fetch(`http://127.0.0.1:${servidor.puerto}/matchmake/${metodo}/${sala}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
  for (const metodo of ['join', 'joinOrCreate', 'reconnect', 'query']) expect((await pedir(metodo, SALA, { nombre: 'X', casa: 'nudo' })).ok, metodo).toBe(false)
  const mia = await (await pedir('create', SALA, { nombre: 'X', casa: 'nudo', codigo: codigo(a!) })).json() as { roomId: string }
  expect(mia.roomId).toMatch(/^[A-Z]{4}$/)
  expect(mia.roomId).not.toBe(codigo(a!))
  // Lo que no tiene nombre o color no llega a abrir una sala.
  for (const cuerpo of [{}, { nombre: 'X' }, { nombre: '  ', casa: 'nudo' }, { nombre: 'X', casa: 'violeta' }]) expect((await pedir('create', SALA, cuerpo)).status).toBe(CODIGO.rechazo)
})
it('seis personas juegan juntas y nadie más entra', async () => {
  const casas = ['brasa', 'petrel', 'anzuelo', 'junco', 'nacar', 'nudo'] as const, todos = [await new Aparato().abrir({ t: 'crear', nombre: 'P0', casa: 'brasa' })]
  await hasta(() => todos[0]!.sala)
  for (let i = 1; i < 6; i++) { const x = await new Aparato().abrir({ t: 'entrar', codigo: codigo(todos[0]!), nombre: `P${i}`, casa: casas[i]! }); await hasta(() => x.sala?.yo === i); todos.push(x) }
  const de7 = await new Aparato().abrir({ t: 'entrar', codigo: codigo(todos[0]!), nombre: 'P6', casa: 'nudo' })
  await hasta(() => de7.errores.length)
  expect(de7.errores[0]!.texto).toBe('La sala está llena.')
  todos[0]!.mandar({ t: 'empezar' })
  await hasta(() => todos.every((x) => x.vista))
  const v = vigilar(todos)
  await avanzar(todos, () => false)
  expect(todos.every((x) => x.vista!.fase === 'fin')).toBe(true)
  expect(todos.flatMap((x) => x.errores)).toEqual([])
  expect(v.revisados()).toBeGreaterThan(200)
}, 60_000)
it('los bots llegan con nombre y estilo, sin repetir, y los ven todos', async () => {
  const [a, b] = await armar(['Agus', 'Valen'], 4) as [Aparato, Aparato]
  const bots = a.sala!.lugares.slice(2)
  expect(new Set(a.sala!.lugares.map((l) => l.nombre)).size).toBe(6)
  for (const l of bots) expect(PERSONAJES.find((p) => p.nombre === l.nombre)?.estilo).toBe(l.estilo)
  expect(a.sala!.lugares.slice(0, 2).map((l) => l.estilo)).toEqual([null, null])
  expect(b.vista!.jugadores.map((j) => j.estilo)).toEqual(a.sala!.lugares.map((l) => l.estilo))
})
