/**
 * Saca capturas de la pantalla de juego y avisa si algo quedó cortado, tapado o chico para el dedo.
 *   npm run capturas -w @vendaval/web        (con el servidor de desarrollo levantado)
 *   Una parte sola: `-- pantallas`, `-- combates` o `-- tacticas`.
 */
import { writeFile } from 'node:fs/promises'
import { chromium, type Page } from '@playwright/test'
import { como } from './manos.ts'
import { revisarRelieve } from './relieve.ts'
import { revisar } from './revisar.ts'
import { DADOS } from './src/animacion/ritmo.ts'

const URL_BASE = process.env.URL_BASE ?? 'http://localhost:5173/'
const SALIDA = new URL('../../docs/capturas/', import.meta.url)
const CASOS: [string, number, number, string][] = [
  ['compu', 1440, 900, ''],
  ['compu-6', 1440, 900, '?jugadores=6'],
  ['compu-6-completo', 1440, 900, '?completo&jugadores=6&terreno=mar_bravo'],
  ['compu-ancha', 1920, 945, ''],
  ['notebook', 1366, 650, '?completo&jugadores=4&obras'],
  ['compu-apaisada', 900, 1440, '?obras'],
  ['tablet', 768, 1024, '?completo&terreno=nieve'],
  ['tablet-acostada', 1024, 768, '?completo&jugadores=3&terreno=barro'],
  ['celular', 390, 844, ''],
  ['celular-acostado', 844, 390, ''],
  ['celular-acostado-obras', 844, 390, '?obras&terreno=nieve&jugadores=4'],
  ['celular-chico-acostado-refuerzos', 667, 375, '?refuerzos&completo&jugadores=5'],
  ['compu-obras', 1440, 900, '?obras&jugadores=4'],
  ['compu-equipos', 1440, 900, '?equipos&jugadores=4'],
  ['celular-acostado-equipos', 844, 390, '?equipos&jugadores=4'],
  ['celular-chico-acostado-equipos', 667, 375, '?equipos&jugadores=4&completo'],
  ['tablet-equipos', 768, 1024, '?equipos&jugadores=4'],
  ['compu-pactos', 1440, 900, '?pacto&jugadores=5'],
  ['celular-acostado-pactos', 844, 390, '?pacto&jugadores=5'],
  ['celular-chico-acostado-propuesta', 667, 375, '?propuesta&jugadores=4'],
  ['celular-propuesta', 390, 844, '?propuesta&jugadores=6'],
  ['compu-bots', 1440, 900, '?bots&jugadores=4'],
  ['compu-bots-6', 1440, 900, '?bots&jugadores=6&pacto'],
  ['notebook-bots-6', 1366, 650, '?bots&jugadores=6'],
  ['celular-acostado-bots', 844, 390, '?bots&jugadores=4'],
  ['celular-acostado-bots-6', 844, 390, '?bots&jugadores=6'],
  ['celular-bajo-acostado-bots-6', 740, 360, '?bots&jugadores=6'],
  ['celular-grande-acostado-bots-6', 932, 430, '?bots&jugadores=6'],
  ['celular-chico-acostado-bots', 667, 375, '?bots&jugadores=3&terreno=nieve'],
  ['tablet-bots', 768, 1024, '?bots&jugadores=2'],
  ['celular-completo', 390, 844, '?completo'],
  ['celular-acostado-completo', 844, 390, '?completo&terreno=arena'],
  ['celular-chico-acostado-completo', 667, 375, '?completo&jugadores=4'],
  ['celular-chico', 375, 667, '?jugadores=6'],
  ['celular-chico-acostado', 667, 375, '?jugadores=6'],
  ['celular-bajo-acostado', 740, 360, '?completo&jugadores=5&obras&terreno=mar_bravo'],
  ['celular-bajo', 360, 740, '?completo&jugadores=3'],
  ['celular-grande-acostado', 932, 430, '?completo&jugadores=6'],
  ['celular-grande', 430, 932, '?jugadores=4'],
]

/** OneDrive a veces tiene tomado el archivo un momento: se vuelve a intentar. */
async function sacar(pagina: Page, archivo: string): Promise<void> {
  const png = await pagina.screenshot()
  for (let i = 0; ; i++) try { return await writeFile(new URL(archivo, SALIDA), png) } catch (e) { if (i === 9) throw e; await new Promise((ok) => setTimeout(ok, 200)) }
}

const navegador = await chromium.launch({ channel: 'chrome' })
let mal = 0
const caso = async ([nombre, width, height, query]: (typeof CASOS)[number]): Promise<void> => {
  const pagina: Page = await navegador.newPage({ ...como(width, height), deviceScaleFactor: width < 1000 ? 2 : 1 })
  const errores: string[] = []
  pagina.on('console', (m) => { if (m.type() === 'error') errores.push(`consola: ${m.text()}`) })
  pagina.on('pageerror', (e) => errores.push(`error: ${e.message}`))
  await pagina.goto(`${URL_BASE}demo-mesa${query}`)
  await pagina.waitForSelector('.panel-accion')
  await pagina.evaluate(() => document.fonts.ready.then(() => undefined))
  await sacar(pagina, `${nombre}.png`)
  const fallas = [...await pagina.evaluate(revisar), ...await revisarRelieve(pagina, Math.min(width, height) <= 520)]
  // Secretos: se ven solo mientras se aprieta, y nada se sale de las cartas ni de la pantalla.
  const ojo = (await pagina.locator('.espiar').boundingBox())!
  await pagina.mouse.move(ojo.x + 30, ojo.y + 20)
  await pagina.mouse.down()
  // Con una sola persona alcanza con tocar, y se cierra tocando de nuevo.
  const sola = query.includes('bots')
  if (sola) await pagina.mouse.up()
  await pagina.waitForSelector('.objetivo')
  if (nombre === 'compu' || nombre === 'celular') await sacar(pagina, `${nombre}-secretos.png`)
  fallas.push(...(await pagina.evaluate(() => [...document.querySelectorAll<HTMLElement>('.naipe,.objetivo')].flatMap((e) => {
    const r = e.getBoundingClientRect()
    return [
      ...(e.scrollHeight > e.clientHeight + 1 ? [`se sale el texto de: ${e.textContent}`] : []),
      ...(r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight ? [`fuera de pantalla: ${e.textContent}`] : []),
    ]
  }))))
  if (sola) await pagina.locator('.espiar').first().evaluate((x) => (x as HTMLElement).click())
  else await pagina.mouse.up()
  if (await pagina.locator('.objetivo').count()) fallas.push('los secretos quedaron a la vista al soltar')
  fallas.push(...errores)
  mal += fallas.length
  console.log(`${fallas.length ? '✗' : '✓'} ${nombre} ${width}×${height}${fallas.map((f) => `\n    ${f}`).join('')}`)
  await pagina.close()
}

/** Los combates de `/demo-combate`: que terminen como dice el motor, que los dados queden quietos lo pedido y que un toque pase al choque. */
const combates = async (width: number, height: number, foto: string | null, quieto = false, mas = false): Promise<void> => {
  const fallas: string[] = []
  const pagina = await navegador.newPage({ ...como(width, height), deviceScaleFactor: width < 1000 ? 2 : 1, reducedMotion: quieto ? 'reduce' : 'no-preference' })
  pagina.on('console', (m) => { if (m.type() === 'error') fallas.push(`consola: ${m.text()}`) })
  pagina.on('pageerror', (e) => fallas.push(`error: ${e.message}`))
  await pagina.goto(`${URL_BASE}demo-combate${mas ? '?mas' : ''}`)
  await pagina.waitForSelector('.barra-demo')
  await pagina.evaluate(() => document.fonts.ready.then(() => undefined))
  // Al abrir varias páginas juntas, dibujar los mapas ensucia el primer tiempo.
  await pagina.waitForTimeout(1500)
  // Anota cada pausa de los dados: cuánto duró, si nadie pelea mientras tanto y si se ven enteros.
  await pagina.evaluate(() => {
    const w = window as unknown as { pausas: { ms: number; pelea: boolean; tapado: boolean }[] }
    w.pausas = []
    let desde = 0, pelea = false, tapado = false
    new MutationObserver(() => {
      const d = document.querySelector('.dados[data-quieto]')
      if (d && !desde) {
        desde = performance.now()
        pelea = document.querySelector('.soldado[data-pose="ataque"], .soldado[data-pose="caida"]') !== null
        // Se mide cuando ya se dibujó: recién creado, todavía no está en su lugar.
        setTimeout(() => {
          const t = d.querySelector('.tapete')!.getBoundingClientRect(), barra = document.querySelector('.barra-demo')!.getBoundingClientRect(), franja = document.querySelector('.franja')!.getBoundingClientRect()
          const girado = document.querySelector('.marco[data-girado=true]') !== null
          tapado = girado ? t.top < 0 || t.bottom > innerHeight || t.right > franja.left + 1 || t.left < barra.right - 1 : t.left < 0 || t.right > innerWidth || t.top < franja.bottom - 1 || t.bottom > barra.top + 1
        }, 120)
      } else if (!d && desde) { w.pausas.push({ ms: performance.now() - desde, pelea, tapado }); desde = 0 }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-quieto'] })
  })
  const texto = pagina.locator('.barra-demo p span')
  const tiempos: string[] = []
  // En el celular la barra muestra solo la primera fila de botones: los demás se tocan igual.
  const tocar = (nombre: string): Promise<void> => pagina.locator('.barra-demo .boton', { hasText: new RegExp(`^${nombre}$`) }).evaluate((x) => (x as HTMLElement).click())
  const correr = async (nombre: string, alEmpezar?: () => Promise<void>): Promise<number> => {
    await pagina.evaluate(() => { (window as unknown as { pausas: unknown[] }).pausas = [] })
    await tocar(nombre)
    await pagina.waitForFunction(() => /toque/.test(document.querySelector('.barra-demo p span')!.textContent!))
    await alEmpezar?.()
    await pagina.waitForFunction(() => /Duró/.test(document.querySelector('.barra-demo p span')!.textContent!), undefined, { timeout: 40_000 })
    if (await pagina.locator('.escena > *').count()) fallas.push(`${nombre}: quedaron figuras en el mapa`)
    return Number((await texto.textContent())!.match(/[\d,]+/)![0].replace(',', '.'))
  }
  const pausas = (): Promise<{ ms: number; pelea: boolean; tapado: boolean }[]> => pagina.evaluate(() => (window as unknown as { pausas: { ms: number; pelea: boolean; tapado: boolean }[] }).pausas)
  if (await pagina.locator('.barra-demo .boton').first().isVisible()) fallas.push(...(await pagina.evaluate(revisar)))
  const casos = await pagina.locator(quieto && !mas ? '.barra-demo .botones:not(.otros) .boton' : '.barra-demo .boton').allTextContents().then((xs) => (mas && quieto ? xs.filter((x) => !x.startsWith('Victoria')) : xs))
  for (const c of casos) {
    const t = await correr(c, foto && c === 'Gana el ataque' ? async () => { await pagina.waitForSelector('.dados[data-quieto]', { state: 'attached' }); await pagina.waitForTimeout(250); await sacar(pagina, `${foto}.png`) } : undefined)
    tiempos.push(`${c} ${t}`)
    const ps = await pausas()
    ps.forEach((p, i) => {
      const pide = i === ps.length - 1 ? DADOS.quietos : DADOS.quietosMedio
      if (Math.abs(p.ms - pide) > 150) fallas.push(`${c}: la pausa ${i + 1} duró ${Math.round(p.ms)} ms y tenía que durar ${pide}`)
      if (p.pelea) fallas.push(`${c}: pelean durante la pausa ${i + 1}`)
      if (p.tapado) fallas.push(`${c}: los dados quedaron tapados en la pausa ${i + 1}`)
    })
    // Lo demás no se alarga: se descuentan los dados.
    const resto = t - ps.reduce((s, p, i) => s + p.ms + (quieto ? 0 : i === ps.length - 1 ? DADOS.ruedan : DADOS.ruedanMedio + DADOS.choqueMedio), 0) / 1000
    const tope = mas && !quieto ? (/^Llega: /.test(c) ? 1.95 : c.startsWith('Victoria') ? 3.3 : c === 'Cae un comandante' || /^(Ataque|Toma)/.test(c) ? 4.5 : /^(Levantar|Disparo)/.test(c) ? 1.2 : 1.15) : quieto ? 1.2 : 4.4
    if (resto > tope) fallas.push(`${c}: sin contar los dados tardó ${resto.toFixed(1)} s`)
  }
  if (!mas) {
    // Un toque corta la pausa y sigue el choque; no termina el combate.
    await correr('Gana el ataque', async () => {
      await pagina.waitForSelector('.dados[data-quieto]', { state: 'attached' })
      await pagina.mouse.click(width - 90, height * 0.32)
      await pagina.waitForTimeout(120)
      if (await pagina.locator('.dados[data-quieto]').count()) fallas.push('el toque no cortó la pausa')
      if (!quieto && !(await pagina.locator('.soldado').count())) fallas.push('el toque salteó el combate entero')
    })
  }
  // "Saltear" sí termina todo: en la demo es tocar un botón durante la animación.
  const otra = mas ? (quieto ? 'Llega: arena' : 'Victoria') : 'A fondo'
  const salteado = await correr(otra, async () => { await pagina.waitForTimeout(500); await tocar(otra) })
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
// Los tres tamaños a la vez: casi todo es espera, y las pausas se miden igual.
if (!parte || parte === 'combates') await Promise.all([combates(1440, 900, 'compu-combate'), combates(390, 844, 'celular-combate'), combates(844, 390, 'celular-acostado-combate', true)])
if (!parte || parte === 'tacticas') await Promise.all([combates(1440, 900, null, false, true), combates(390, 844, null, false, true), combates(390, 844, null, true, true)])
await navegador.close()
process.exitCode = mal ? 1 : 0
