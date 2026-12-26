import { NOMBRE_VIENTO, type Viento } from '@vendaval/engine'
import type { ReactNode } from 'react'

const EJES: Record<Viento, { ns: boolean; eo: boolean; efecto: string }> = {
  calma: { ns: true, eo: true, efecto: 'Todas las rutas abiertas' },
  sudestada: { ns: true, eo: false, efecto: 'Solo rutas norte–sur' },
  pampero: { ns: false, eo: true, efecto: 'Solo rutas este–oeste' },
  popa: { ns: true, eo: true, efecto: 'Todo abierto, +1 si atacás por mar' },
  vendaval: { ns: false, eo: false, efecto: 'Todas las rutas cerradas' },
}

/** La rosa es el dato: las puntas entintadas son los ejes que hoy se pueden navegar. */
export function Rosa({ viento, chica = false }: { viento: Viento; chica?: boolean }): ReactNode {
  const { ns, eo } = EJES[viento]
  const punta = (giro: number, abierta: boolean): ReactNode => (
    <g transform={`rotate(${giro})`} className={abierta ? 'punta abierta' : 'punta'}>
      <path d="M0 -43 8 -9 0 0z" className="cara" /><path d="M0 -43-8 -9 0 0z" className="contracara" />
    </g>
  )
  return (
    <svg className={`rosa ${chica ? 'chica' : ''}`} viewBox="-60 -60 120 120" aria-hidden="true">
      {!chica && (
        <>
          <circle r="47" className="aro" /><circle r="51.500" className="aro graduado" />
          <g className="menores">{[45, 135, 225, 315].map((g) => <path key={g} d="M0 -27 4.500 -5 0 0-4.500 -5z" transform={`rotate(${g})`} />)}</g>
        </>
      )}
      {punta(0, ns)}{punta(180, ns)}{punta(90, eo)}{punta(270, eo)}
      {viento === 'vendaval' && <path d="M-19 5C-20 -14 8 -22 17 -6S6 19 -3 11-2 -5 5 0" className="remolino" />}
    </svg>
  )
}

export function PanelViento({ viento, pronostico, ronda }: { viento: Viento; pronostico: Viento; ronda: number }): ReactNode {
  return (
    <section className="papel panel-viento" aria-label={`Ronda ${ronda}. Viento: ${NOMBRE_VIENTO[viento]}. ${EJES[viento].efecto}. Próxima ronda: ${NOMBRE_VIENTO[pronostico]}, ${EJES[pronostico].efecto}.`}>
      <Rosa viento={viento} />
      <div className="viento-hoy">
        <h2>{NOMBRE_VIENTO[viento]}</h2>
        <p>{EJES[viento].efecto}</p>
      </div>
      <div className="viento-luego">
        <Rosa viento={pronostico} chica />
        <p><span>Ronda {ronda + 1}</span> <strong>{NOMBRE_VIENTO[pronostico]}</strong></p>
      </div>
    </section>
  )
}
