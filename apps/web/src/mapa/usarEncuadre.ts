import { MAPA } from '@vendaval/engine'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

export interface Encuadre { x: number; y: number; k: number }
const ZOOM_MAX = 2.4
const MARGEN = 60

interface Zona { x: number; y: number; w: number; h: number }
/** Rectángulo de pantalla que los controles dejan libre; sale de las variables CSS --libre-*. */
function zonaLibre(el: HTMLElement): Zona {
  const css = getComputedStyle(el)
  const n = (v: string): number => parseFloat(css.getPropertyValue(v)) || 0
  const [arriba, derecha, abajo, izquierda] = [n('--libre-arriba'), n('--libre-derecha'), n('--libre-abajo'), n('--libre-izquierda')]
  return { x: izquierda, y: arriba, w: el.clientWidth - izquierda - derecha, h: el.clientHeight - arriba - abajo }
}

/** Zoom y desplazamiento del mapa: arrastre, pellizco, rueda y botones. */
export function usarEncuadre(marco: RefObject<HTMLElement | null>, foco: readonly [readonly [number, number], readonly [number, number]] | null) {
  const [enc, setEnc] = useState<Encuadre>({ x: 0, y: 0, k: 0.5 })
  const minimo = useRef(0.3)
  const arrastro = useRef(false)

  const limitar = useCallback((e: Encuadre): Encuadre => {
    const el = marco.current
    if (!el) return e
    const z = zonaLibre(el)
    const k = Math.min(ZOOM_MAX, Math.max(minimo.current, e.k))
    // El mapa puede correrse hasta que su borde llegue al centro de la zona libre.
    const eje = (v: number, ini: number, largo: number, mundo: number): number =>
      Math.min(ini + largo / 2, Math.max(ini + largo / 2 - mundo * k, v))
    return { k, x: eje(e.x, z.x, z.w, MAPA.ancho), y: eje(e.y, z.y, z.h, MAPA.alto) }
  }, [marco])

  const todo = useCallback(() => {
    const el = marco.current
    if (!el) return
    const z = zonaLibre(el)
    const k = Math.min(z.w / (MAPA.ancho + MARGEN), z.h / (MAPA.alto + MARGEN))
    minimo.current = Math.min(k, 0.5)
    setEnc({ k, x: z.x + (z.w - MAPA.ancho * k) / 2, y: z.y + (z.h - MAPA.alto * k) / 2 })
  }, [marco])

  const [[ax, ay], [bx, by]] = foco ?? [[-1, -1], [-1, -1]]
  useEffect(() => {
    const el = marco.current
    if (!el) return
    const acomodar = (): void => {
      todo()
      const z = zonaLibre(el)
      // En pantallas chicas se arranca cerca de la acción: a escala completa los territorios no se pueden tocar.
      if (ax >= 0 && z.w < 700) {
        // Que entren las dos puntas del ataque, sin bajar de un blanco cómodo para el dedo.
        const k = Math.max(0.38, Math.min(0.56, z.w / (Math.abs(ax - bx) + 190), z.h / (Math.abs(ay - by) + 190)))
        setEnc(limitar({ k, x: z.x + z.w / 2 - ((ax + bx) / 2) * k, y: z.y + z.h / 2 - ((ay + by) / 2) * k }))
      }
    }
    acomodar()
    const ro = new ResizeObserver(acomodar)
    ro.observe(el)
    return () => ro.disconnect()
  }, [marco, todo, limitar, ax, ay, bx, by])

  const zoomEn = useCallback((factor: number, px: number, py: number) => {
    setEnc((e) => {
      const k = Math.min(ZOOM_MAX, Math.max(minimo.current, e.k * factor))
      return limitar({ k, x: px - ((px - e.x) * k) / e.k, y: py - ((py - e.y) * k) / e.k })
    })
  }, [limitar])

  useEffect(() => {
    const el = marco.current
    if (!el) return
    const dedos = new Map<number, { x: number; y: number }>()
    let recorrido = 0
    const baja = (ev: PointerEvent): void => {
      dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
      if (dedos.size === 1) { recorrido = 0; arrastro.current = false }
    }
    const mueve = (ev: PointerEvent): void => {
      const antes = dedos.get(ev.pointerId)
      if (!antes) return
      const dx = ev.clientX - antes.x, dy = ev.clientY - antes.y
      recorrido += Math.hypot(dx, dy)
      if (recorrido > 6 && !arrastro.current) { arrastro.current = true; el.setPointerCapture(ev.pointerId) }
      const otro = [...dedos].find(([id]) => id !== ev.pointerId)?.[1]
      dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
      if (otro) {
        const d0 = Math.hypot(antes.x - otro.x, antes.y - otro.y), d1 = Math.hypot(ev.clientX - otro.x, ev.clientY - otro.y)
        if (d0 > 0) zoomEn(d1 / d0, (ev.clientX + otro.x) / 2, (ev.clientY + otro.y) / 2)
        setEnc((e) => limitar({ ...e, x: e.x + dx / 2, y: e.y + dy / 2 }))
      } else if (arrastro.current) setEnc((e) => limitar({ ...e, x: e.x + dx, y: e.y + dy }))
    }
    const sube = (ev: PointerEvent): void => { dedos.delete(ev.pointerId) }
    const rueda = (ev: WheelEvent): void => { ev.preventDefault(); zoomEn(Math.exp(-ev.deltaY * 0.0014), ev.clientX, ev.clientY) }
    el.addEventListener('pointerdown', baja)
    el.addEventListener('pointermove', mueve)
    el.addEventListener('pointerup', sube)
    el.addEventListener('pointercancel', sube)
    el.addEventListener('wheel', rueda, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', baja)
      el.removeEventListener('pointermove', mueve)
      el.removeEventListener('pointerup', sube)
      el.removeEventListener('pointercancel', sube)
      el.removeEventListener('wheel', rueda)
    }
  }, [marco, limitar, zoomEn])

  const zoom = (factor: number): void => {
    const el = marco.current
    if (!el) return
    const z = zonaLibre(el)
    zoomEn(factor, z.x + z.w / 2, z.y + z.h / 2)
  }
  /** Para no confundir un arrastre con un toque. */
  const fueToque = (): boolean => !arrastro.current
  return { enc, todo, zoom, fueToque }
}
