import { MAPA } from '@vendaval/engine'
import { puntoEn } from '../pantalla.ts'

export interface Encuadre { x: number; y: number; k: number }
export interface Zona { x: number; y: number; w: number; h: number }
type Punto = readonly [number, number]
const ZOOM_MAX = 3
const MARGEN = 26

/**
 * Zoom y desplazamiento del mapa. Escribe la transformación directo en la capa, sin pasar por React:
 * arrastrar no vuelve a dibujar nada.
 */
export class Camara {
  private e: Encuadre = { x: 0, y: 0, k: 0.5 }
  private minimo = 0.2
  private quieta = 0
  private regreso = 0
  /** Encuadre que tenía el jugador antes de acercarse a un combate. */
  private previo: Encuadre | null = null
  private arrastro = false
  private soltar: (() => void)[] = []
  private readonly marco: HTMLElement
  private readonly capa: HTMLElement

  constructor(marco: HTMLElement, capa: HTMLElement) {
    this.marco = marco
    this.capa = capa
    this.escuchar()
  }
  /** Alto de la interfaz, que con el giro no es el de la pantalla. */
  get alto(): number { return this.marco.clientHeight }
  get encuadre(): Encuadre { return this.e }
  /** Para no confundir un arrastre con un toque. */
  fueToque(): boolean { return !this.arrastro }

  /** Rectángulo de pantalla que los controles dejan libre; sale de las variables CSS --libre-*. */
  zona(): Zona {
    const css = getComputedStyle(this.marco)
    const n = (v: string): number => parseFloat(css.getPropertyValue(v)) || 0
    const x = n('--libre-izquierda'), y = n('--libre-arriba')
    return { x, y, w: this.marco.clientWidth - x - n('--libre-derecha'), h: this.marco.clientHeight - y - n('--libre-abajo') }
  }
  private limitar(e: Encuadre): Encuadre {
    const z = this.zona()
    const k = Math.min(ZOOM_MAX, Math.max(this.minimo, e.k))
    // Si el mapa es más grande que la zona libre, no se despega de los bordes; si entra, queda centrado.
    const eje = (v: number, ini: number, largo: number, mundo: number): number => {
      const sobra = largo - mundo * k
      return sobra >= 0 ? ini + sobra / 2 : Math.min(ini + 14, Math.max(ini + sobra - 14, v))
    }
    return { k, x: eje(e.x, z.x, z.w, MAPA.ancho), y: eje(e.y, z.y, z.h, MAPA.alto) }
  }
  private poner(e: Encuadre, ms = 0): void {
    this.e = this.limitar(e)
    const { x, y, k } = this.e
    const est = this.capa.style
    this.variable('--pase', `${ms}ms`)
    // Mientras se mueve va en su propia capa de la placa de video; quieta, se dibuja nítida.
    this.capa.classList.add('moviendo')
    est.transform = `translate(${x}px, ${y}px) scale(${k})`
    const escala = Math.min(1, 1.15 * k)
    this.variable('--ficha', (escala / k).toFixed(3))
    this.capa.classList.toggle('lejos', escala < 0.5)
    clearTimeout(this.quieta)
    this.quieta = window.setTimeout(() => { this.capa.classList.remove('moviendo'); this.variable('--pase', '0ms') }, ms + 140)
  }
  /** Cambiar una variable recalcula todo lo que cuelga de la capa: solo si de verdad cambió. */
  private variable(n: string, v: string): void { if (this.capa.style.getPropertyValue(n) !== v) this.capa.style.setProperty(n, v) }
  private entero(): Encuadre {
    const z = this.zona()
    const k = Math.min(z.w / (MAPA.ancho + MARGEN), z.h / (MAPA.alto + MARGEN))
    return { k, x: z.x + (z.w - MAPA.ancho * k) / 2, y: z.y + (z.h - MAPA.alto * k) / 2 }
  }
  todo(ms = 0): void {
    const e = this.entero()
    this.minimo = Math.min(e.k, 0.6)
    this.previo = null
    this.poner(e, ms)
  }
  /** Cambió el lugar que dejan los controles: si se veía todo, se sigue viendo todo; si no, se corre lo justo. */
  reacomodar(ms: number): void {
    const todo = this.e.k <= this.minimo * 1.02
    if (todo) return this.todo(ms)
    this.minimo = Math.min(this.entero().k, 0.6)
    this.poner(this.e, ms)
  }
  /** Encuadre inicial: todo el mapa, o cerca de la acción si a escala completa no se podría tocar. */
  inicial(foco: readonly Punto[]): void {
    this.todo()
    if (this.e.k < 0.5 && foco.length) this.poner(this.sobre(foco, 0.66, 190, 0.5))
  }
  /** Encuadre que muestra esos puntos con aire alrededor, sin pasar de `k` ni bajar de `piso`. */
  sobre(puntos: readonly Punto[], k: number, aire: number, piso = this.minimo): Encuadre {
    const z = this.zona()
    const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1])
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const kk = Math.max(piso, Math.min(k, (z.w - aire) / Math.max(1, x1 - x0), (z.h - aire) / Math.max(1, y1 - y0)))
    return this.limitar({ k: kk, x: z.x + z.w / 2 - ((x0 + x1) / 2) * kk, y: z.y + z.h / 2 - ((y0 + y1) / 2) * kk })
  }
  enPantalla([x, y]: Punto): Punto { return [x * this.e.k + this.e.x, y * this.e.k + this.e.y] }
  private seVe(p: Punto, borde: number): boolean {
    const z = this.zona(), [x, y] = this.enPantalla(p)
    return x > z.x + borde && x < z.x + z.w - borde && y > z.y + borde && y < z.y + z.h - borde
  }

  /** Se acerca a un combate solo si hace falta. Devuelve el zoom con el que se va a ver. */
  acercar(puntos: readonly Punto[], ms: number): number {
    clearTimeout(this.regreso)
    const [a, b] = [puntos[0]!, puntos.at(-1)!]
    const lejos = Math.hypot(a[0] - b[0], a[1] - b[1]) * this.e.k
    if (this.e.k >= 0.6 && lejos >= 120 && puntos.every((p) => this.seVe(p, 70))) return this.e.k
    this.previo ??= this.e
    this.poner(this.sobre(puntos, 1.45, 230), ms)
    return this.e.k
  }
  /** Corre el mapa lo justo si algo que va a pasar quedó fuera de la vista. */
  asomar(puntos: readonly Punto[], ms: number): void {
    clearTimeout(this.regreso)
    if (puntos.every((p) => this.seVe(p, 34))) return
    this.previo ??= this.e
    this.poner(this.sobre(puntos, Math.max(this.e.k, 0.62), 150), ms)
  }
  /** Vuelve a donde estaba el jugador, salvo que enseguida empiece otro combate o mueva el mapa. */
  volver(espera: number, ms: number): void {
    clearTimeout(this.regreso)
    if (!this.previo) return
    this.regreso = window.setTimeout(() => {
      if (this.previo) this.poner(this.previo, ms)
      this.previo = null
    }, espera)
  }
  private tomarControl(): void { this.previo = null; clearTimeout(this.regreso) }

  zoom(factor: number): void {
    const z = this.zona()
    this.zoomEn(factor, z.x + z.w / 2, z.y + z.h / 2, 160)
  }
  private zoomEn(factor: number, px: number, py: number, ms = 0): void {
    this.tomarControl()
    const { x, y, k } = this.e
    const n = Math.min(ZOOM_MAX, Math.max(this.minimo, k * factor))
    this.poner({ k: n, x: px - ((px - x) * n) / k, y: py - ((py - y) * n) / k }, ms)
  }

  private escuchar(): void {
    const el = this.marco
    const dedos = new Map<number, { x: number; y: number }>()
    let recorrido = 0
    const oir = <K extends keyof HTMLElementEventMap>(t: K, f: (ev: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions): void => {
      el.addEventListener(t, f, o)
      this.soltar.push(() => el.removeEventListener(t, f, o))
    }
    oir('pointerdown', (ev) => {
      dedos.set(ev.pointerId, puntoEn(el, ev))
      if (dedos.size === 1) { recorrido = 0; this.arrastro = false }
    })
    oir('pointermove', (ev) => {
      const antes = dedos.get(ev.pointerId)
      if (!antes) return
      const ahora = puntoEn(el, ev), dx = ahora.x - antes.x, dy = ahora.y - antes.y
      recorrido += Math.hypot(dx, dy)
      if (recorrido > 6 && !this.arrastro) { this.arrastro = true; this.tomarControl(); el.setPointerCapture(ev.pointerId) }
      const otro = [...dedos].find(([id]) => id !== ev.pointerId)?.[1]
      dedos.set(ev.pointerId, ahora)
      if (otro) {
        const d0 = Math.hypot(antes.x - otro.x, antes.y - otro.y), d1 = Math.hypot(ahora.x - otro.x, ahora.y - otro.y)
        if (d0 > 0) this.zoomEn(d1 / d0, (ahora.x + otro.x) / 2, (ahora.y + otro.y) / 2)
        this.poner({ ...this.e, x: this.e.x + dx / 2, y: this.e.y + dy / 2 })
      } else if (this.arrastro) this.poner({ ...this.e, x: this.e.x + dx, y: this.e.y + dy })
    })
    const sube = (ev: PointerEvent): void => { dedos.delete(ev.pointerId) }
    oir('pointerup', sube)
    oir('pointercancel', sube)
    oir('wheel', (ev) => { ev.preventDefault(); const { x, y } = puntoEn(el, ev); this.zoomEn(Math.exp(-ev.deltaY * 0.0014), x, y) }, { passive: false })
  }
  cerrar(): void { this.soltar.forEach((f) => f()); clearTimeout(this.quieta); clearTimeout(this.regreso) }
}
