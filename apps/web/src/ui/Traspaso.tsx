import { CONFIG, refuerzosDe, type Evento, type Vista } from '@vendaval/engine'
import type { CSSProperties, ReactNode } from 'react'
import { CASAS } from '../casas.tsx'
import { tomarDispositivo } from '../juego.ts'
import { relatar } from '../relato.ts'
import { Escudo } from '../tablero/Escudo.tsx'

/** Entre un turno y otro: hasta que la persona correcta confirme, no hay cartas ni objetivos en la página. */
export function Traspaso({ vista, quien, novedades }: { vista: Vista; quien: number; novedades: readonly Evento[] }): ReactNode {
  const j = vista.jugadores[quien]!, c = CASAS[j.casa]
  const lineas = vista.fase === 'ubicacion' ? [] : relatar(novedades, vista).slice(-4)
  return (
    <div className="velo" style={{ '--casa': c.color, '--sobre': c.sobre } as CSSProperties}>
      <section className="papel cartel" role="dialog" aria-modal="true" aria-labelledby="titulo-traspaso">
        <Escudo casa={j.casa} equipo={j.equipo} className="grande" />
        <h2 id="titulo-traspaso">Pasale el dispositivo a {j.nombre}</h2>
        <p>{vista.fase === 'eleccion' ? 'Va a ver su objetivo secreto: que no espíe nadie.' : vista.fase === 'ubicacion' ? `${vista.vuelta === 1 ? 'Primera' : 'Segunda'} vuelta: tiene ${j.porUbicar} tropas para ubicar.` : `Ronda ${vista.ronda}. Recibe ${refuerzosDe(vista, j.id).total} tropas${vista.terreno === 'cosecha' ? `, con ${CONFIG.terreno.tropasCosecha} de la buena cosecha` : ''}.`}</p>
        {lineas.length > 0 && <div className="mientras"><h3>Mientras tanto</h3><ul>{lineas.map((l, i) => <li key={i}>{l}</li>)}</ul></div>}
        <button type="button" className="boton principal" autoFocus onClick={tomarDispositivo}>Soy {j.nombre}</button>
      </section>
    </div>
  )
}
