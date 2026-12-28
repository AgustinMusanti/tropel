/**
 * El celular: acostado, parado con la interfaz girada, gestos con los dedos y sonido.
 *   npm run celular -w @vendaval/web        (con el servidor de la raíz levantado)
 */
import { chromium, type BrowserContext, type CDPSession, type Page } from '@playwright/test'
import { networkInterfaces } from 'node:os'
import { revisar } from './revisar.ts'

const BASE = process.env.URL_BASE ?? 'http://localhost:5173/', FOTOS = process.env.FOTOS
const TAMANOS = [[667, 375], [740, 360], [844, 390], [932, 430]] as const
const fallas: string[] = []
const exigir = (ok: boolean, que: string): void => { if (!ok) fallas.push(que) }
// Deja sonar solo después de un toque, como un celular.
const navegador = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=document-user-activation-required'] })

const abrir = async (width: number, height: number, ruta: string, antes?: (c: BrowserContext) => Promise<void>): Promise<{ p: Page; cdp: CDPSession; cerrar: () => Promise<void> }> => {
  const c = await navegador.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  await antes?.(c)
  const p = await c.newPage()
  p.setDefaultTimeout(12_000)
  p.on('pageerror', (e) => fallas.push(`${width}×${height}: ${e.message}`))
  await p.goto(new URL(ruta, BASE).href)
  return { p, cdp: await c.newCDPSession(p), cerrar: () => c.close() }
}
type P = readonly [number, number]
const dedos = (cdp: CDPSession, tipo: 'touchStart' | 'touchMove' | 'touchEnd', ps: P[]): Promise<unknown> => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: ps.map(([x, y], id) => ({ x, y, id })) })
async function gesto(cdp: CDPSession, de: P[], a: P[]): Promise<void> {
  await dedos(cdp, 'touchStart', de)
  for (let i = 1; i <= 8; i++) await dedos(cdp, 'touchMove', de.map((d, k) => [d[0] + ((a[k]![0] - d[0]) * i) / 8, d[1] + ((a[k]![1] - d[1]) * i) / 8] as const))
  await dedos(cdp, 'touchEnd', [])
}
/** El encuadre, en las coordenadas de la interfaz. */
const encuadre = (p: Page): Promise<{ x: number; y: number; k: number }> => p.evaluate(() => { const m = document.querySelector<HTMLElement>('.capa')!.style.transform.match(/-?[\d.]+/g)!.map(Number); return { x: m[0]!, y: m[1]!, k: m[2]! } })
const cerca = (a: number, b: number, t = 2): boolean => Math.abs(a - b) <= t
const ficha = async (p: Page, id: string): Promise<P> => { const r = (await p.locator(`#ficha-${id}`).boundingBox())!; return [r.x + r.width / 2, r.y + r.height / 2] }

async function gestos(corto: number, largo: number, parado: boolean): Promise<void> {
  const donde = `${largo}×${corto}${parado ? ' girado' : ''}`
  const { p, cdp, cerrar } = await abrir(parado ? corto : largo, parado ? largo : corto, 'demo-mesa')
  /** De la interfaz a la pantalla. */
  const en = ([x, y]: P): P => (parado ? [corto - y, x] : [x, y])
  await p.waitForSelector('.panel-accion')
  exigir((await p.locator('.marco[data-girado=true]').count() === 1) === parado, `${donde}: el giro está al revés`)
  await p.waitForTimeout(400)
  // Todo lo que se dibuja queda dentro de la pantalla.
  fallas.push(...(await p.evaluate(revisar)).map((f) => `${donde}: ${f}`))
  // Arrastre: el mapa sigue al dedo, también en la dirección girada.
  const medio: P = [largo * 0.62, corto * 0.6], a = await encuadre(p)
  await gesto(cdp, [en(medio)], [en([medio[0] - 60, medio[1] - 25])])
  const b = await encuadre(p)
  exigir(cerca(b.x - a.x, -60, 8) && cerca(b.y - a.y, -25, 8) && b.k === a.k, `${donde}: el arrastre movió ${Math.round(b.x - a.x)}, ${Math.round(b.y - a.y)} y tenía que mover -60, -25`)
  // Pellizco: lo que está entre los dedos se queda ahí.
  const fijo = [(medio[0] - b.x) / b.k, (medio[1] - b.y) / b.k] as const
  await gesto(cdp, [en([medio[0] - 40, medio[1]]), en([medio[0] + 40, medio[1]])], [en([medio[0] - 72, medio[1]]), en([medio[0] + 72, medio[1]])])
  const c = await encuadre(p)
  exigir(cerca(c.k / b.k, 1.8, 0.12), `${donde}: el pellizco agrandó ${(c.k / b.k).toFixed(2)} en vez de 1,8`)
  exigir(cerca(fijo[0] * c.k + c.x, medio[0], 14) && cerca(fijo[1] * c.k + c.y, medio[1], 14), `${donde}: el pellizco no se quedó entre los dedos`)
  exigir(await p.evaluate(() => scrollY === 0 && scrollX === 0 && (visualViewport?.scale ?? 1) === 1), `${donde}: se movió o se agrandó la página`)
  // Un toque en la ficha y otro en la tierra, lejos de la ficha.
  await p.getByRole('button', { name: 'Ver todo el mapa' }).tap()
  await p.waitForTimeout(500)
  const todo = await encuadre(p)
  await p.getByRole('button', { name: 'Plegar el panel' }).tap()
  await p.waitForTimeout(500)
  exigir((await encuadre(p)).k >= todo.k * 0.99 && (await encuadre(p)).x < todo.x - 60 && !(await p.locator('.pie').isVisible()), `${donde}: plegar el panel no le dio lugar al mapa`)
  await p.getByRole('button', { name: 'Mostrar el panel' }).tap()
  await p.waitForTimeout(500)
  const origen = await p.locator('.ficha.origen [id^=ficha-]').first().getAttribute('id')
  await p.touchscreen.tap(...await ficha(p, origen!.replace('ficha-', '')))
  await p.waitForTimeout(150)
  exigir(await p.locator('.ficha.origen').count() === 0, `${donde}: tocar la ficha elegida no la soltó`)
  // Con el origen puesto otra vez, tocar Rusia lo elige o avisa por qué no se puede, nombrándola.
  await p.touchscreen.tap(...await ficha(p, origen!.replace('ficha-', '')))
  await p.waitForTimeout(150)
  const e = await encuadre(p), rusia = await p.evaluate(() => { const f = document.querySelector<HTMLElement>('#ficha-rusia')!.closest<HTMLElement>('.ficha')!; return [parseFloat(f.style.left), parseFloat(f.style.top)] as const })
  await p.touchscreen.tap(...en([(rusia[0] + 95) * e.k + e.x, (rusia[1] - 10) * e.k + e.y]))
  await p.waitForTimeout(150)
  exigir(await p.locator('.ficha.origen #ficha-rusia').count() === 1 || await p.locator('.aviso', { hasText: 'Rusia' }).count() === 1, `${donde}: el toque en la tierra no cayó en Rusia`)
  // Lo que se abre: secretos, cartas y opciones, con su desplazamiento propio.
  await p.touchscreen.tap(...await ficha(p, 'rusia'))
  const espiar = (await p.locator('.espiar').boundingBox())!
  await dedos(cdp, 'touchStart', [[espiar.x + 20, espiar.y + 20]])
  await p.waitForSelector('.a-la-vista')
  const panel = (await p.locator('.a-la-vista').boundingBox())!
  exigir(panel.x >= 0 && panel.y >= 0 && panel.x + panel.width <= p.viewportSize()!.width && panel.y + panel.height <= p.viewportSize()!.height, `${donde}: las cartas se salen`)
  if (FOTOS) await p.screenshot({ path: `${FOTOS}/secretos-${donde}.png` })
  await dedos(cdp, 'touchEnd', [])
  exigir(await p.locator('.a-la-vista').count() === 0, `${donde}: los secretos quedaron a la vista`)
  await p.getByRole('button', { name: 'Opciones' }).tap()
  await p.waitForTimeout(150)
  const v = (await p.locator('.ventana').boundingBox())!, vp = p.viewportSize()!
  exigir(v.x >= 0 && v.y >= 0 && v.x + v.width <= vp.width && v.y + v.height <= vp.height && (v.height > v.width) === parado, `${donde}: las opciones se salen o no giraron`)
  fallas.push(...(await p.evaluate(revisar)).map((f) => `${donde}, opciones: ${f}`))
  await gesto(cdp, [en([largo / 2, corto * 0.8])], [en([largo / 2, corto * 0.25])])
  await p.waitForTimeout(300)
  exigir(await p.locator('.ventana').evaluate((x) => x.scrollTop) > 40, `${donde}: las opciones no se desplazan con el dedo`)
  await p.locator('.ventana').evaluate((x) => { x.scrollTop = 0 })
  // Volumen: se toca al 80 % de la barra.
  const barra = (await p.getByRole('slider', { name: 'Música' }).boundingBox())!
  await p.touchscreen.tap(...(parado ? [barra.x + barra.width / 2, barra.y + barra.height * 0.8] as const : [barra.x + barra.width * 0.8, barra.y + barra.height / 2] as const))
  const vol = Number(await p.getByRole('slider', { name: 'Música' }).inputValue())
  exigir(vol >= 70 && vol <= 90, `${donde}: el volumen quedó en ${vol} al tocar el 80 %`)
  await p.getByRole('button', { name: 'Probar sonido' }).tap()
  await p.waitForSelector('text=¿Escuchaste tres notas?')
  if (FOTOS) await p.screenshot({ path: `${FOTOS}/opciones-${donde}.png` })
  await cerrar()
}

/** Entrar en vertical, empezar, girar solo, pantalla completa y salir sin perder la partida. */
async function entrada(): Promise<void> {
  const { p, cerrar } = await abrir(390, 844, '/')
  await p.getByRole('button', { name: /^En este dispositivo/ }).tap()
  exigir(await p.locator('.marco[data-girado=false]').count() === 1, 'la entrada no tiene que girarse')
  await p.getByRole('button', { name: 'Empezar', exact: true }).tap()
  await p.waitForSelector('.cartel')
  exigir(await p.evaluate(() => document.fullscreenElement !== null), 'Empezar no pidió pantalla completa')
  await p.getByRole('button', { name: /^Listo|^A elegir|^Soy/ }).first().tap()
  await p.evaluate(() => document.exitFullscreen())
  await p.waitForTimeout(300)
  exigir(await p.locator('.franja').count() === 1, 'salir de pantalla completa cortó la partida')
  await p.reload()
  await p.getByRole('button', { name: 'Continuar' }).tap()
  await p.waitForFunction(() => document.fullscreenElement !== null)
  await cerrar()
}
/** iPhone: sin pantalla completa, se ofrece el ícono una sola vez y el juego se gira igual. */
async function iphone(): Promise<void> {
  const { p, cerrar } = await abrir(390, 664, '/', async (c) => { await c.addInitScript(() => {
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => undefined })
    Object.defineProperty(Element.prototype, 'requestFullscreen', { value: undefined })
    Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' })
  }) })
  await p.waitForSelector('.icono-propio')
  fallas.push(...(await p.evaluate(revisar)).map((f) => `iPhone, entrada: ${f}`))
  if (FOTOS) await p.screenshot({ path: `${FOTOS}/iphone.png` })
  await p.reload()
  await p.waitForSelector('.hoja-inicio')
  exigir(await p.locator('.icono-propio').count() === 0, 'el ícono se ofreció dos veces')
  await p.getByRole('button', { name: /^En este dispositivo/ }).tap()
  await p.getByRole('button', { name: 'Empezar', exact: true }).tap()
  await p.waitForSelector('.marco[data-girado=true] .cartel')
  exigir(await p.getByRole('button', { name: 'Pantalla completa' }).count() === 0, 'ofrece una pantalla completa que no existe')
  await cerrar()
}
/** El sonido, entrando por la dirección de la red: sin contexto seguro, como el celular. */
async function sonido(): Promise<void> {
  const ip = Object.values(networkInterfaces()).flat().find((x) => x?.family === 'IPv4' && !x.internal)?.address
  const url = new URL(BASE)
  if (ip) url.hostname = ip
  const { p, cerrar } = await abrir(844, 390, url.href, async (c) => { await c.addInitScript(() => {
    const w = window as unknown as { ctxs: (AudioContext & { oido?: AnalyserNode })[]; pico: () => number }, De = window.AudioContext, conectar = AudioNode.prototype.connect
    w.ctxs = []
    window.AudioContext = class extends De { oido = this.createAnalyser(); constructor(...x: ConstructorParameters<typeof AudioContext>) { super(...x); this.oido.fftSize = 32768; w.ctxs.push(this) } }
    AudioNode.prototype.connect = function (this: AudioNode, d: AudioNode, ...r: number[]) { const o = (this.context as AudioContext & { oido?: AnalyserNode }).oido; if (o && d === this.context.destination) (conectar as (x: AudioNode) => void).call(this, o); return (conectar as (...x: unknown[]) => AudioNode).call(this, d, ...r) } as typeof conectar
    w.pico = () => { const o = w.ctxs.at(-1)?.oido; if (!o) return 0; const d = new Float32Array(32768); o.getFloatTimeDomainData(d); return Math.max(...d.map(Math.abs)) }
  }) })
  const pico = (): Promise<number> => p.evaluate(() => (window as unknown as { pico: () => number }).pico()), ultimo = (que: 'suspend' | 'state'): Promise<unknown> => p.evaluate(async (q: string): Promise<unknown> => { const c = (window as unknown as { ctxs: AudioContext[] }).ctxs.at(-1)!; return q === 'state' ? c.state : c.suspend() }, que)
  if (ip) exigir(!(await p.evaluate(() => isSecureContext)), 'la prueba no entró por la red')
  await p.getByRole('button', { name: /^En este dispositivo/ }).tap()
  await p.getByRole('button', { name: 'Empezar', exact: true }).tap()
  await p.waitForTimeout(3500)
  exigir((await pico()) > 0.05, `por la red no suena la música: pico ${await pico()}`)
  // Como una llamada: el sistema lo corta. Tiene que avisar, y volver con un toque.
  await ultimo('suspend')
  await p.waitForSelector('.sin-sonido')
  await p.touchscreen.tap(600, 380)
  await p.waitForSelector('.sin-sonido', { state: 'detached' })
  exigir((await ultimo('state')) === 'running', 'no volvió después de un corte')
  // De segundo plano vuelve solo.
  const plano = (oculto: boolean): Promise<void> => p.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')) }, oculto)
  await plano(true)
  await p.waitForTimeout(300)
  exigir((await ultimo('state')) === 'suspended', 'siguió sonando en segundo plano')
  await plano(false)
  await p.waitForTimeout(2500)
  exigir((await ultimo('state')) === 'running' && (await pico()) > 0.03, 'no volvió de segundo plano')
  // Con el reloj clavado hay que armar otro contexto.
  await p.evaluate(() => { const c = (window as unknown as { ctxs: AudioContext[] }).ctxs.at(-1)!, t = c.currentTime; Object.defineProperty(c, 'currentTime', { get: () => t }) })
  await p.waitForSelector('.sin-sonido')
  await p.locator('.sin-sonido').tap()
  await p.waitForSelector('.sin-sonido', { state: 'detached' })
  await p.waitForTimeout(3000)
  exigir(await p.evaluate(() => (window as unknown as { ctxs: AudioContext[] }).ctxs.length) === 2 && (await pico()) > 0.03, 'con el audio clavado no se rearmó')
  await cerrar()
}

const pruebas: [string, () => Promise<void>][] = [
  ...TAMANOS.flatMap(([l, c]) => [false, true].map((g): [string, () => Promise<void>] => [`${l}×${c}${g ? ' girado' : ''}`, () => gestos(c, l, g)])),
  ['entrada', entrada], ['iPhone', iphone], ['sonido', sonido],
]
const t0 = performance.now(), cola = [...pruebas]
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let x = cola.shift(); x; x = cola.shift()) try { await x[1]() } catch (err) { fallas.push(`${x[0]}: ${(err as Error).message.slice(0, 600)}`) }
}))
await navegador.close()
if (fallas.length) process.exitCode = 1
console.log(`${fallas.length ? '✗' : '✓'} celular: ${pruebas.map(([n]) => n).join(', ')}, en ${Math.round((performance.now() - t0) / 1000)} s${[...new Set(fallas)].map((f) => `\n    ${f}`).join('')}`)
