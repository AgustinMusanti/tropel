/** El pergamino sobre el que está dibujado el mapa: tinta de mar, grano y bordes gastados. Y el relieve, a pluma. */
import { MAPA } from '@vendaval/engine'
import { esCelular } from '../pantalla.ts'
import { RELIEVE, type Signo } from './signos.ts'
import { grano, ruido } from './texturas.ts'

const { ancho: W, alto: H } = MAPA

/** Contorno de la hoja, con mordidas chicas: un pergamino viejo no termina en línea recta. */
function contorno(): Path2D {
  const p = new Path2D(), PASO = 11, largo = 2 * (W + H), n = Math.floor(largo / PASO)
  for (let i = 0; i < n; i++) {
    const d = (i / n) * largo, u = i / n
    const mella = ruido(u, 0.3, 37) * 3.5 + ruido(u, 0.6, 211) * 2.2 + Math.max(0, ruido(u, 0.8, 73) - 0.72) * 22
    const [x, y] = d < W ? [d, mella] : d < W + H ? [W - mella, d - W] : d < 2 * W + H ? [2 * W + H - d, H - mella] : [mella, largo - d]
    if (i) p.lineTo(x, y); else p.moveTo(x, y)
  }
  p.closePath()
  return p
}
/** Aguada del mar: el mismo verde, más cálido en unas partes y más hondo en otras. Es borrosa a propósito: alcanza con pocos puntos. */
function aguada(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 250; c.height = Math.round((250 * H) / W)
  const ctx = c.getContext('2d')!, img = ctx.createImageData(c.width, c.height)
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
    const x = i / 250, y = j / 250, v = ruido(x, y, 5) * 0.5 + ruido(x, y, 11) * 0.32 + ruido(x, y, 29) * 0.18 - 0.5
    img.data.set(v > 0 ? [222, 208, 164, Math.min(70, v * 270)] : [104, 146, 134, Math.min(88, -v * 330)], (j * c.width + i) * 4)
  }
  ctx.putImageData(img, 0, 0)
  return c
}
export function pintarHoja(lienzo: HTMLCanvasElement): void {
  const k = esCelular() ? 0.7 : 1, ctx = lienzo.getContext('2d')
  lienzo.width = Math.round(W * k); lienzo.height = Math.round(H * k)
  if (!ctx) return
  ctx.scale(k, k)
  const borde = contorno()
  ctx.clip(borde)
  ctx.fillStyle = '#b8c6b8'
  ctx.fillRect(0, 0, W, H)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(aguada(), 0, 0, W, H)
  // Bordes tostados: muchas pasadas transparentes, para que no se vea dónde empiezan.
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#7a4c20'
  for (const [ancho, alfa] of [[150, 0.03], [112, 0.035], [80, 0.045], [54, 0.05], [32, 0.07], [16, 0.12], [7, 0.24], [2.5, 0.45]] as const) { ctx.globalAlpha = alfa; ctx.lineWidth = ancho; ctx.stroke(borde) }
  ctx.globalAlpha = 1
  const img = new Image()
  img.onload = () => { ctx.fillStyle = ctx.createPattern(img, 'repeat')!; ctx.fillRect(0, 0, W, H) }
  img.src = grano()
}

const SIGNOS: Record<Signo, { linea: Path2D; sombra: Path2D }> = {
  // La luz viene de arriba a la izquierda, igual que en la madera: se raya la ladera derecha.
  monte: { linea: new Path2D('M-9 6C-6 2-4-3-1-7 2-4 5 1 9 6'), sombra: new Path2D('M0-5C1-2 0 1 1 5M2.500-3C4-0 3.500 2 4.500 5M5 1 7 5') },
  duna: { linea: new Path2D('M-11 3C-7-3-2-4 2-1 5 1 8 2 12 2'), sombra: new Path2D('M2-1C0 1-1 2-1 4') },
  pino: { linea: new Path2D('M0-8-3.500-2H-1.500L-5 4H5L1.500-2H3.500zM0 4V7'), sombra: new Path2D('M1-5V3M2.700 0V3') },
}
export function pintarRelieve(ctx: CanvasRenderingContext2D): void {
  const celular = esCelular()
  ctx.save()
  ctx.strokeStyle = '#4d3018'
  RELIEVE.forEach(([signo, x, y, escala = 1], i) => {
    if (celular && i % 2) return
    ctx.save()
    ctx.translate(x, y); ctx.scale(escala, escala)
    ctx.globalAlpha = 0.4; ctx.lineWidth = 1.3; ctx.stroke(SIGNOS[signo].linea)
    ctx.globalAlpha = 0.24; ctx.lineWidth = 1; ctx.stroke(SIGNOS[signo].sombra)
    ctx.restore()
  })
  ctx.restore()
}
