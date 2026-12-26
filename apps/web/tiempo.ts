/**
 * El reloj del turno, mirado en pantalla: en un dispositivo compartido y por sala.
 *   npm run tiempo -w @vendaval/web        (levanta su propio servidor, con segundos más cortos para las salas)
 */
import { chromium, type Page } from '@playwright/test'
import { claveDelReloj, crearPartida, IDS, turnoDe, type Estado } from '@vendaval/engine'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { como, manosDe } from './manos.ts'
import { revisar } from './revisar.ts'

const RAIZ = fileURLToPath(new URL('../../', import.meta.url)), PUERTO = 5187, BASE = `http://localhost:${PUERTO}/`
const datos = mkdtempSync(join(tmpdir(), 'vendaval-tiempo-')), fallas: string[] = []
const exigir = (ok: boolean, que: string): void => { if (!ok) fallas.push(que) }
const servidor = spawn(process.execPath, ['dev.ts'], { cwd: RAIZ, env: { ...process.env, PORT: String(PUERTO), VENDAVAL_DATOS: datos, VENDAVAL_SEGUNDO: '100', VENDAVAL_WEB: join(datos, 'web') } })
await new Promise<void>((ok, mal) => { servidor.stdout.on('data', (x) => { if (String(x).includes('está andando')) ok() }); servidor.on('exit', () => mal(new Error('el servidor no arrancó'))) })
const navegador = await chromium.launch({ channel: 'chrome' })
const abrir = async (width: number, height: number): Promise<Page> => {
  const p = await (await navegador.newContext(como(width, height))).newPage()
  p.setDefaultTimeout(15_000)
  p.on('pageerror', (e) => fallas.push(e.message))
  await p.goto(BASE)
  return p
}
const reloj = async (p: Page): Promise<number> => { const [m, s] = (await p.locator('.reloj').textContent())!.split(':').map(Number); return m! * 60 + s! }
const mirar = async (p: Page, donde: string): Promise<void> => { await p.waitForTimeout(300); fallas.push(...(await p.evaluate(revisar)).map((f) => `${donde}: ${f}`)) }

/** Turno de Agus, en ataque, con lo que se le pida de tiempo. */
function guardada(resta: number): { v: 1; estado: Estado; eventos: []; marcas: number[]; vieron: number[]; reloj: { clave: string; resta: number } } {
  const { estado: e } = crearPartida({ semilla: 5, opciones: { repartoAlAzar: true }, jugadores: [{ nombre: 'Agus', casa: 'brasa', control: 'humano' }, { nombre: 'Valen', casa: 'petrel', control: 'humano' }] })
  Object.assign(e, { orden: [0, 1], puesto: 0, fase: 'ataque', ronda: 3 })
  for (const [i, id] of IDS.entries()) Object.assign(e.territorios[id]!, { dueno: i % 2, tropas: 2 })
  Object.assign(e.territorios.francia!, { dueno: 0, tropas: 6 })
  Object.assign(e.territorios.espana!, { dueno: 1, tropas: 5 })
  for (const j of e.jugadores) Object.assign(j, { listo: true, porUbicar: 0, reserva: 0 })
  return { v: 1, estado: e, eventos: [], marcas: [0, 0], vieron: [0, 1], reloj: { clave: claveDelReloj(e), resta } }
}
async function compartido(ancho: number, alto: number): Promise<void> {
  const p = await abrir(ancho, alto), { boton, pais } = manosDe(p), donde = `${ancho}×${alto}`
  await p.evaluate((g) => localStorage.setItem('vendaval.partida', JSON.stringify(g)), guardada(36_000))
  await p.reload()
  await boton('Continuar').click()
  await p.waitForSelector('.cartel')
  await p.waitForTimeout(1500)
  exigir((await reloj(p)) === 36, `${donde}: corrió antes de tocar "Soy…"`)
  await boton('Soy Agus').click()
  await pais('francia')
  await p.waitForSelector('.ficha.origen')
  await pais('espana')
  await boton('Un asalto').click()
  await p.waitForSelector('[data-animando=true]')
  const antes = await reloj(p)
  await p.waitForTimeout(2200)
  exigir(await p.locator('[data-animando=true]').count() === 1 && (await reloj(p)) === antes, `${donde}: corrió durante los dados`)
  await p.waitForSelector('[data-animando=false]')
  exigir(await p.locator('.reloj.apura').count() === 0, `${donde}: cambió de color antes de los 30 segundos`)
  await p.waitForSelector('.reloj.apura')
  exigir((await reloj(p)) <= 30, `${donde}: cambió de color antes de los 30 segundos`)
  // Recargar no devuelve tiempo.
  await p.reload()
  await boton('Continuar').click()
  await p.waitForSelector('.cartel')
  const queda = await reloj(p)
  exigir(queda <= 30 && queda > 20, `${donde}: al recargar quedó en ${queda}`)
  // Se la deja con poco: desde otra página, porque al irse guarda lo que le quedaba.
  const g = await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('vendaval.partida')!); x.reloj.resta = 1200; return x as unknown })
  await p.goto('about:blank')
  await p.goto(BASE)
  await p.evaluate((x) => localStorage.setItem('vendaval.partida', JSON.stringify(x)), g)
  await p.reload()
  await boton('Continuar').click()
  await boton('Soy Agus').click()
  await p.waitForSelector('text=Se terminó el tiempo de Agus.')
  await p.waitForSelector('text=Pasale el dispositivo a Valen')
  exigir((await reloj(p)) === 150, `${donde}: el turno siguiente no arranca con todo`)
  await mirar(p, donde)
  if (ancho < 500) await p.screenshot({ path: join(RAIZ, 'docs', 'capturas', 'celular-se-acabo.png') })
  await p.waitForSelector('.se-acabo p', { state: 'detached' })
}
/** Nadie toca nada: el servidor reparte, ubica y pasa los turnos. Con segundos de 100 ms, un turno son 9 s. */
async function porSala(): Promise<void> {
  const a = await abrir(1440, 900), b = await abrir(390, 844), ma = manosDe(a), mb = manosDe(b)
  await ma.boton(/^Cada uno en el suyo/).click()
  await a.getByLabel('Tu nombre').fill('Agus')
  await ma.boton('Crear la sala').click()
  const codigo = (await a.locator('.codigo').textContent())!
  await b.getByLabel('Unirme a una partida').fill(codigo)
  await mb.boton('Unirme').click()
  await b.getByLabel('Tu nombre').fill('Valen')
  await mb.boton('Entrar a la sala').click()
  await b.waitForSelector('text=Hay 2:30 por turno.')
  await a.locator('.sentados li').nth(1).waitFor()
  await a.getByText('1:30', { exact: true }).click()
  await b.waitForSelector('text=Hay 1:30 por turno.')
  await ma.boton('Empezar').click()
  await Promise.all([a, b].map((p) => p.waitForSelector('.se-acabo p')))
  const real = (): Estado => (JSON.parse(readFileSync(join(datos, `${codigo}.json`), 'utf8')) as { estado: Estado }).estado
  const hasta = async (f: () => boolean, que: string): Promise<void> => { for (let i = 0; i < 1200; i++) { if (f()) return; await a.waitForTimeout(50) } throw new Error(`no llegó: ${que}`) }
  // El reparto se apura a mano: acá alcanza con ver que elige solo.
  await hasta(() => { for (const [i, p] of [a, b].entries()) { const e = real(); if (e.fase === 'eleccion' && turnoDe(e) === i) void p.evaluate((ids) => { const b = document.getElementById(`ficha-${ids[Math.floor(Math.random() * ids.length)]!}`); b?.closest('button')!.click() }, IDS.filter((x) => real().territorios[x]!.dueno < 0)) } return real().fase === 'ubicacion' }, 'la ubicación')
  await hasta(() => real().fase === 'refuerzos' && turnoDe(real()) === 1, 'un turno de Valen')
  await a.waitForTimeout(900)
  exigir(await a.locator('.jugadores .activo .reloj').count() === 1 && await b.locator('.jugadores .activo .reloj').count() === 1, 'el reloj no lo ven los dos')
  const url = b.url()
  const ctx = b.context()
  await b.close()
  await a.waitForTimeout(500)
  const quieto = await reloj(a)
  await a.waitForTimeout(1500)
  exigir(quieto > 0 && (await reloj(a)) === quieto, `no se pausó al cortarse quien juega: ${quieto} y ${await reloj(a)}`)
  const c = await ctx.newPage()
  await c.goto(url)
  await c.waitForSelector('.panel-accion')
  await a.waitForSelector('text=Se terminó el tiempo de Valen.')
  await c.waitForSelector('text=Se terminó el tiempo de Valen.')
  await mirar(a, 'sala, compu')
  await mirar(c, 'sala, celular')
}
const t0 = performance.now()
await Promise.all([['compartido, compu', () => compartido(1440, 900)], ['compartido, celular', () => compartido(390, 844)], ['por sala', porSala]].map(async ([que, f]) => {
  try { await (f as () => Promise<void>)() } catch (err) { fallas.push(`${que as string}: ${(err as Error).message.slice(0, 500)}`) }
}))
await navegador.close()
servidor.removeAllListeners('exit')
await new Promise((ok) => { servidor.once('exit', ok); servidor.kill('SIGKILL') })
rmSync(datos, { recursive: true, force: true })
if (fallas.length) process.exitCode = 1
console.log(`${fallas.length ? '✗' : '✓'} reloj, en ${Math.round((performance.now() - t0) / 1000)} s${[...new Set(fallas)].map((f) => `\n    ${f}`).join('')}`)
