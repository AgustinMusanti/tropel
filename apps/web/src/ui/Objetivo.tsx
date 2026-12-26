import { cupoDe, objetivo, textoCondicion, type Estado } from '@vendaval/engine'
import type { ReactNode } from 'react'
import { Emblema } from '../casas.tsx'
import { comparten, objetivoVisto } from '../juego.ts'

/** Antes del reparto: con el objetivo a la vista se elige mejor. */
export function Objetivo({ estado, quien }: { estado: Estado; quien: number }): ReactNode {
  const j = estado.jugadores[quien]!, o = objetivo(j.objetivo, estado.jugadores.length)
  return (
    <div className="velo">
      <section className="papel cartel" data-objetivo role="dialog" aria-modal="true" aria-labelledby="titulo-objetivo">
        <span className="sello grande"><Emblema casa={j.casa} /></span>
        <p>{j.nombre}, tu objetivo secreto es</p>
        <h2 id="titulo-objetivo">{o.titulo}</h2>
        {o.condiciones.length > 1 && <p>Para ganar tenés que cumplir las dos:</p>}
        <ul className="pide">{o.condiciones.map((c) => { const t = textoCondicion(c); return <li key={t}>{t[0]!.toUpperCase() + t.slice(1)}.</li> })}</ul>
        <p className="aclaracion">Ahora cada uno elige {cupoDe(estado)} países, de a uno por turno.{comparten(estado) && ' Después lo podés volver a mirar manteniendo apretado.'}</p>
        <button type="button" className="boton principal" autoFocus onClick={objetivoVisto}>{comparten(estado) ? 'Listo, taparlo' : 'A elegir países'}</button>
      </section>
    </div>
  )
}
