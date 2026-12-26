/**
 * Juega partidas locales enteras tocando la interfaz, como lo haría una persona.
 *   npm run partida -w @vendaval/web        (con el servidor de desarrollo levantado)
 *   Una sola: `-- 1` (de 0 a 3).
 * Qué jugar lo decide un bot a partir de la partida guardada; después de cada jugada, lo guardado
 * tiene que ser exactamente lo que da el motor.
 */
import { chromium, type Page } from '@playwright/test'
import { aplicar, decidir, objetivo, vistaPara, type Accion, type Estado } from '@vendaval/engine'
import { deepStrictEqual } from 'node:assert'
import { revisar } from './revisar.ts'

const URL_BASE = process.env.URL_BASE ?? 'http://localhost:5173/'
const foto = (n: string): string => new URL(`../../docs/capturas/${n}.png`, import.meta.url).pathname.slice(1)
interface Caso { nombre: string; ancho: number; alto: number; lugares: ('humano' | 'tranquilo' | 'picante')[]; opciones: string[]; fotos?: string }
const CASOS: Caso[] = [
  { nombre: 'dos personas', ancho: 1440, alto: 900, lugares: ['humano', 'humano'], opciones: [], fotos: 'compu' },
  { nombre: 'dos personas, todo prendido', ancho: 390, alto: 844, lugares: ['humano', 'humano'], opciones: ['Viento', 'Cartas tácticas', 'Comandante', 'Defensa férrea', 'Partida corta'], fotos: 'celular' },
  { nombre: 'una persona y cinco bots', ancho: 844, alto: 390, lugares: ['humano', 'picante', 'tranquilo', 'picante', 'tranquilo', 'picante'], opciones: ['Partida corta'], fotos: 'celular-acostado' },
  { nombre: 'dos personas y un bot, todo prendido', ancho: 375, alto: 667, lugares: ['humano', 'humano', 'picante'], opciones: ['Viento', 'Cartas tácticas', 'Comandante', 'Partida corta'] },
]
const turnoDe = (e: Estado): number => (e.fase === 'ubicacion' ? e.orden.find((id) => !e.jugadores[id]!.listo)! : e.orden[e.puesto]!)
const navegador = await chromium.launch({ channel: 'chrome' })

async function jugarEntera(c: Caso): Promise<void> {
  const fallas: string[] = [], hechas: Record<string, number> = {}, vistos = new Set<string>()
  const contexto = await navegador.newContext({ viewport: { width: c.ancho, height: c.alto } })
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
  const boton = (n: string | RegExp) => p.getByRole('button', { name: n, exact: typeof n === 'string' })
  const pais = (id: string): Promise<void> => p.evaluate((x) => document.getElementById(`ficha-${x}`)!.closest('button')!.click(), id)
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
  const cantidad = async (n: number): Promise<void> => {
    const ver = async (): Promise<number> => Number(await p.locator('.cantidad output').textContent())
    for (let v = await ver(); v !== n; v = await ver()) await boton(v > n ? 'Una menos' : 'Una más').click()
  }
  const comandante = async (va: boolean): Promise<void> => { const q = p.getByLabel('Va el comandante'); if (await q.count()) await q.setChecked(va) }
  const elegir = async (desde: string, hacia: string): Promise<void> => {
    if (!(await p.locator(`.ficha.origen #ficha-${desde}`).count())) await pais(desde)
    await p.waitForSelector(`.ficha.origen #ficha-${desde}`)
    if (!(await p.locator(`.ficha.destino #ficha-${hacia}`).count())) await pais(hacia)
    await p.waitForSelector(`.ficha.destino #ficha-${hacia}`)
  }
  const carta = async (e: Estado, ids: number[]): Promise<void> => {
    await boton('Usar cartas').click()
    const mano = e.jugadores[turnoDe(e)]!.mano
    for (const id of ids) await p.locator('.cartas .mano').first().locator('button').nth(mano.findIndex((x) => x.id === id)).click()
  }

  /** Hace la jugada con la interfaz y devuelve las acciones que el motor tendría que haber recibido. */
  const tocar = async (e: Estado, a: Accion): Promise<Accion[]> => {
    const j = e.jugadores[a.jugador]!
    switch (a.tipo) {
      case 'elegir_pais': await pais(a.territorio); return [a]
      case 'ubicar':
        for (let i = 0; i < a.cantidad; i++) { await pais(a.territorio); await p.waitForSelector('[data-animando=false], .cartel') }
        return Array.from({ length: a.cantidad }, () => ({ ...a, cantidad: 1 }))
      case 'repartir_por_mi': await boton('Repartir por mí').click(); return [a]
      case 'confirmar_ubicacion': await boton('Confirmar').click(); return [a]
      case 'ubicar_comandante': await boton('Mover comandante').click(); await pais(a.territorio); return [a]
      case 'terminar_refuerzos': await boton('Pasar al ataque').click(); return [a]
      case 'atacar': {
        await elegir(a.desde, a.hacia)
        await boton(a.modo === 'asalto' ? 'Un asalto' : 'A fondo').click()
        return [a.modo === 'asalto' ? a : { ...a, hastaQuedar: 1, usarComandante: true }]
      }
      case 'relanzar': await boton(a.usar ? 'Tirar de nuevo' : 'Dejarlo así').click(); return [a]
      case 'ocupar': {
        await cantidad(a.tropas); await comandante(a.comandante === true); await boton('Mover').click(); return [a]
      }
      case 'reagrupar': await elegir(a.desde, a.hacia); await cantidad(a.tropas); await comandante(a.comandante === true); await boton('Mover').click(); return [a]
      case 'terminar_ataque': await boton('Terminar ataque').click(); return [a]
      case 'terminar_turno':
        if (e.fase === 'ataque') { await boton('Terminar ataque').click(); return [{ tipo: 'terminar_ataque', jugador: a.jugador }] }
        await boton('Terminar turno').click(); return [a]
      case 'canjear': await carta(e, a.cartas); if (!vistos.has('canje')) { vistos.add('canje'); await mirar('canje') } await p.locator('.cartas').getByRole('button', { name: /^Canjear por/ }).click(); return [a]
      case 'levantar_carta': if (!vistos.has('mazo')) { vistos.add('mazo'); await mirar('mazo') } await boton('Levantar una carta').click(); return [a]
      case 'usar_bono': await carta(e, [a.carta]); await p.locator('.cartas').getByRole('button', { name: /^\+3 en/ }).click(); return [a]
      case 'jugar_tactica': {
        await carta(e, [a.carta])
        const t = j.mano.find((x) => x.id === a.carta)!.tactica
        if (t === 'espia') { await p.locator('.a-quien').getByRole('button', { name: e.jugadores[a.rival!]!.nombre, exact: true }).click(); await p.waitForSelector('.espiada'); await p.keyboard.press('Escape') }
        else if (t === 'paso_secreto') {
          const { MAPA, nombre } = await import('@vendaval/engine')
          await p.locator('.a-quien').getByRole('button', { name: MAPA.rutas.find((r) => r.id === a.ruta)!.entre.map(nombre).join(' – '), exact: true }).click()
        } else if (a.territorio) { await boton(/^Elegir dónde va/).click(); await p.waitForSelector('.jugada >> text=Cancelar'); await pais(a.territorio) } else await boton(/^Jugar /).click()
        return [a]
      }
      default: throw new Error(`La prueba no sabe hacer ${a.tipo}`)
    }
  }

  const t0 = performance.now()
  let rondas = 0, ultima = ''
  try {
    await p.goto(URL_BASE)
    await p.waitForSelector('.hoja-inicio')
    await p.evaluate(() => { localStorage.setItem('vendaval.velocidad', 'instantanea') })
    await p.reload()
    for (let i = 2; i < c.lugares.length; i++) await boton('Sumar jugador').click()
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
        for (const j of e.jugadores) if (html.includes(objetivo(j.objetivo, e.jugadores.length).titulo)) fallas.push('se lee un objetivo durante el traspaso')
        if (await p.locator('.secretos').count()) fallas.push('se pueden ver cartas durante el traspaso')
        if (e.ronda === 2 && !paso && c.lugares.length === 2 && !(await p.locator('.mientras li').count())) fallas.push('el traspaso no cuenta qué pasó')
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
      const a = decidir(vistaPara(e, yo), yo, k % 2 ? 'picante' : 'tranquilo', Math.random)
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
