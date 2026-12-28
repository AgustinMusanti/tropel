/** Hacer una jugada tocando la pantalla, como una persona. La usan las partidas de prueba. */
import type { BrowserContextOptions, Page } from '@playwright/test'
import { nombreCorto, turnoDe, type Accion, type Estado, type Vista } from '@vendaval/engine'

/** Los tamaños de celular se abren como un celular: con dedo. Parados, el juego se gira solo. */
export const como = (width: number, height: number): BrowserContextOptions => ({ viewport: { width, height }, ...(Math.min(width, height) <= 520 && { hasTouch: true, isMobile: true }) })

export function manosDe(p: Page, alVer: (que: 'canje' | 'mazo') => Promise<void> = async () => undefined) {
  const boton = (n: string | RegExp) => p.getByRole('button', { name: n, exact: typeof n === 'string' })
  const pais = (id: string): Promise<void> => p.evaluate((x) => document.getElementById(`ficha-${x}`)!.closest('button')!.click(), id)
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
  const carta = async (e: Estado | Vista, ids: number[]): Promise<void> => {
    await boton('Usar cartas').click()
    const mano = e.jugadores[turnoDe(e)]!.mano!
    for (const id of ids) await p.locator('.cartas .mano').first().locator('button').nth(mano.findIndex((x) => x.id === id)).click()
  }

  /** Hace la jugada con la interfaz y devuelve las acciones que el motor tendría que haber recibido. */
  const tocar = async (e: Estado | Vista, a: Accion): Promise<Accion[]> => {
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
      case 'construir':
        await boton('Construir').click()
        await p.locator('.jugada').getByRole('button', { name: a.obra === 'catapulta' ? /^Catapulta/ : /^Castillo/ }).click()
        await pais(a.territorio)
        return [a]
      case 'disparar':
        await boton('Disparar catapulta').click()
        await p.waitForSelector('.jugada >> text=Cancelar')
        if (!(await p.locator(`.ficha.origen #ficha-${a.desde}`).count())) await pais(a.desde)
        await p.waitForSelector(`.ficha.origen #ficha-${a.desde}`)
        await pais(a.hacia)
        await p.waitForSelector(`.ficha.destino #ficha-${a.hacia}`)
        await boton(a.blanco === 'castillo' ? 'Destruir el castillo' : /^Quitar \d tropas?$/).click()
        return [a]
      case 'relanzar': await boton(a.usar ? 'Tirar de nuevo' : 'Dejarlo así').click(); return [a]
      case 'ocupar': {
        await cantidad(a.tropas); await comandante(a.comandante === true); await boton('Mover').click(); return [a]
      }
      case 'dar_carta': await carta(e, [a.carta]); await p.locator('.cartas').getByRole('button', { name: /^Dársela a/ }).click(); return [a]
      case 'proponer_pacto': await boton(`Pactos: ${nombreCorto(e.jugadores[a.rival]!.nombre)}`).click(); await boton('Proponer').click(); return [a]
      case 'romper_pacto': await boton(`Pactos: ${nombreCorto(j.nombre)}`).click(); await boton('Romper el pacto').click(); await boton('Romperlo').click(); return [a]
      case 'responder_pacto': await boton(`Pactos: ${nombreCorto(e.jugadores[a.rival]!.nombre)}`).click(); await p.locator('.trato').getByRole('button', { name: a.acepta ? 'Aceptar' : 'Rechazar' }).click(); return [a]
      case 'reagrupar': await elegir(a.desde, a.hacia); await cantidad(a.tropas); await comandante(a.comandante === true); await boton('Mover').click(); return [a]
      case 'terminar_ataque': await boton('Terminar ataque').click(); return [a]
      case 'terminar_turno':
        if (e.fase === 'ataque') { await boton('Terminar ataque').click(); return [{ tipo: 'terminar_ataque', jugador: a.jugador }] }
        await boton('Terminar turno').click(); return [a]
      case 'canjear': await carta(e, a.cartas); await alVer('canje'); await p.locator('.cartas').getByRole('button', { name: /^Canjear por/ }).click(); return [a]
      case 'levantar_carta': await alVer('mazo'); await boton('Levantar una carta').click(); return [a]
      case 'usar_bono': await carta(e, [a.carta]); await p.locator('.cartas').getByRole('button', { name: /^\+3 en/ }).click(); return [a]
      case 'jugar_tactica': {
        await carta(e, [a.carta])
        const t = j.mano!.find((x) => x.id === a.carta)!.tactica
        if (t === 'espia') { await p.locator('.a-quien').getByRole('button', { name: e.jugadores[a.rival!]!.nombre, exact: true }).click(); await p.waitForSelector('.espiada'); await p.keyboard.press('Escape') }
        else if (a.territorio) { await boton(/^Elegir dónde va/).click(); await p.waitForSelector('.jugada >> text=Cancelar'); await pais(a.territorio) } else await boton(/^Jugar /).click()
        return [a]
      }
      default: throw new Error(`La prueba no sabe hacer ${a.tipo}`)
    }
  }
  return { boton, pais, tocar }
}
