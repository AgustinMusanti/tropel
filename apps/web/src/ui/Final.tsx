import { nombreCorto, avanceObjetivo, cuantosTiene, dominioDe, equipoDe, objetivo, puntosDe, type Vista } from '@vendaval/engine'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { CASAS, Emblema } from '../casas.tsx'
import { juntos, METALES } from './Equipos.tsx'
import { irAlInicio, revancha, usarJuego } from '../juego.ts'
import { usarSala } from '../sala.ts'
import { Escudo } from '../tablero/Escudo.tsx'

/** Con el foco puesto pero sin correr la hoja: arriba dice quién ganó. */
const enfocar = (el: HTMLElement | null): void => el?.focus({ preventScroll: true })

export function Final({ vista: v }: { vista: Vista }): ReactNode {
  const enLinea = usarJuego((j) => j.enLinea), sala = usarSala((x) => x.sala)
  const r = v.resultado!, g = v.jugadores[r.ganador]!, c = CASAS[g.casa], equipos = v.opciones.equipos, ganan = equipoDe(v, g.id)
  const motivo = {
    objetivo: equipos ? '' : `Cumplió su objetivo secreto: ${objetivo(g.objetivo!, v.jugadores.length).titulo}.`,
    dominio: equipos ? `Juntaron ${dominioDe(v, g.id)} países.` : `Llegó a ${cuantosTiene(v, g.id)} países.`,
    ultimo_en_pie: equipos ? 'Dejaron afuera al otro equipo.' : 'No quedó nadie más en pie.',
    puntos: equipos ? `Sumaron ${ganan.reduce((s, id) => s + puntosDe(v, id), 0)} puntos al cierre de la última ronda.` : `Sumó ${puntosDe(v, g.id)} puntos al cierre de la última ronda.`,
  }[r.motivo]
  // Se repasa la partida ronda por ronda, del reparto al final.
  const pasos = [...v.resumen.dominio, v.jugadores.map((j) => cuantosTiene(v, j.id))]
  const [paso, setPaso] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? pasos.length - 1 : 0))
  const falta = paso < pasos.length - 1
  useEffect(() => {
    if (!falta) return
    const t = setTimeout(() => setPaso(paso + 1), paso ? Math.max(150, Math.min(420, 4200 / pasos.length)) : 900)
    return () => clearTimeout(t)
  }, [paso, falta])
  const tope = Math.max(...pasos.flat())
  const filas = [...v.jugadores].sort((a, b) => Number(ganan.includes(b.id)) - Number(ganan.includes(a.id)) || puntosDe(v, b.id) - puntosDe(v, a.id))
  return (
    <div className="velo" style={{ '--casa': c.color, '--sobre': c.sobre } as CSSProperties}>
      <section className="papel cartel final" role="dialog" aria-modal="true" aria-labelledby="titulo-final">
        {equipos ? <span className="pareja">{ganan.map((id) => { const q = CASAS[v.jugadores[id]!.casa]; return <span key={id} style={{ '--casa': q.color, '--sobre': q.sobre } as CSSProperties}><Escudo casa={v.jugadores[id]!.casa} equipo={v.jugadores[id]!.equipo} className="grande" /></span> })}</span> : <Escudo casa={g.casa} className="grande" />}
        <h2 id="titulo-final">{equipos ? `Ganaron ${juntos(ganan.map((id) => nombreCorto(v.jugadores[id]!.nombre)))}` : `Ganó ${g.nombre}`}</h2>
        <p>{motivo} Fueron {v.ronda} {v.ronda === 1 ? 'ronda' : 'rondas'}.</p>
        <table>
          <thead><tr><th scope="col">Jugador</th><th scope="col">{falta ? (paso ? `Países, ronda ${paso}` : 'Al empezar') : 'Países al final'}</th><th scope="col">{equipos ? 'Equipo' : 'Objetivo secreto'}</th></tr></thead>
          <tbody>
            {filas.map((j) => {
              const o = equipos ? null : objetivo(j.objetivo!, v.jugadores.length), k = CASAS[j.casa]
              const listo = o && avanceObjetivo(v, j.id, o).every((a) => a.actual >= a.meta)
              return (
                <tr key={j.id} style={{ '--casa': k.color, '--sobre': k.sobre } as CSSProperties}>
                  <th scope="row"><span className="sello"><Emblema casa={j.casa} /></span>{j.nombre}</th><td className="dominado"><b>{pasos[paso]![j.id]}</b><i style={{ transform: `scaleX(${pasos[paso]![j.id]! / tope})` }} /></td><td>{o ? `${o.titulo}${listo ? ' (cumplido)' : ''}` : METALES[j.equipo!]}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {enLinea && sala && sala.yo !== 0 && <p className="aclaracion">La revancha la empieza {sala.lugares[0]!.nombre}.</p>}
        <div className="botones">{(!enLinea || sala?.yo === 0) && <button type="button" className="boton principal" ref={enfocar} onClick={revancha}>Revancha</button>}<button type="button" className="boton" onClick={irAlInicio}>Volver al inicio</button></div>
      </section>
    </div>
  )
}
