import { nombreCorto, CONFIG, dominioDe, equipoDe, type Tablero, type Vista } from '@vendaval/engine'
import type { ReactNode } from 'react'

/** Los dos equipos se nombran por el metal que comparten sus escudos. */
export const METALES = ['Cobre', 'Plata'] as const
const y = new Intl.ListFormat('es')
export const juntos = (nombres: readonly string[]): string => y.format(nombres)

/** Cómo se juega: se elige al crear la partida, antes que cualquier otra opción. */
export function Modo({ equipos, sobran = false, alCambiar }: { equipos: boolean; sobran?: boolean; alCambiar: (equipos: boolean) => void }): ReactNode {
  return (
    <fieldset className="tiempos modo">
      <legend>Modo</legend>
      <label><input type="radio" name="modo" checked={!equipos} onChange={() => alCambiar(false)} /><span>Todos contra todos</span></label>
      <label><input type="radio" name="modo" checked={equipos} disabled={sobran} onChange={() => alCambiar(true)} /><span>2 contra 2</span></label>
      {equipos ? <p className="aclaracion">Gana el equipo que junte {CONFIG.equipos.dominio} países o deje afuera al otro.</p> : sobran && <p className="aclaracion">2 contra 2 es para cuatro: primero sacá a alguien.</p>}
    </fieldset>
  )
}

export const TituloEquipo = ({ cual }: { cual: number }): ReactNode => <h3 className="titulo-equipo" data-equipo={cual}><i aria-hidden="true" />Equipo {METALES[cual]}</h3>

/** Quiénes son y cuántos países juntan. En equipos es lo único que cuenta para ganar, y lo ve todo el mundo. */
export const equiposDe = (t: Tablero): { equipo: number; ids: number[]; nombres: string[]; paises: number }[] => [0, 1].map((equipo) => {
  const ids = equipoDe(t, t.jugadores.find((j) => j.equipo === equipo)!.id)
  return { equipo, ids, nombres: ids.map((id) => nombreCorto(t.jugadores[id]!.nombre)), paises: dominioDe(t, ids[0]!) }
})

/** El marcador de los dos equipos, primero el propio. */
export function Marcador({ vista: v }: { vista: Vista }): ReactNode {
  const mio = v.yo === null ? 0 : v.jugadores[v.yo]!.equipo, meta = CONFIG.equipos.dominio
  return equiposDe(v).sort((a, b) => Number(b.equipo === mio) - Number(a.equipo === mio)).map((e) => (
    <span key={e.equipo} className="condicion equipo" data-equipo={e.equipo}>
      <span className="casilla" />
      <span className="que">{juntos(e.ids.map((id) => (id === v.yo ? 'vos' : nombreCorto(v.jugadores[id]!.nombre))).sort((a, b) => Number(b === 'vos') - Number(a === 'vos'))).replace(/^vos/, 'Vos')}</span>
      <span className="cuenta">{e.paises}/{meta}</span>
    </span>
  ))
}
