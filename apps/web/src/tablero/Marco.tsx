import { memo, type ReactNode } from 'react'

const PIEZAS = ['viga', 'lado izquierdo', 'lado derecho', 'base', 'fleje arriba', 'fleje izquierdo', 'fleje derecho', 'fleje abajo', 'esquina e00', 'esquina e10', 'esquina e01', 'esquina e11']

/** El marco del tablero: tablones y herrajes. Está quieto y no recibe toques. Las texturas salen de `texturas.ts`. */
export const Marco = memo(function Marco(): ReactNode {
  return <div className="tablero" aria-hidden="true">{PIEZAS.map((c) => <i key={c} className={c} />)}</div>
})
