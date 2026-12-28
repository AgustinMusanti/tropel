/**
 * La lámina: el mapa dibujado una sola vez sobre lienzos. El zoom y las animaciones la mueven sin
 * volver a dibujarla (como SVG, cada acercamiento congelaba la pantalla medio segundo).
 * Va en baldosas para no pasar el tamaño máximo de textura de los celulares.
 */
import { MAPA } from '@vendaval/engine'
import { PAPEL, TINTA } from '../casas.tsx'
import { LINEAS_DE_AGUA } from './relieve.datos.ts'
import { pintarRelieve } from './hoja.ts'
import { acuarela, grano } from './texturas.ts'

/** Lavado de cada continente. El dueño no se ve acá: se ve en la ficha y en el filo. */
export const LAVADO: Record<string, string> = {
  america_norte: '#a7b98a', america_sur: '#d0906c', europa: '#8fa6b8', africa: '#bb9ab2', asia: '#dcb95f', oceania: '#e29a86',
}
const SEPIA = '#6b513a', COLUMNAS = 3, FILAS = 2
const W = MAPA.ancho / COLUMNAS, H = MAPA.alto / FILAS

const rgb = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mezcla = (a: string, b: string, t: number): string => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i]! - v) * t)).join()})` }

type Caja = readonly [number, number, number, number]
function cajaDe(path: string): Caja {
  const n = path.match(/-?\d+(\.\d+)?/g)!.map(Number)
  let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9]
  for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]!); x1 = Math.max(x1, n[i]!); y0 = Math.min(y0, n[i + 1]!); y1 = Math.max(y1, n[i + 1]!) }
  return [x0 - 4, y0 - 4, x1 + 4, y1 + 4]
}
const seTocan = (a: Caja, b: Caja): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

const PAISES = MAPA.territorios.map((t, i) => ({
  ...t, trazo: new Path2D(t.path), caja: cajaDe(t.path),
  // Un tono apenas distinto por país, para que se separen sin gritar.
  color: mezcla(LAVADO[t.region]!, PAPEL, 0.14 + [0, 0.18, 0.09, 0.26][(i * 7) % 4]!),
}))
const FRONTERAS = MAPA.fronteras.map((f) => ({ trazo: new Path2D(f.path), regional: f.regional, caja: cajaDe(f.path) }))
const COSTA = new Path2D(MAPA.costas[0]!.path), FONDO = new Path2D(MAPA.fondo), INTERNAS = new Path2D(MAPA.internas)
const AGUA = LINEAS_DE_AGUA.map((d) => new Path2D(d))

/** Qué país hay en ese punto del mapa. */
const prueba = document.createElement('canvas').getContext('2d')
export const paisEn = (x: number, y: number): string | null => PAISES.find((p) => prueba?.isPointInPath(p.trazo, x, y))?.id ?? null

export class Lamina {
  private readonly lienzos: HTMLCanvasElement[] = []
  private readonly escala: number
  private filos: Record<string, string | null> = {}
  private aguada: HTMLImageElement | null = null
  private grano: HTMLImageElement | null = null

  constructor(caja: HTMLElement, escala = Math.min(2.4, Math.max(1.5, devicePixelRatio * 1.1))) {
    // Nítida al zoom de juego normal, sin pasarse de memoria.
    this.escala = escala
    for (let i = 0; i < COLUMNAS * FILAS; i++) {
      const c = document.createElement('canvas')
      // Un píxel de más por lado tapa la junta entre baldosas.
      c.width = Math.ceil(W * this.escala) + 2
      c.height = Math.ceil(H * this.escala) + 2
      Object.assign(c.style, { left: `${(i % COLUMNAS) * W}px`, top: `${Math.floor(i / COLUMNAS) * H}px`, width: `${c.width / this.escala}px`, height: `${c.height / this.escala}px` })
      this.lienzos.push(c)
    }
    caja.replaceChildren(...this.lienzos)
    const cargar = async (src: string): Promise<HTMLImageElement> => { const img = new Image(); img.src = src; await img.decode(); return img }
    void Promise.all([cargar(acuarela()), cargar(grano())]).then(([a, g]) => { this.aguada = a; this.grano = g; this.dibujar() })
  }
  /** Repinta solo los países que cambiaron de dueño. */
  poner(filos: Record<string, string | null>): void {
    const antes = this.filos
    this.filos = filos
    const cambiados = PAISES.filter((p) => antes[p.id] !== filos[p.id])
    if (cambiados.length > 6) this.dibujar()
    else for (const p of cambiados) this.repintar(p)
  }
  private dibujar(): void { this.enCada(null, (ctx) => this.pintar(ctx)) }
  /** Un solo país, sin tocar mares ni costas ajenas: pasa en medio de un combate y no puede frenar la animación. */
  private repintar(p: (typeof PAISES)[number]): void {
    this.enCada(p.caja, (ctx) => {
      ctx.clip(p.trazo)
      this.pais(ctx, p)
      this.papel(ctx, () => ctx.fillRect(p.caja[0], p.caja[1], p.caja[2] - p.caja[0], p.caja[3] - p.caja[1]))
      linea(ctx, INTERNAS, TINTA, 0.8, 0.3)
      pintarRelieve(ctx)
      linea(ctx, p.trazo, TINTA, 1.7)
      for (const f of FRONTERAS) if (f.regional && seTocan(f.caja, p.caja)) linea(ctx, f.trazo, TINTA, 2.6, 0.92)
      guias(ctx)
    })
  }
  private enCada(zona: Caja | null, pintar: (ctx: CanvasRenderingContext2D) => void): void {
    if (!this.aguada) return
    this.lienzos.forEach((c, i) => {
      const x = (i % COLUMNAS) * W, y = Math.floor(i / COLUMNAS) * H
      const baldosa: Caja = [x, y, x + W + 2, y + H + 2]
      if (zona && !seTocan(zona, baldosa)) return
      const ctx = c.getContext('2d')
      if (!ctx) return
      ctx.setTransform(this.escala, 0, 0, this.escala, -x * this.escala, -y * this.escala)
      ctx.save()
      if (!zona) ctx.clearRect(x, y, W + 2, H + 2)
      ctx.lineJoin = ctx.lineCap = 'round'
      pintar(ctx)
      ctx.restore()
    })
  }
  private pintar(ctx: CanvasRenderingContext2D): void {
    AGUA.forEach((p, i) => linea(ctx, p, '#5f7d75', 1.1, 0.5 - i * 0.11))
    adornos(ctx)
    ctx.fillStyle = '#e3d2ab'
    ctx.fill(FONDO)
    linea(ctx, FONDO, SEPIA, 1)
    linea(ctx, COSTA, '#6f8a81', 6, 0.35)
    for (const p of PAISES) {
      ctx.save()
      ctx.clip(p.trazo)
      this.pais(ctx, p)
      ctx.restore()
    }
    this.papel(ctx, () => ctx.fill(COSTA))
    linea(ctx, INTERNAS, TINTA, 0.8, 0.3)
    pintarRelieve(ctx)
    for (const f of FRONTERAS) linea(ctx, f.trazo, TINTA, f.regional ? 2.6 : 1.7, 0.92)
    linea(ctx, COSTA, TINTA, 1.7)
    guias(ctx)
  }
  /** Lavado, pigmento que se junta en el borde y filo del dueño. Se llama con el recorte del país puesto. */
  private pais(ctx: CanvasRenderingContext2D, p: (typeof PAISES)[number]): void {
    ctx.fillStyle = p.color
    ctx.fill(p.trazo)
    linea(ctx, p.trazo, '#6b3f1c', 13, 0.17)
    const filo = this.filos[p.id]
    if (filo) linea(ctx, p.trazo, filo, 9.5)
  }
  private papel(ctx: CanvasRenderingContext2D, rellenar: () => void): void {
    const aguada = this.aguada && ctx.createPattern(this.aguada, 'repeat')
    if (!aguada) return
    aguada.setTransform(new DOMMatrix().rotate(33).scale(1.1))
    ctx.fillStyle = aguada
    rellenar()
    ctx.fillStyle = ctx.createPattern(this.grano!, 'repeat')!
    ctx.globalAlpha = 0.6
    rellenar()
    ctx.globalAlpha = 1
  }
}
function guias(ctx: CanvasRenderingContext2D): void {
  for (const p of PAISES) if (p.guia) { ctx.beginPath(); ctx.moveTo(...p.ficha); ctx.lineTo(...p.guia); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.6; ctx.stroke() }
}
function linea(ctx: CanvasRenderingContext2D, p: Path2D, color: string, ancho: number, alfa = 1): void {
  ctx.globalAlpha = alfa
  ctx.strokeStyle = color
  ctx.lineWidth = ancho
  ctx.stroke(p)
  ctx.globalAlpha = 1
}

/** Marco fino y una rosa chica. Nada más: el mapa es el adorno. */
function adornos(ctx: CanvasRenderingContext2D): void {
  ctx.strokeStyle = SEPIA
  ctx.lineWidth = 3
  ctx.strokeRect(10, 10, MAPA.ancho - 20, MAPA.alto - 20)
  ctx.lineWidth = 1.2
  ctx.strokeRect(17, 17, MAPA.ancho - 34, MAPA.alto - 34)
  ctx.save()
  ctx.translate(212, 905)
  ctx.lineWidth = 1
  for (const r of [45, 39]) { ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke() }
  const punta = (d: string, giro: number, color: string): void => { ctx.save(); ctx.rotate((giro * Math.PI) / 180); const p = new Path2D(d); ctx.fillStyle = color; ctx.fill(p); ctx.stroke(p); ctx.restore() }
  for (const g of [45, 135, 225, 315]) punta('M0 -31 5 -5 0 0-5 -5z', g, PAPEL)
  for (const g of [0, 90, 180, 270]) { punta('M0 -52 8 -8 0 0z', g, SEPIA); punta('M0 -52-8 -8 0 0z', g, PAPEL) }
  ctx.restore()
}
