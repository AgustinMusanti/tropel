/**
 * Juega partidas por sala con varios navegadores a la vez, tocando la interfaz.
 *   npm run en-linea -w @vendaval/web        (levanta su propio servidor, en otro puerto y con sus propias salas)
 *   Una sola: `-- 0` (compu y celular, con recarga y reinicio del servidor) o `-- 1` (tres personas y un bot).
 * Después de cada jugada, lo que tiene cada pantalla es exactamente lo que el servidor le puede mostrar.
 */
import { chromium, type BrowserContext, type Page } from '@playwright/test'
import { decidir, objetivo, turnoDe, vistaPara, type Estado, type Vista } from '@vendaval/engine'
import { deepStrictEqual } from 'node:assert'
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { manosDe } from './manos.ts'
import { revisar } from './revisar.ts'

const RAIZ = fileURLToPath(new URL('../../', import.meta.url))
const foto = (n: string): string => join(RAIZ, 'docs', 'capturas', `${n}.png`)
interface Caso { nombre: string; puerto: number; gente: { nombre: string; ancho: number; alto: number }[]; bots: number; opciones: string[]; equipos?: boolean; fotos: boolean }
const CASOS: Caso[] = [
  { nombre: 'compu y celular', puerto: 5183, gente: [{ nombre: 'Agus', ancho: 1440, alto: 900 }, { nombre: 'Valen', ancho: 390, alto: 844 }], bots: 0, opciones: [], fotos: true },
  { nombre: 'tres personas y un bot, todo prendido', puerto: 5193, gente: [{ nombre: 'Agus', ancho: 1920, alto: 945 }, { nombre: 'Valen', ancho: 844, alto: 390 }, { nombre: 'Lola', ancho: 375, alto: 667 }], bots: 1, opciones: ['Cartas tácticas', 'Comandante', 'Partida corta'], fotos: false },
  { nombre: '2 contra 2: dos personas juntas contra dos bots', puerto: 5203, gente: [{ nombre: 'Agus', ancho: 1440, alto: 900 }, { nombre: 'Valen', ancho: 844, alto: 390 }], bots: 2, opciones: [], equipos: true, fotos: false },
]
const TAMANOS = [[1920, 945], [1366, 650], [1440, 900], [1024, 768], [768, 1024], [844, 390], [667, 375], [390, 844], [375, 667]] as const
const navegador = await chromium.launch({ channel: 'chrome' })

async function jugarEntera(c: Caso): Promise<void> {
  const fallas: string[] = [], datos = mkdtempSync(join(tmpdir(), 'vendaval-salas-')), t0 = performance.now()
  let servidor: ChildProcess | null = null, codigo = '', ultima = '', jugadas = 0, rondas = 0
  const prender = (): Promise<void> => new Promise((ok, mal) => {
    servidor = spawn(process.execPath, ['dev.ts'], { cwd: RAIZ, env: { ...process.env, PORT: String(c.puerto), VENDAVAL_DATOS: datos, VENDAVAL_RITMO: '0.02', VENDAVAL_MODO: 'prueba', VENDAVAL_WEB: join(datos, 'web') } })
    servidor.stdout!.on('data', (x) => { if (String(x).includes('está andando')) ok() })
    servidor.stderr!.on('data', (x) => { console.error(String(x)) })
    servidor.on('exit', (n) => mal(new Error(`el servidor se cerró (${n})`)))
  })
  const apagar = (): Promise<void> => new Promise((ok) => { servidor!.once('exit', () => ok()); servidor!.kill('SIGKILL') })
  const real = (): Estado => (JSON.parse(readFileSync(join(datos, `${codigo}.json`), 'utf8')) as { estado: Estado }).estado

  interface Pantalla { p: Page; ctx: BrowserContext; quien: string }
  const base = `http://localhost:${c.puerto}/`
  const abrirPagina = async (ctx: BrowserContext, quien: string): Promise<Page> => {
    const p = await ctx.newPage()
    p.setDefaultTimeout(10_000)
    // Mientras el servidor está apagado, que la conexión falle es lo esperado.
    p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|Failed to load resource/.test(m.text())) fallas.push(`${quien}: ${m.text()}`) })
    p.on('pageerror', (e) => fallas.push(`${quien}: ${e.message}`))
    return p
  }
  const revisarla = async (x: Pantalla, donde: string, conFoto = c.fotos): Promise<void> => {
    await x.p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations === 1).map((a) => a.finished.catch(() => undefined))).then(() => undefined))
    fallas.push(...(await x.p.evaluate(revisar)).map((f) => `${x.quien}, ${donde}: ${f}`))
    if (conFoto) await x.p.screenshot({ path: foto(`linea-${x.quien === 'Agus' ? 'compu' : 'celular'}-${donde}`) })
  }
  const mirar = (x: Pantalla): Promise<{ estado: Vista; mesa: Vista['territorios']; quieto: boolean }> => x.p.evaluate(() => {
    const { usarJuego } = (window as unknown as { vendaval: { usarJuego: { getState: () => { estado: Vista; mesa: Vista['territorios']; animando: boolean; enviando: boolean } } } }).vendaval
    const { estado, mesa, animando, enviando } = usarJuego.getState()
    return { estado, mesa, quieto: !animando && !enviando }
  })
  /** Espera a que la pantalla se ponga al día con el servidor. */
  const alDia = async (x: Pantalla, i: number): Promise<Vista> => {
    let v = await mirar(x)
    for (let k = 0; k < 600; k++) {
      const espero = JSON.parse(JSON.stringify(vistaPara(real(), i))) as Vista
      if (v.quieto && JSON.stringify(v.estado) === JSON.stringify(espero) && JSON.stringify(v.mesa) === JSON.stringify(espero.territorios)) return v.estado
      await new Promise((ok) => setTimeout(ok, 25))
      v = await mirar(x)
    }
    deepStrictEqual(v.estado, JSON.parse(JSON.stringify(vistaPara(real(), i))), `${x.quien} no se puso al día`)
    throw new Error(`${x.quien} no se puso al día: ${v.quieto ? 'la mesa mostrada es otra' : 'sigue animando'}`)
  }
  const todos: Pantalla[] = []
  try {
    await prender()
    for (const g of c.gente) {
      const celu = g.ancho < 1000, ctx = await navegador.newContext({ viewport: { width: g.ancho, height: g.alto }, ...(celu && { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }) })
      await ctx.addInitScript(() => {
        localStorage.setItem('vendaval.velocidad', localStorage.getItem('vendaval.velocidad') ?? 'instantanea')
        const w = window as unknown as { avisos: number; tapo: string[] }
        w.avisos = 0
        w.tapo = []
        navigator.vibrate = () => true
        document.addEventListener('DOMContentLoaded', () => new MutationObserver((ms) => {
          for (const m of ms) for (const n of m.addedNodes) if (n instanceof HTMLElement) {
            if (n.matches('.te-toca p')) w.avisos++
            // Nada puede tapar el juego entre turnos: solo el final.
            const velo = n.matches('.velo') ? n : n.querySelector('.velo')
            if (velo && !velo.querySelector('.final')) w.tapo.push(velo.textContent ?? '')
          }
        }).observe(document.body, { childList: true, subtree: true }))
      })
      todos.push({ p: await abrirPagina(ctx, g.nombre), ctx, quien: g.nombre })
    }
    const [a, b] = todos as [Pantalla, Pantalla], hacer = todos.map((x) => manosDe(x.p))
    await a.p.goto(base)
    await revisarla(a, 'portada')
    await hacer[0]!.boton(/^Cada uno en el suyo/).click()
    await a.p.getByLabel('Tu nombre').fill('Agus')
    await revisarla(a, 'lugar')
    await hacer[0]!.boton('Crear la sala').click()
    codigo = (await a.p.locator('.codigo').textContent())!
    const link = (await a.p.locator('.link').textContent())!
    if (!/^http:\/\/\d+\.\d+\.\d+\.\d+:\d+\/\?sala=[A-Z]{4}$/.test(link) || /127\.0/.test(link)) fallas.push(`el link no usa la IP de la red: ${link}`)
    for (const [i, x] of todos.entries()) {
      if (!i) continue
      // Uno entra con el link de la red, los demás escribiendo el código.
      if (i === 1) await x.p.goto(link)
      else { await x.p.goto(base); await x.p.getByLabel('Unirme a una partida').fill(codigo.toLowerCase()); await hacer[i]!.boton('Unirme').click() }
      await x.p.getByLabel('Tu nombre').fill(x.quien)
      if (await x.p.getByRole('radio', { name: 'Brasa' }).isEnabled()) fallas.push('se puede elegir un color ocupado')
      if (i === 1) { await x.p.getByRole('radio', { name: 'Anzuelo' }).check({ force: true }); await revisarla(x, 'entrar') }
      await hacer[i]!.boton('Entrar a la sala').click()
      await x.p.waitForSelector('.sentados')
    }
    if (c.equipos) {
      await a.p.getByRole('radio', { name: '2 contra 2' }).click({ force: true })
      await a.p.waitForSelector('.titulo-equipo')
      if (await hacer[0]!.boton('Empezar').isEnabled()) fallas.push('se puede empezar 2 contra 2 sin ser cuatro')
      if (await hacer[1]!.boton(/^Pasar a (?!Valen)/).count()) fallas.push('cualquiera puede cambiar los equipos')
    }
    for (let i = 0; i < c.bots; i++) await hacer[0]!.boton('Bot picante').click()
    await a.p.waitForFunction((n) => document.querySelectorAll('.sentados li:not(.vacio)').length === n, todos.length + c.bots)
    if (c.equipos) {
      // Se separan y se vuelven a juntar: cambia de lugar con el último del otro equipo.
      const suEquipo = (): Promise<string | null> => a.p.evaluate(() => [...document.querySelectorAll('.sentados')].findIndex((u) => u.textContent!.includes('Valen')).toString())
      for (const [boton, queda] of [['Pasar a Valen al equipo Plata', '1'], ['Pasar a Valen al equipo Cobre', '0']] as const) { await hacer[0]!.boton(boton).click(); await a.p.waitForFunction((q) => [...document.querySelectorAll('.sentados')].findIndex((u) => u.textContent!.includes('Valen')).toString() === q, queda) }
      if (await suEquipo() !== '0') fallas.push('no volvió a su equipo')
    }
    if (c.opciones.length) { await a.p.getByText('Opciones de partida').click(); for (const o of c.opciones) await a.p.getByRole('switch', { name: o }).click() }
    await hacer[0]!.boton('Copiar el link').click()
    await hacer[0]!.boton('Copiado').waitFor()
    await revisarla(a, 'sala')
    await revisarla(b, 'sala')
    // En el celular, quien arma la sala también tiene que ver todo.
    if (c.fotos) { await a.p.setViewportSize({ width: 390, height: 844 }); fallas.push(...(await a.p.evaluate(revisar)).map((f) => `sala en vertical: ${f}`)); await a.p.screenshot({ path: foto('linea-celular-sala-propia') }); await a.p.setViewportSize({ width: 1440, height: 900 }) }
    await hacer[0]!.boton('Empezar').click()
    for (const x of todos) await x.p.waitForSelector('.panel-accion')

    let lento = 0
    const hechos = new Set<string>()
    const unaVez = (que: string, si: boolean): boolean => { if (!si || hechos.has(que)) return false; hechos.add(que); return true }
    for (let k = 0; k < 3000; k++) {
      let vistas: Vista[] = []
      // Con bots, el servidor sigue solo: se espera a que le toque a una persona.
      for (;;) {
        const e = real(), t = turnoDe(e)
        if (e.fase !== 'fin' && t >= todos.length) { await new Promise((ok) => setTimeout(ok, 30)); continue }
        vistas = []
        for (const [i, x] of todos.entries()) vistas.push(await alDia(x, i))
        break
      }
      const e = real(), yo = turnoDe(e)
      rondas = e.ronda
      if (e.fase === 'fin') break
      for (const [i, x] of todos.entries()) {
        const { texto, panel, propias } = await x.p.evaluate(() => ({ texto: document.querySelector('#app')!.textContent!, panel: document.querySelector('.panel-accion')?.getAttribute('aria-label'), propias: document.querySelector<HTMLElement>('.propias')?.innerText ?? '' }))
        if ((panel === 'Tu jugada') !== (i === yo)) fallas.push(`${x.quien} ${i === yo ? 'no puede jugar en su turno' : 'puede jugar fuera de turno'}`)
        if (c.equipos && !/\d+\/30|Ya llegaron/.test(propias)) fallas.push(`${x.quien} no ve el marcador`)
        if (!c.equipos) for (const j of e.jugadores) {
          const titulo = objetivo(j.objetivo, e.jugadores.length).titulo
          if (j.id === i ? !propias.includes(titulo) : texto.includes(titulo)) fallas.push(j.id === i ? `${x.quien} no ve su objetivo` : `${x.quien} ve un objetivo ajeno`)
        }
        if (i !== yo && !texto.includes(e.fase === 'eleccion' ? `${e.jugadores[yo]!.nombre} está eligiendo` : `Está jugando ${e.jugadores[yo]!.nombre}`)) fallas.push(`${x.quien} no sabe quién juega`)
      }
      if (unaVez('reparto', e.fase === 'eleccion' && k > 3)) for (const x of todos) await revisarla(x, 'reparto')
      if (unaVez('turno', e.ronda === 2 && e.fase === 'ataque')) for (const x of todos) await revisarla(x, 'turno')
      if (unaVez('cartas', e.ronda >= 3 && e.fase === 'refuerzos' && e.jugadores[yo]!.mano.length > 1)) for (const x of todos) await revisarla(x, 'cartas')
      // Los compañeros se ven las cartas.
      if (c.equipos && unaVez('compañero', e.ronda >= 2 && e.jugadores[0]!.mano.length > 0 && e.fase === 'ataque')) {
        await b.p.locator('.propias').click()
        await b.p.waitForSelector('text=Las cartas de Agus')
        await revisarla(b, 'compañero', false)
        await b.p.screenshot({ path: foto('linea-celular-companero') })
        await b.p.locator('.propias').click()
      }
      // Lo propio siempre a la vista tiene que entrar en cualquier pantalla, juegue quien juegue.
      if (unaVez('tamaños', e.ronda >= 3 && e.fase === 'ataque' && e.jugadores.every((j) => j.mano.length > 0))) for (const x of todos) {
        const era = x.p.viewportSize()!
        for (const [width, height] of TAMANOS) {
          await x.p.setViewportSize({ width, height })
          await x.p.waitForTimeout(150)
          await revisarla(x, `${width}x${height}`, false)
          if (process.env.FOTOS) await x.p.screenshot({ path: join(process.env.FOTOS, `${todos.length}-${x.quien}-${width}.png`) })
        }
        await x.p.setViewportSize(era)
      }
      // Una mira con las animaciones de siempre durante un rato: tiene que ponerse al día igual.
      if (unaVez('normal', e.ronda === 2)) { lento = k; await todos.at(-1)!.p.evaluate(() => (window as unknown as { vendaval: { cambiarVelocidad: (v: string) => void } }).vendaval.cambiarVelocidad('normal')) }
      if (unaVez('instantanea', lento > 0 && k > lento + 14)) await todos.at(-1)!.p.evaluate(() => (window as unknown as { vendaval: { cambiarVelocidad: (v: string) => void } }).vendaval.cambiarVelocidad('instantanea'))
      if (unaVez('recarga', e.ronda >= 2 && e.fase === 'ataque' && yo === 1)) {
        await b.p.reload()
        await b.p.waitForSelector('.panel-accion')
        deepStrictEqual(await alDia(b, 1), vistas[1], 'al recargar cambió la partida')
        if (JSON.stringify(real()) !== JSON.stringify(e)) fallas.push('la recarga cambió algo en el servidor')
        continue
      }
      if (unaVez('reinicio', e.ronda >= 2 && e.fase === 'ataque' && yo === 0 && c.bots === 0)) {
        await apagar()
        await a.p.waitForSelector('text=Sin conexión. Volviendo a la partida…')
        await revisarla(b, 'sin-conexion')
        await prender()
        for (const [i, x] of todos.entries()) { await x.p.waitForSelector('text=Sin conexión', { state: 'detached' }); deepStrictEqual(await alDia(x, i), vistas[i], 'al reiniciar el servidor cambió la partida') }
        continue
      }
      if (unaVez('reemplazo', e.ronda >= 3 && c.bots > 0 && todos.length > 2 && yo !== 1)) {
        await b.p.close()
        await a.p.waitForSelector('text=Valen se desconectó, esperando…')
        for (const x of [a, todos[2]!]) await revisarla(x, 'desconectado')
        if (await manosDe(todos[2]!.p).boton('Que siga un bot').count()) fallas.push('cualquiera puede poner un bot')
        await a.p.screenshot({ path: foto('linea-compu-desconectado') })
        await hacer[0]!.boton('Que siga un bot').click()
        await a.p.waitForSelector('text=se desconectó', { state: 'detached' })
        if (real().jugadores[1]!.control !== 'tranquilo') fallas.push('el bot no quedó jugando')
        b.p = await abrirPagina(b.ctx, 'Valen')
        await b.p.goto(new URL(link).origin)
        hacer[1] = manosDe(b.p)
        await hacer[1]!.boton('Volver a la partida').click()
        await b.p.waitForSelector('.panel-accion')
        if (real().jugadores[1]!.control !== 'humano') fallas.push('al volver no recuperó el lugar')
        continue
      }
      const jugada = decidir(vistas[yo]!, yo, k % 2 ? 'picante' : 'tranquilo', Math.random)
      ultima = `${todos[yo]!.quien} ${JSON.stringify(jugada)}`
      jugadas++
      const antes = JSON.stringify(e)
      await hacer[yo]!.tocar(e, jugada)
      for (let n = 0; JSON.stringify(real()) === antes; n++) { if (n > 200) throw new Error('la jugada no llegó al servidor'); await new Promise((ok) => setTimeout(ok, 15)) }
    }
    if (real().fase !== 'fin') fallas.push('la partida no terminó')
    for (const q of ['recarga', c.equipos ? 'compañero' : c.bots ? 'reemplazo' : 'reinicio']) if (!hechos.has(q)) fallas.push(`no llegó a probar: ${q}`)
    for (const x of todos) { await x.p.waitForSelector('text=Países al final'); await revisarla(x, 'final') }
    for (const x of todos) {
      const { avisos, tapo } = await x.p.evaluate(() => { const w = window as unknown as { avisos: number; tapo: string[] }; return { avisos: w.avisos, tapo: w.tapo } })
      if (!avisos) fallas.push(`${x.quien} nunca vio "Te toca"`)
      if (tapo.length) fallas.push(`algo le tapó el juego a ${x.quien}: ${tapo[0]}`)
    }
    if (await manosDe(b.p).boton('Revancha').count()) fallas.push('la revancha la puede empezar cualquiera')
    ultima = 'revancha'
    await hacer[0]!.boton('Revancha').click()
    for (const x of todos) await x.p.waitForSelector('.panel-accion')

    // Nunca una pantalla vacía: ni con un servidor de otra versión, ni si algo falla al dibujar.
    ultima = 'servidor de otra versión'
    // Los mensajes de Colyseus son binarios: detrás de la clave va el número en un solo byte.
    await b.p.routeWebSocket(/sessionId=/, (ws) => {
      const s = ws.connectToServer()
      s.onMessage((m) => { const x = Buffer.from(m as Buffer); for (let i = x.indexOf('version'); i >= 0; i = x.indexOf('version', i + 1)) x[i + 7] = 1; ws.send(x) })
    })
    await b.p.reload()
    if (await manosDe(b.p).boton('Volver a la partida').count()) await manosDe(b.p).boton('Volver a la partida').click()
    await b.p.waitForSelector('text=El servidor quedó abierto con una versión anterior')
    await revisarla(b, 'otra-version', false)
    ultima = 'error al dibujar'
    a.p.removeAllListeners('console')
    a.p.removeAllListeners('pageerror')
    await a.p.evaluate(() => (window as unknown as { vendaval: { usarJuego: { setState: (x: object) => void } } }).vendaval.usarJuego.setState({ mesa: {} }))
    await a.p.waitForSelector('text=Algo falló y no se puede mostrar la partida')
    await revisarla(a, 'rescate', false)
    await a.p.reload()
    await a.p.waitForSelector('.panel-accion')
  } catch (err) {
    fallas.push(`${(err as Error).message.slice(0, 900)}\n    última jugada: ${ultima}`)
    for (const x of todos) await x.p.screenshot({ path: `${process.env.TEMP}/vendaval-linea-${x.quien}.png` }).catch(() => undefined)
  }
  if (fallas.length) process.exitCode = 1
  console.log(`${fallas.length ? '✗' : '✓'} ${c.nombre}: ${rondas} rondas y ${jugadas} jugadas en ${Math.round((performance.now() - t0) / 1000)} s${[...new Set(fallas)].map((f) => `\n    ${f}`).join('')}`)
  for (const x of todos) await x.ctx.close()
  servidor!.removeAllListeners('exit')
  await apagar()
  rmSync(datos, { recursive: true, force: true })
}
await Promise.all(CASOS.filter((_, i) => !process.argv[2] || Number(process.argv[2]) === i).map(jugarEntera))
await navegador.close()
