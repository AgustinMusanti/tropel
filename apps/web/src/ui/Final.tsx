import { avanceObjetivo, cuantosTiene, objetivo, puntosDe, type Vista } from '@vendaval/engine'
import type { CSSProperties, ReactNode } from 'react'
import { CASAS, Emblema } from '../casas.tsx'
import { irAlInicio, revancha } from '../juego.ts'

/** Con el foco puesto pero sin correr la hoja: arriba dice quién ganó. */
const enfocar = (el: HTMLElement | null): void => el?.focus({ preventScroll: true })

export function Final({ vista: v }: { vista: Vista }): ReactNode {
  const r = v.resultado!, g = v.jugadores[r.ganador]!, c = CASAS[g.casa]
  const motivo = {
    objetivo: `Cumplió su objetivo secreto: ${objetivo(g.objetivo!, v.jugadores.length).titulo}.`,
    dominio: `Llegó a ${cuantosTiene(v, g.id)} países.`,
    ultimo_en_pie: 'No quedó nadie más en pie.',
    puntos: `Sumó ${puntosDe(v, g.id)} puntos al cierre de la última ronda.`,
  }[r.motivo]
  const filas = [...v.jugadores].sort((a, b) => Number(b.id === g.id) - Number(a.id === g.id) || puntosDe(v, b.id) - puntosDe(v, a.id))
  return (
    <div className="velo" style={{ '--casa': c.color, '--sobre': c.sobre } as CSSProperties}>
      <section className="papel cartel final" role="dialog" aria-modal="true" aria-labelledby="titulo-final">
        <span className="sello grande"><Emblema casa={g.casa} /></span>
        <h2 id="titulo-final">Ganó {g.nombre}</h2>
        <p>{motivo} Fueron {v.ronda} {v.ronda === 1 ? 'ronda' : 'rondas'}.</p>
        <table>
          <thead><tr><th scope="col">Jugador</th><th scope="col">Países</th><th scope="col">Objetivo secreto</th></tr></thead>
          <tbody>
            {filas.map((j) => {
              const o = objetivo(j.objetivo!, v.jugadores.length), k = CASAS[j.casa]
              const listo = avanceObjetivo(v, j.id, o).every((a) => a.actual >= a.meta)
              return (
                <tr key={j.id} style={{ '--casa': k.color, '--sobre': k.sobre } as CSSProperties}>
                  <th scope="row"><span className="sello"><Emblema casa={j.casa} /></span>{j.nombre}</th><td>{cuantosTiene(v, j.id)}</td><td>{o.titulo}{listo ? ' (cumplido)' : ''}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <div className="botones"><button type="button" className="boton principal" ref={enfocar} onClick={revancha}>Revancha</button><button type="button" className="boton" onClick={irAlInicio}>Volver al inicio</button></div>
      </section>
    </div>
  )
}
