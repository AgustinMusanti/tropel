/**
 * Líneas de agua: acompañan la costa como en los mapas grabados, cada vez más separadas y lisas.
 * No afectan las reglas; por eso su salida vive en la app web. Se corre después de generar-mapa.ts.
 */
import { writeFileSync } from 'node:fs'
import { contours } from 'd3-contour'
import { MAPA } from '../src/mapa.ts'

type P = [number, number]
const PASO = 5, MARGEN = 60
const W = Math.ceil((MAPA.ancho + 2 * MARGEN) / PASO), H = Math.ceil((MAPA.alto + 2 * MARGEN) / PASO)
const costas: P[][] = (MAPA.costas.map((c) => c.path).join('') + MAPA.fondo).split('M').filter(Boolean)
  .map((s) => s.replace('Z', '').split('L').map((q) => q.split(' ').map(Number) as P))
const lejos = 60
const campo = new Array<number>(W * H).fill(lejos * lejos)
// Distancia al tramo de costa más cercano, pintando solo alrededor de cada tramo.
for (const pol of costas) pol.forEach(([ax, ay], n) => {
  const [bx, by] = pol[(n + 1) % pol.length]!
  const c = (v: number): number => Math.floor((v + MARGEN) / PASO)
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1
  for (let j = Math.max(0, c(Math.min(ay, by) - lejos)); j <= Math.min(H - 1, c(Math.max(ay, by) + lejos)); j++)
    for (let i = Math.max(0, c(Math.min(ax, bx) - lejos)); i <= Math.min(W - 1, c(Math.max(ax, bx) + lejos)); i++) {
      const x = (i + 0.5) * PASO - MARGEN, y = (j + 0.5) * PASO - MARGEN
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2))
      const q = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2
      if (q < campo[j * W + i]!) campo[j * W + i] = q
    }
})
const agua = campo.map((q) => -Math.sqrt(q))
const curva = (d: number): string => contours().size([W, H]).contour(agua, -d).coordinates.flat().filter((r) => r.length > 14)
  .map((r) => 'M' + r.slice(0, -1).filter((_, i) => i % 2 === 0).map(([a, b]) => `${Math.round(a! * PASO - MARGEN)} ${Math.round(b! * PASO - MARGEN)}`).join('L') + 'Z').join('')
const lineas = [8, 17, 29, 44].map(curva)
writeFileSync(new URL('../../../apps/web/src/mapa/relieve.datos.ts', import.meta.url),
  '// Generado por packages/engine/scripts/generar-relieve.ts. No editar a mano.\n' +
  `export const LINEAS_DE_AGUA: string[] = JSON.parse(${JSON.stringify(JSON.stringify(lineas))})\n`)
console.log(`Líneas de agua: ${(lineas.join('').length / 1024).toFixed(0)} kB`)
