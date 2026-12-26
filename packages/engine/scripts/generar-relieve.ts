/**
 * Relieve decorativo: curvas de nivel en tierra e isobatas en el mar, a partir de la distancia a la costa.
 * No afecta las reglas; por eso su salida vive en la app web. Se corre después de generar-mapa.ts.
 */
import { writeFileSync } from 'node:fs'
import { contours } from 'd3-contour'
import { MAPA, territorio } from '../src/mapa.ts'

type P = [number, number]
const PASO = 6, MARGEN = 150
const W = Math.ceil((MAPA.ancho + 2 * MARGEN) / PASO), H = Math.ceil((MAPA.alto + 2 * MARGEN) / PASO)
/** Qué tan montañosa es cada región. */
const ALTURA: Record<string, number> = { cardal: 0.7, bruma: 0.75, ferral: 1.15, marejada: 0.7, vidrial: 0.9, corona: 1.35 }

const h = (x: number, y: number): number => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ 91
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
const ruido = (x: number, y: number): number => {
  const s = (t: number): number => t * t * (3 - 2 * t)
  const i = Math.floor(x), j = Math.floor(y), u = s(x - i), v = s(y - j)
  return ((h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v) * 2 - 1
}
const costas: P[][] = MAPA.costas.flatMap((c) => c.path.split('M').filter(Boolean)
  .map((s) => s.replace('Z', '').split('L').map((q) => q.split(' ').map(Number) as P)))
const planas = costas.map((pol) => Float64Array.from(pol.flat()))
const dentro = (x: number, y: number): boolean => planas.some((p) => {
  let d = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const yi = p[i + 1]!, yj = p[j + 1]!
    if (yi > y !== yj > y && x < ((p[j]! - p[i]!) * (y - yi)) / (yj - yi) + p[i]!) d = !d
  }
  return d
})
// Uno de cada cuatro puntos alcanza: están a 2 o 3 unidades entre sí.
const orilla = Float64Array.from(costas.flat().filter((_, i) => i % 4 === 0).flat())
const campo = new Array<number>(W * H)
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    const x = (i + 0.5) * PASO - MARGEN, y = (j + 0.5) * PASO - MARGEN
    let d2 = Infinity
    for (let k = 0; k < orilla.length; k += 2) {
      const a = orilla[k]! - x, b = orilla[k + 1]! - y, q = a * a + b * b
      if (q < d2) d2 = q
    }
    const d = Math.sqrt(d2)
    if (dentro(x, y)) {
      let region = '', cerca = Infinity
      for (const t of MAPA.territorios) { const q = Math.hypot(t.ficha[0] - x, t.ficha[1] - y); if (q < cerca) { cerca = q; region = territorio(t.id).region } }
      campo[j * W + i] = d * ALTURA[region]! * (1 + 0.55 * ruido(x / 95, y / 95) + 0.3 * ruido(x / 42, y / 42))
    } else campo[j * W + i] = -d * (1 + 0.45 * ruido(x / 130 + 40, y / 130) + 0.2 * ruido(x / 50, y / 50 + 40))
  }
const curva = (nivel: number): string => {
  const c = contours().size([W, H]).contour(campo, nivel)
  return c.coordinates.flat().filter((r) => r.length > 9)
    .map((r) => 'M' + r.slice(0, -1).map(([a, b]) => `${Math.round(a! * PASO - MARGEN)} ${Math.round(b! * PASO - MARGEN)}`).join('L') + 'Z').join('')
}
const relieve = { cotas: [22, 44, 66, 90, 116].map(curva), isobatas: [-13, -32, -58].map(curva) }
writeFileSync(new URL('../../../apps/web/src/mapa/relieve.datos.ts', import.meta.url),
  '// Generado por packages/engine/scripts/generar-relieve.ts. No editar a mano.\n' +
  `export const RELIEVE: { cotas: string[]; isobatas: string[] } = JSON.parse(${JSON.stringify(JSON.stringify(relieve))})\n`)
