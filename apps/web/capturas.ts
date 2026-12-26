/**
 * Saca capturas de la pantalla de juego y avisa si algo quedó cortado, tapado o chico para el dedo.
 *   npm run capturas -w @vendaval/web        (con el servidor de desarrollo levantado)
 *   Una parte sola: `-- pantallas`, `-- combates` o `-- tacticas`.
 */
import { chromium, type Page } from '@playwright/test'
import { revisar } from './revisar.ts'

const URL_BASE = process.env.URL_BASE ?? 'http://localhost:5173/'
const SALIDA = new URL('../../docs/capturas/', import.meta.url)
const CASOS: [string, number, number, string][] = [
  ['compu', 1440, 900, ''],
  ['compu-6', 1440, 900, '?jugadores=6'],
  ['compu-apaisada', 900, 1440, ''],
  ['tablet', 768, 1024, '?completo&viento=pampero'],
  ['tablet-acostada', 1024, 768, '?completo&jugadores=3'],
  ['celular', 390, 844, ''],
  ['celular-acostado', 844, 390, ''],
  ['celular-completo', 390, 844, '?completo'],
  ['celular-acostado-completo', 844, 390, '?completo'],
  ['celular-chico-acostado-completo', 667, 375, '?completo&jugadores=4'],
  ['celular-chico', 375, 667, '?jugadores=6'],
  ['celular-chico-acostado', 667, 375, '?jugadores=6'],
]

const navegador = await chromium.launch({ channel: 'chrome' })
let mal = 0
const caso = async ([nombre, width, height, query]: (typeof CASOS)[number]): Promise<void> => {
  const pagina: Page = await navegador.newPage({ viewport: { width, height }, deviceScaleFactor: width < 1000 ? 2 : 1 })
  const errores: string[] = []
  pagina.on('console', (m) => { if (m.type() === 'error') errores.push(`consola: ${m.text()}`) })
  pagina.on('pageerror', (e) => errores.push(`error: ${e.message}`))
  await pagina.goto(`${URL_BASE}demo-mesa${query}`)
  await pagina.waitForSelector('.panel-accion')
  await pagina.evaluate(() => document.fonts.ready.then(() => undefined))
  await pagina.screenshot({ path: new URL(`${nombre}.png`, SALIDA).pathname.slice(1) })
  const fallas = await pagina.evaluate(revisar)
  // Secretos: se ven solo mientras se aprieta, y nada se sale de las cartas ni de la pantalla.
  const ojo = (await pagina.locator('.espiar').boundingBox())!
  await pagina.mouse.move(ojo.x + 30, ojo.y + 20)
  await pagina.mouse.down()
  await pagina.waitForSelector('.objetivo')
  if (nombre === 'compu' || nombre === 'celular') await pagina.screenshot({ path: new URL(`${nombre}-secretos.png`, SALIDA).pathname.slice(1) })
  fallas.push(...(await pagina.evaluate(() => [...document.querySelectorAll<HTMLElement>('.naipe,.objetivo')].flatMap((e) => {
    const r = e.getBoundingClientRect()
    return [
      ...(e.scrollHeight > e.clientHeight + 1 ? [`se sale el texto de: ${e.textContent}`] : []),
      ...(r.top < 0 || r.left < 0 || r.right > innerWidth ? [`fuera de pantalla: ${e.textContent}`] : []),
    ]
  }))))
  await pagina.mouse.up()
  if (await pagina.locator('.objetivo').count()) fallas.push('los secretos quedaron a la vista al soltar')
  fallas.push(...errores)
  mal += fallas.length
  console.log(`${fallas.length ? '✗' : '✓'} ${nombre} ${width}×${height}${fallas.map((f) => `\n    ${f}`).join('')}`)
  await pagina.close()
}

/** Los combates de `/demo-combate`: que terminen como dice el motor, en el tiempo pedido, y que se puedan saltear. */
const combates = async (width: number, height: number, foto: string | null, quieto = false, mas = false): Promise<void> => {
  const fallas: string[] = []
  const pagina = await navegador.newPage({ viewport: { width, height }, deviceScaleFactor: width < 1000 ? 2 : 1, reducedMotion: quieto ? 'reduce' : 'no-preference' })
  pagina.on('console', (m) => { if (m.type() === 'error') fallas.push(`consola: ${m.text()}`) })
  pagina.on('pageerror', (e) => fallas.push(`error: ${e.message}`))
  await pagina.goto(`${URL_BASE}demo-combate${mas ? '?mas' : ''}`)
  await pagina.waitForSelector('.barra-demo')
  await pagina.evaluate(() => document.fonts.ready.then(() => undefined))
  const texto = pagina.locator('.barra-demo p span')
  const tiempos: string[] = []
  const correr = async (nombre: string, alEmpezar?: () => Promise<void>): Promise<number> => {
    await pagina.getByRole('button', { name: nombre, exact: true }).click()
    await pagina.waitForFunction(() => /saltear/.test(document.querySelector('.barra-demo p span')!.textContent!))
    await alEmpezar?.()
    await pagina.waitForFunction(() => /Duró/.test(document.querySelector('.barra-demo p span')!.textContent!), undefined, { timeout: 15_000 })
    if (await pagina.locator('.escena > *').count()) fallas.push(`${nombre}: quedaron figuras en el mapa`)
    return Number((await texto.textContent())!.match(/[\d,]+/)![0].replace(',', '.'))
  }
  if (await pagina.locator('.barra-demo .boton').first().isVisible()) fallas.push(...(await pagina.evaluate(revisar)))
  const casos = await pagina.locator('.barra-demo .boton:visible').allTextContents().then((xs) => (mas && quieto ? xs.filter((x) => x !== 'Victoria') : xs))
  for (const c of casos) {
    const t = await correr(c, foto && c === 'Gana el ataque' ? async () => { await pagina.waitForTimeout(1650); await pagina.screenshot({ path: new URL(`${foto}.png`, SALIDA).pathname.slice(1) }) } : undefined)
    tiempos.push(`${c} ${t}`)
    if (c === 'A fondo' && t > 3) fallas.push(`a fondo tardó ${t} s`)
    const tope = mas && !quieto ? (/Pampero|Sudestada|popa|Vendaval|Calma/.test(c) ? 1.95 : c === 'Victoria' ? 3.3 : c === 'Cae un comandante' ? 5.5 : 1.15) : quieto ? 2.2 : 5
    if (t > tope) fallas.push(`${c} tardó ${t} s`)
  }
  const salteado = await correr(mas ? (quieto ? 'Vendaval' : 'Victoria') : 'A fondo', async () => { await pagina.waitForTimeout(500); await pagina.mouse.click(width / 2, height * 0.35) })
  if (salteado > 1) fallas.push(`al saltear tardó ${salteado} s`)
  mal += fallas.length
  console.log(`${fallas.length ? '✗' : '✓'} ${mas ? 'tácticas' : 'combates'} ${width}×${height}${quieto ? ' sin movimiento' : ''}: ${tiempos.join(' · ')} · salteado ${salteado}${fallas.map((f) => `\n    ${f}`).join('')}`)
  await pagina.close()
}
const parte = process.argv[2]
if (!parte || parte === 'pantallas') {
  // De a cuatro: con doce mapas juntos la compu no da abasto y las capturas se vencen.
  const cola = [...CASOS]
  await Promise.all(Array.from({ length: 4 }, async () => { for (let c = cola.shift(); c; c = cola.shift()) await caso(c) }))
}
// De a uno: en paralelo se frenarían entre sí y los tiempos no dirían nada.
if (!parte || parte === 'combates') {
  await combates(1440, 900, 'compu-combate')
  await combates(390, 844, 'celular-combate')
  await combates(844, 390, 'celular-acostado-combate', true)
}
if (!parte || parte === 'tacticas') {
  await combates(1440, 900, null, false, true)
  await combates(390, 844, null, false, true)
  await combates(390, 844, null, true, true)
}
await navegador.close()
process.exitCode = mal ? 1 : 0
