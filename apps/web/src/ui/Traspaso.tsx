import { refuerzosDe, type Evento, type Vista } from '@vendaval/engine'
import type { CSSProperties, ReactNode } from 'react'
import { CASAS, Emblema } from '../casas.tsx'
import { tomarDispositivo, turnoDe } from '../juego.ts'
import { relatar } from '../relato.ts'

/** Entre un turno y otro: hasta que la persona correcta confirme, no hay cartas ni objetivos en la página. */
export function Traspaso({ vista, novedades }: { vista: Vista; novedades: readonly Evento[] }): ReactNode {
  const j = vista.jugadores[turnoDe(vista)]!, c = CASAS[j.casa]
  const lineas = relatar(novedades, vista).slice(-4)
  return (
    <div className="velo" style={{ '--casa': c.color, '--sobre': c.sobre } as CSSProperties}>
      <section className="papel cartel" role="dialog" aria-modal="true" aria-labelledby="titulo-traspaso">
        <span className="sello grande"><Emblema casa={j.casa} /></span>
        <h2 id="titulo-traspaso">Pasale el dispositivo a {j.nombre}</h2>
        <p>{vista.fase === 'ubicacion' ? `Tiene ${j.porUbicar} tropas para ubicar.` : `Ronda ${vista.ronda}. Recibe ${refuerzosDe(vista, j.id).total} tropas.`}</p>
        {lineas.length > 0 && <div className="mientras"><h3>Mientras tanto</h3><ul>{lineas.map((l, i) => <li key={i}>{l}</li>)}</ul></div>}
        <button type="button" className="boton principal" autoFocus onClick={tomarDispositivo}>Soy {j.nombre}</button>
      </section>
    </div>
  )
}
