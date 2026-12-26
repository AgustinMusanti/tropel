import { CONFIG, cuantosTiene, territoriosDe, type Vista } from '@vendaval/engine'
import type { CSSProperties, ReactNode } from 'react'
import { CASAS, Emblema } from '../casas.tsx'
import { Icono } from '../iconos.tsx'

export function PanelCasas({ vista }: { vista: Vista }): ReactNode {
  const activo = vista.orden[vista.puesto]
  const meta = CONFIG.dominio[vista.jugadores.length]!
  return (
    <section className="papel panel-casas" aria-label="Jugadores">
      <ol>
        {vista.orden.map((id) => {
          const j = vista.jugadores[id]!
          const n = cuantosTiene(vista, id)
          const tropas = territoriosDe(vista, id).reduce((s, t) => s + vista.territorios[t]!.tropas, 0)
          const c = CASAS[j.casa]
          return (
            <li key={id} className={`${id === activo ? 'activo' : ''} ${j.vivo ? '' : 'afuera'}`} style={{ '--casa': c.color, '--sobre': c.sobre } as CSSProperties} aria-current={id === activo ? 'step' : undefined}>
              <span className="sello"><Emblema casa={j.casa} /></span>
              <span className="quien">{j.nombre}</span>
              <span className="dominio" title={`${n} de ${meta} territorios para ganar por dominio`}>
                <b>{n}</b><span className="meta">/{meta}</span>
              </span>
              <span className="dato" title="Tropas"><Icono de="tropas" />{tropas}</span>
              <span className="dato" title="Cartas"><Icono de="cartas" />{j.cantidadCartas}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
