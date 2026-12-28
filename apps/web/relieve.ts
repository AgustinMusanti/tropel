/** Mide que el relieve a pluma no quede debajo de una ficha o un nombre, ni pise una frontera. Lo usa `capturas.ts`. */
import { MAPA } from '@vendaval/engine'
import type { Page } from '@playwright/test'
import { RELIEVE } from './src/mapa/signos.ts'

export async function revisarRelieve(p: Page, celular: boolean): Promise<string[]> {
  // Girada, la página no se puede medir así: el mismo caso se mide acostado.
  if (await p.locator('.marco[data-girado=true]').count()) return []
  const signos = RELIEVE.filter((_, i) => !celular || i % 2 === 0).map(([signo, x, y, e = 1]) => ({ signo, x, y, e }))
  return p.evaluate(({ signos, paises }) => {
    const capa = document.querySelector('.capa')!.getBoundingClientRect(), k = capa.width / 2000, ctx = document.createElement('canvas').getContext('2d')!
    const cajas = [...document.querySelectorAll('.ficha .chapa, .ficha .nombre, .rotulos span')].map((x) => ({ t: x.textContent, r: x.getBoundingClientRect() })).filter((x) => x.r.width)
    const trazos = paises.map((d) => new Path2D(d)), fallas: string[] = []
    for (const { signo, x, y, e } of signos) {
      const X = capa.left + x * k, Y = capa.top + y * k, a = 10 * e * k, b = 7 * e * k
      for (const { t, r } of cajas) if (X + a > r.left && X - a < r.right && Y + b > r.top && Y - b < r.bottom) fallas.push(`relieve: ${signo} ${x},${y} debajo de "${t}"`)
      const suyo = trazos.find((d) => ctx.isPointInPath(d, x, y))
      if (!suyo || [[-9, 6], [9, 6], [0, -7]].some(([u, v]) => !ctx.isPointInPath(suyo, x + u! * e, y + v! * e))) fallas.push(`relieve: ${signo} ${x},${y} pisa una frontera`)
    }
    return fallas
  }, { signos, paises: MAPA.territorios.map((t) => t.path) })
}
