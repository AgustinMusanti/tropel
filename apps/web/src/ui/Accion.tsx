import { condicionesDe, nombre, nombreDueno, pronosticoAtaque, type Fase, type Vista } from '@vendaval/engine'
import { useState, type ReactNode } from 'react'
import { Icono } from '../iconos.tsx'

const FASES: [Fase, string][] = [['refuerzos', 'Refuerzos'], ['ataque', 'Ataque'], ['reagrupar', 'Reagrupar']]

export function Fases({ fase }: { fase: Fase }): ReactNode {
  const i = FASES.findIndex(([f]) => f === fase)
  return (
    <ol className="fases" aria-label="Fases del turno">
      {FASES.map(([f, n], k) => (
        <li key={f} className={k === i ? 'actual' : k < i ? 'hecha' : ''} aria-current={k === i ? 'step' : undefined}>
          {k < i && <Icono de="listo" />}{n}
        </li>
      ))}
    </ol>
  )
}

export function PanelAccion({ vista, desde, hacia }: { vista: Vista; desde: string | null; hacia: string | null }): ReactNode {
  const [freno, setFreno] = useState(1)
  const activo = vista.jugadores[vista.orden[vista.puesto]!]!
  const hay = desde && hacia
  const maximo = desde ? vista.territorios[desde]!.tropas - 1 : 1
  const queda = Math.min(freno, maximo)
  return (
    <section className="papel panel-accion" aria-label="Tu jugada">
      <Fases fase={vista.fase} />
      {hay ? <Ataque vista={vista} desde={desde} hacia={hacia} queda={queda} maximo={maximo} alFrenar={setFreno} /> : (
        <p className="indicacion">
          {desde ? `Elegí a quién atacar desde ${nombre(desde)}.` : `${activo.nombre}, elegí un territorio tuyo con 2 tropas o más.`}
        </p>
      )}
      <div className="botones">
        {hay && <button type="button" className="boton principal">A fondo</button>}
        {hay && <button type="button" className="boton">Un asalto</button>}
        <button type="button" className="boton callado">Terminar ataque</button>
      </div>
    </section>
  )
}

function Ataque({ vista, desde, hacia, queda, maximo, alFrenar }: {
  vista: Vista; desde: string; hacia: string; queda: number; maximo: number; alFrenar: (n: number) => void
}): ReactNode {
  const p = pronosticoAtaque(vista, desde, hacia, queda, true)
  const c = condicionesDe(vista, desde, hacia)
  const notas = [
    c.popa && 'Viento de popa: sumás 1 a tu dado más alto.',
    c.comandanteDefiende && 'Lo defiende un comandante: suma 1 en el primer asalto.',
    c.muralla && 'Tiene muralla: tira un dado más.',
    vista.jugadores[vista.territorios[desde]!.dueno]!.comandante.territorio === desde && 'Con tu comandante podés volver a tirar un dado.',
  ].filter((x): x is string => typeof x === 'string')
  const pct = p > 0.995 && p < 1 ? 99 : p < 0.005 && p > 0 ? 1 : Math.round(p * 100)
  return (
    <div className="ataque">
      <div className="duelo">
        <p className="bando"><strong>{nombre(desde)}</strong><span>{vista.territorios[desde]!.tropas} tropas</span></p>
        <Icono de="flecha" />
        <p className="bando"><strong>{nombre(hacia)}</strong><span>{vista.territorios[hacia]!.tropas} de {nombreDueno(vista, vista.territorios[hacia]!.dueno)}</span></p>
      </div>
      <p className="chance"><strong>{pct} %</strong><span>de conquistar</span></p>
      <div className="freno">
        <span id="freno">Frenar si me quedan</span>
        <button type="button" onClick={() => alFrenar(Math.max(1, queda - 1))} disabled={queda <= 1} aria-label="Una menos"><Icono de="menos" /></button>
        <output aria-labelledby="freno">{queda}</output>
        <button type="button" onClick={() => alFrenar(Math.min(maximo, queda + 1))} disabled={queda >= maximo} aria-label="Una más"><Icono de="mas" /></button>
      </div>
      {notas.length > 0 && <p className="notas">{notas.join(' ')}</p>}
    </div>
  )
}
