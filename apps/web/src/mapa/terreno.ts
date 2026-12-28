/** Cómo se ve cada condición del terreno: suave, solo donde afecta, y siempre por debajo de las fichas y los nombres. */
import { CONFIG, MAPA, type Terreno } from '@vendaval/engine'
import { esCelular } from '../pantalla.ts'
import { paisEn } from './lamina.ts'
import { ruido } from './texturas.ts'

const { ancho: W, alto: H } = MAPA
type Punto = readonly [number, number]
const { frios, desiertos } = CONFIG.terreno
const trazos = new Map(MAPA.territorios.map((t) => [t.id, new Path2D(t.path)]))

/** Al azar pero siempre igual: que no cambie de lugar cada vez que se dibuja. */
const suerte = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
/** Lo que ocupan la ficha y su nombre, con aire. */
const tapa = ([x, y]: Punto): boolean => MAPA.territorios.some((t) => Math.abs(x - t.ficha[0]) < 30 + t.nombre.length * 4 && y > t.ficha[1] - 36 && y < t.ficha[1] + 74)

/** Puntos dentro de esos países, separados entre sí y lejos de bordes, fichas y nombres. */
function lugares(ids: readonly string[], cuantos: number, separados: number, orilla = 15): Punto[] {
  return ids.flatMap((id, i) => {
    const n = MAPA.territorios.find((t) => t.id === id)!.path.match(/-?\d+(\.\d+)?/g)!.map(Number), xs = n.filter((_, k) => k % 2 === 0), ys = n.filter((_, k) => k % 2)
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, van: Punto[] = []
    for (let k = 0; k < 400 && van.length < cuantos; k++) {
      const p: Punto = [Math.round(x0 + suerte(i * 991 + k * 2) * w), Math.round(y0 + suerte(i * 991 + k * 2 + 1) * h)]
      if (tapa(p) || van.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < separados)) continue
      if ([[0, 0], [-orilla, 0], [orilla, 0], [0, -orilla], [0, orilla]].every(([a, b]) => paisEn(p[0] + a!, p[1] + b!) === id)) van.push(p)
    }
    return van
  })
}

const memoria = new Map<string, Punto[]>()
/** Dónde cae la nieve y por dónde corre la arena. Poco, y menos en el celular. */
export function enElAire(t: Terreno): readonly Punto[] {
  if (t !== 'nieve' && t !== 'arena') return []
  const clave = `${t}${esCelular()}`
  let ps = memoria.get(clave)
  if (!ps) memoria.set(clave, ps = t === 'nieve' ? lugares(frios, esCelular() ? 2 : 6, 34) : lugares(desiertos, esCelular() ? 1 : 2, 60, 24))
  return ps
}

/** Un velo de color que no llega al borde: ahí está el filo del dueño y se tiene que ver igual. */
function velo(ctx: CanvasRenderingContext2D, ids: readonly string[], [r, g, b]: readonly [number, number, number], base: number, manchas: number): void {
  const c = document.createElement('canvas')
  c.width = 320; c.height = Math.round((320 * H) / W)
  const v = c.getContext('2d')!, img = v.createImageData(c.width, c.height)
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
    const x = i / 320, y = j / 320, n = ruido(x, y, 17) * 0.55 + ruido(x, y, 41) * 0.45
    img.data.set([r, g, b, 255 * (base + manchas * Math.min(1, Math.max(0, (n - 0.36) * 3)))], (j * c.width + i) * 4)
  }
  v.putImageData(img, 0, 0)
  ctx.imageSmoothingQuality = 'high'
  for (const id of ids) {
    const p = trazos.get(id)!
    ctx.save()
    ctx.clip(p)
    ctx.drawImage(c, 0, 0, W, H)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineJoin = 'round'
    for (const [ancho, alfa] of [[26, 0.3], [19, 0.45], [12, 1]] as const) { ctx.globalAlpha = alfa; ctx.lineWidth = ancho; ctx.stroke(p) }
    ctx.restore()
  }
}

function barro(ctx: CanvasRenderingContext2D): void {
  // Charcos a los costados de cada frontera: por ahí se ataca por tierra.
  const nodo = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  let n = 0
  for (const f of MAPA.fronteras) for (const d of f.path.split('M').filter(Boolean)) {
    nodo.setAttribute('d', `M${d}`)
    const largo = nodo.getTotalLength()
    for (let s = 12; s < largo - 8; s += 24 + suerte(n) * 20) {
      const q = nodo.getPointAtLength(s), a = suerte(++n) * 7, lado = n % 2 ? 1 : -1, x = q.x + lado * (12 + a), y = q.y + lado * (9 + a * 0.6), r = 6 + suerte(n + 0.5) * 5
      if (tapa([x, y]) || !paisEn(x - r, y) || !paisEn(x + r, y)) continue
      ctx.fillStyle = 'rgb(88 58 28 / 0.62)'
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.48, 0, 0, 7); ctx.fill()
      ctx.beginPath(); ctx.ellipse(x + r * 1.3, y + r * 0.35, r * 0.34, r * 0.2, 0, 0, 7); ctx.fill()
      ctx.strokeStyle = 'rgb(255 240 208 / 0.55)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.66, r * 0.26, 0, 3.4, 4.9); ctx.stroke()
    }
  }
}

/** Una ola que se enrosca, y el agua que levanta. */
const CRESTA = new Path2D('M-15 5C-8 5-6-7 2-7 8-7 10-1 6 0 4 0.500 3-1 4-2.500'), HONDO = new Path2D('M-13 9C-8 6.500-4 6.500 0 9 4 11 9 10 14 6.500')
/** Los nombres escritos en el mar. */
const escrito = (x: number, y: number): boolean => MAPA.regiones.some((r) => Math.abs(x - r.rotulo[0]) < 92 && y > r.rotulo[1] - 40 && y < r.rotulo[1] + 74)
  || MAPA.rutas.some((r) => r.borde !== undefined && y > r.borde - 40 && y < r.borde + 6 && (x < 170 || x > W - 190))
function marBravo(ctx: CanvasRenderingContext2D): void {
  const nodo = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  ctx.lineCap = 'round'
  let n = 0
  for (const r of MAPA.rutas) for (const d of r.path.split('M').filter(Boolean)) {
    nodo.setAttribute('d', `M${d}`)
    const largo = nodo.getTotalLength()
    for (let s = Math.min(14, largo / 2), lado = 1; s < largo; s += 32, lado = -lado) {
      const a = nodo.getPointAtLength(s), b = nodo.getPointAtLength(Math.min(largo, s + 2)), g = Math.atan2(b.y - a.y, b.x - a.x), aire = 17 + suerte(++n) * 5
      const x = a.x - Math.sin(g) * aire * lado, y = a.y + Math.cos(g) * aire * lado
      if (x < 34 || x > W - 34 || tapa([x, y]) || escrito(x, y) || [[-13, 0], [13, 0], [0, 7], [0, -6]].some(([u, w]) => paisEn(x + u!, y + w!))) continue
      ctx.save()
      ctx.translate(x, y)
      ctx.strokeStyle = 'rgb(38 74 72 / 0.55)'; ctx.lineWidth = 4.2; ctx.stroke(CRESTA)
      ctx.lineWidth = 1.6; ctx.stroke(HONDO)
      ctx.strokeStyle = 'rgb(250 250 238 / 0.95)'; ctx.lineWidth = 2; ctx.stroke(CRESTA)
      ctx.restore()
    }
  }
}

const ESPIGA = new Path2D('M0 9C0 3 0-3 1-9M0 4C-4 3-5 0-5-2-2-2 0 0 0 3M0 4C4 3 5 0 5-2 2-2 0 0 0 3M0-1C-4-2-5-5-5-7-2-7 0-5 0-2M0-1C4-2 5-5 5-7 2-7 0-5 0-2')
function cosecha(ctx: CanvasRenderingContext2D): void {
  ctx.lineCap = 'round'
  for (const [x, y] of lugares(MAPA.territorios.map((t) => t.id), 1, 70, 13)) for (const [dx, dy, g] of [[-7, 2, -0.22], [0, 0, 0], [7, 2, 0.22]] as const) {
    ctx.save()
    ctx.translate(x + dx, y + dy); ctx.rotate(g)
    ctx.fillStyle = 'rgb(240 200 96 / 0.75)'; ctx.fill(ESPIGA)
    ctx.strokeStyle = 'rgb(98 62 18 / 0.75)'; ctx.lineWidth = 1.2; ctx.stroke(ESPIGA)
    ctx.restore()
  }
}

export function pintarTerreno(lienzo: HTMLCanvasElement, t: Terreno): void {
  const k = esCelular() ? 1 : 1.5, ctx = lienzo.getContext('2d')
  lienzo.width = Math.round(W * k); lienzo.height = Math.round(H * k)
  if (!ctx) return
  ctx.scale(k, k)
  if (t === 'nieve') velo(ctx, frios, [250, 252, 254], 0.44, 0.26)
  else if (t === 'arena') velo(ctx, desiertos, [172, 126, 72], 0.34, 0.3)
  else if (t === 'barro') barro(ctx)
  else if (t === 'mar_bravo') marBravo(ctx)
  else if (t === 'cosecha') cosecha(ctx)
}
