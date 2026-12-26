import { CONFIG, INFO_TACTICA, motivoNoBono, nombre, territorio, type Carta, type Vista } from '@vendaval/engine'
import type { CSSProperties, ReactNode } from 'react'
import { Icono } from '../iconos.tsx'
import { LAVADO } from '../mapa/lamina.ts'

export const SIMBOLO = { faro: 'Faro', ancla: 'Ancla', brujula: 'Brújula' } as const

/** Encuadre de la parte más grande del país: sin las islas sueltas se reconoce mejor en chico. */
const cuadros = new Map<string, string>()
function cuadro(id: string): string {
  const previo = cuadros.get(id)
  if (previo) return previo
  const partes = territorio(id).path.split('M').filter(Boolean).map((p) => {
    const n = (p.match(/-?[\d.]+/g) ?? []).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2)
    const [x, y] = [Math.min(...xs), Math.min(...ys)]
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
  })
  const g = partes.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a)), aire = Math.max(g.w, g.h) * 0.06
  const v = [g.x - aire, g.y - aire, g.w + 2 * aire, g.h + 2 * aire].map((n) => n.toFixed(1)).join(' ')
  cuadros.set(id, v)
  return v
}
const Silueta = ({ pais }: { pais: string }): ReactNode => (
  <svg className="silueta" viewBox={cuadro(pais)} aria-hidden="true" style={{ '--tierra': LAVADO[territorio(pais).region] } as CSSProperties}><path d={territorio(pais).path} /></svg>
)

/** La cara de una carta: país, símbolo, sus tropas y, si se juega con tácticas, el efecto. */
export function CaraNaipe({ carta: c, vista }: { carta: Carta; vista: Vista }): ReactNode {
  const t = vista.opciones.tacticas ? INFO_TACTICA[c.tactica] : null
  const da = vista.yo !== null && motivoNoBono(vista, vista.yo, c) === null
  return (
    <>
      <span className="simbolo"><Icono de={c.simbolo} />{SIMBOLO[c.simbolo]}</span>
      <Silueta pais={c.pais} />
      <strong>{nombre(c.pais)}</strong>
      {t && <span className="efecto"><b><Icono de={c.tactica} />{t.nombre}</b>{t.texto}</span>}
      {da ? <span className="sello-bono">+{CONFIG.bonoPais} ahora</span> : c.usada && <span className="usada">+{CONFIG.bonoPais} usado</span>}
    </>
  )
}
/** Clases de la carta según lo que se puede hacer con ella. */
export const claseNaipe = (c: Carta, v: Vista): string =>
  `naipe ${v.opciones.tacticas ? '' : 'simple'} ${v.yo !== null && motivoNoBono(v, v.yo, c) === null ? 'con-bono' : ''}`
