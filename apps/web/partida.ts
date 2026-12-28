/**
 * Juega partidas locales enteras tocando la interfaz, como lo haría una persona.
 *   npm run partida -w @vendaval/web        (con el servidor de desarrollo levantado)
 *   Una sola: `-- 1` (de 0 a 5).
 * Qué jugar lo decide un bot a partir de la partida guardada; después de cada jugada, lo guardado
 * tiene que ser exactamente lo que da el motor.
 */
import { chromium, type Page } from '@playwright/test'
import { aplicar, decidir, objetivo, vistaPara, type Estado, type Evento } from '@vendaval/engine'
import { deepStrictEqual } from 'node:assert'
import { como, manosDe } from './manos.ts'
import { revisar } from './revisar.ts'
import { relatar } from './src/relato.ts'

const URL_BASE = process.env.URL_BASE ?? 'http://localhost:5173/'
const foto = (n: string): string => new URL(`../../docs/capturas/${n}.png`, import.meta.url).pathname.slice(1)
interface Caso { nombre: string; ancho: number; alto: number; lugares: ('humano' | 'tranquilo' | 'picante')[]; opciones: string[]; equipos?: boolean; fotos?: string }
const CASOS: Caso[] = [
  { nombre: 'dos personas', ancho: 1440, alto: 900, lugares: ['humano', 'humano'], opciones: [], fotos: 'compu' },
  { nombre: 'dos personas, todo prendido', ancho: 390, alto: 844, lugares: ['humano', 'humano'], opciones: ['Cartas tácticas', 'Comandante', 'Defensa férrea', 'Partida corta'], fotos: 'celular' },
  { nombre: 'una persona y cinco bots', ancho: 844, alto: 390, lugares: ['humano', 'picante', 'tranquilo', 'picante', 'tranquilo', 'picante'], opciones: ['Partida corta'], fotos: 'celular-acostado' },
  { nombre: 'dos personas y un bot, todo prendido', ancho: 375, alto: 667, lugares: ['humano', 'humano', 'picante'], opciones: ['Cartas tácticas', 'Comandante', 'Partida corta'] },
  { nombre: '2 contra 2: dos personas juntas contra dos bots', ancho: 844, alto: 390, lugares: ['humano', 'humano', 'picante', 'tranquilo'], opciones: [], equipos: true, fotos: 'celular-acostado-equipos' },
  { nombre: 'cuatro personas, con pactos', ancho: 1366, alto: 650, lugares: ['humano', 'humano', 'humano', 'humano'], opciones: ['Partida corta'] },
]
const turnoDe = (e: Estado): number => (e.fase === 'ubicacion' ? e.orden.find((id) => !e.jugadores[id]!.listo)! : e.orden[e.puesto]!)
const navegador = await chromium.launch({ channel: 'chrome' })

async function jugarEntera(c: Caso): Promise<void> {
  const fallas: string[] = [], hechas: Record<string, number> = {}, vistos = new Set<string>()
  const contexto = await navegador.newContext(como(c.ancho, c.alto))
  const p: Page = await contexto.newPage()
  p.setDefaultTimeout(8000)
  p.on('console', (m) => { if (m.type() === 'error') fallas.push(`consola: ${m.text()}`) })
  p.on('pageerror', (e) => fallas.push(`error: ${e.message}`))
  const mirar = async (donde: string): Promise<void> => {
    await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations === 1).map((a) => a.finished.catch(() => undefined))).then(() => undefined))
    fallas.push(...(await p.evaluate(revisar)).map((f) => `${donde}: ${f}`))
    if (c.fotos) await p.screenshot({ path: foto(`${c.fotos}-${donde}`) })
  }
  const guardada = async (): Promise<Estado | null> => JSON.parse((await p.evaluate(() => localStorage.getItem('vendaval.partida'))) ?? 'null')?.estado ?? null
  const { boton, pais } = manosDe(p)
  /** Espera a que sea el momento de una persona: terminó la animación y no hay bots jugando. */
  const listo = async (): Promise<'juega' | 'objetivo' | 'pasar' | 'fin'> => {
    const h = await p.waitForFunction(() => {
      if (document.querySelector('.final')) return 'fin'
      if (document.querySelector('[data-objetivo]')) return 'objetivo'
      if (document.querySelector('.cartel')) return 'pasar'
      const a = document.querySelector<HTMLElement>('.panel-accion')
      return a?.dataset.animando === 'false' && a.getAttribute('aria-label') === 'Tu jugada' ? 'juega' : null
    }, undefined, { timeout: 60_000 })
    return (await h.jsonValue())!
  }
  const { tocar } = manosDe(p, async (que) => { if (!vistos.has(que)) { vistos.add(que); await mirar(que) } })

  const t0 = performance.now()
  let rondas = 0, ultima = ''
  try {
    await p.goto(URL_BASE)
    await p.waitForSelector('.hoja-inicio')
    await p.evaluate(() => { localStorage.setItem('vendaval.velocidad', 'instantanea') })
    await p.reload()
    await boton(/^En este dispositivo/).click()
    if (c.equipos) await p.getByRole('radio', { name: '2 contra 2' }).check({ force: true })
    else for (let i = 2; i < c.lugares.length; i++) await boton('Sumar jugador').click()
    for (const [i, l] of c.lugares.entries()) await p.locator('.lugares select').nth(i).selectOption(l)
    await p.getByText('Opciones de partida').click()
    await mirar('inicio')
    for (const o of c.opciones) await p.getByRole('switch', { name: o }).check()
    await boton('Empezar').click()

    let vio = false, cambio = false, deshizo = false, recargo = false, paso = false
    for (let k = 0; k < 3000; k++) {
      const que = await listo()
      if (que === 'fin') break
      const e = (await guardada())!, yo = turnoDe(e)
      rondas = e.ronda
      if (que === 'objetivo') {
        if (!vio) await mirar('objetivo')
        vio = true
        await boton(/^(Listo, taparlo|A elegir países)$/).click()
        continue
      }
      if (que === 'pasar') {
        // Mientras se pasa el dispositivo no puede haber ningún secreto en la página.
        const html = await p.evaluate(() => document.querySelector('#app')!.innerHTML)
        for (const j of e.jugadores) if (!c.equipos && html.includes(objetivo(j.objetivo, e.jugadores.length).titulo)) fallas.push('se lee un objetivo durante el traspaso')
        if (await p.locator('.secretos').count()) fallas.push('se pueden ver cartas durante el traspaso')
        const g = JSON.parse((await p.evaluate(() => localStorage.getItem('vendaval.partida')))!) as { eventos: Evento[]; marcas: number[] }
        const espero = e.fase === 'eleccion' || e.fase === 'ubicacion' ? [] : relatar(g.eventos.slice(g.marcas[yo] ?? 0), vistaPara(e, null)).slice(-4), cuenta = await p.locator('.mientras li').allTextContents()
        if (cuenta.join('|') !== espero.join('|')) fallas.push(`el traspaso cuenta "${cuenta.join(' ')}" y pasó "${espero.join(' ')}"`)
        if (e.ronda === 2 && !paso) { paso = true; await mirar('traspaso') }
        await boton(/^Soy /).click()
        continue
      }
      // A mitad de partida se cierra y se vuelve a abrir: tiene que seguir igual.
      if (!recargo && e.ronda === 2 && e.fase === 'ataque') {
        recargo = true
        await p.reload()
        await boton('Continuar').click()
        await listo()
        deepStrictEqual(await guardada(), e, 'al continuar cambió la partida')
        continue
      }
      if (!deshizo && e.fase === 'refuerzos') {
        deshizo = true
        await pais(Object.keys(e.territorios).find((id) => e.territorios[id]!.dueno === yo)!)
        await boton('Deshacer').click()
        await listo()
        deepStrictEqual(await guardada(), e, 'deshacer no volvió atrás')
      }
      if (e.fase === 'eleccion' && !cambio && c.lugares.every((l) => l === 'humano')) {
        // Se arrepiente: vuelve a quedar libre y le toca a la misma persona.
        cambio = true
        await pais('brasil')
        await listo()
        await mirar('reparto')
        await boton('Deshacer Brasil').click()
        await listo()
        deepStrictEqual(await guardada(), e, 'deshacer la elección no volvió atrás')
      }
      const a = decidir(vistaPara(e, yo, c.lugares.filter((l) => l === 'humano').length < 2), yo, k % 2 ? 'picante' : 'tranquilo', Math.random)
      ultima = JSON.stringify(a)
      hechas[a.tipo] = (hechas[a.tipo] ?? 0) + 1
      let espero = e
      for (const x of await tocar(e, a)) espero = aplicar(espero, x).estado
      const fin = await listo(), queda = await guardada()
      if (fin === 'fin') { if (queda) fallas.push('al terminar quedó guardada'); if (espero.fase !== 'fin' && c.lugares.every((l) => l === 'humano')) fallas.push('terminó antes de tiempo') }
      // Con bots en el medio la partida ya avanzó sola: se compara solo si sigue la misma persona.
      else if (c.lugares.every((l) => l === 'humano') || turnoDe(espero) === yo) deepStrictEqual(queda, espero, `la interfaz y el motor no coinciden después de ${ultima}`)
    }
    if ((await listo()) !== 'fin') fallas.push('la partida no terminó')
    if (!recargo) fallas.push('no llegó a probar la recarga')
    await p.waitForSelector('text=Países al final')
    await mirar('final')
    ultima = 'revancha'
    await boton('Revancha').click()
    await listo()
    const otra = (await guardada())!
    if (c.equipos && otra.jugadores.map((j) => j.equipo).join() !== '0,0,1,1') fallas.push('la revancha cambió los equipos')
    if (otra.ronda !== 1 || otra.jugadores.length !== c.lugares.length) fallas.push('la revancha no arrancó de cero')
  } catch (err) {
    fallas.push(`${(err as Error).message.slice(0, 900)}\n    última jugada: ${ultima}`)
    await p.screenshot({ path: `${process.env.TEMP}/vendaval-falla-${c.ancho}.png` })
  }
  if (fallas.length) process.exitCode = 1
  console.log(`${fallas.length ? '✗' : '✓'} ${c.nombre} ${c.ancho}×${c.alto}: ${rondas} rondas en ${Math.round((performance.now() - t0) / 1000)} s · ${Object.entries(hechas).map(([t, n]) => `${t} ${n}`).join(', ')}${[...new Set(fallas)].map((f) => `\n    ${f}`).join('')}`)
  await contexto.close()
}
await Promise.all(CASOS.filter((_, i) => !process.argv[2] || Number(process.argv[2]) === i).map(jugarEntera))
await navegador.close()
