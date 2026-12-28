import { memo, type ReactNode } from 'react'

const PLACA = 'M1.500 1.500H50L54 4.500C61 5 65 7.500 69 11 65 14.500 61 17 54 17.500L50 20.500H31C24 20.500 20.500 24 20.500 31V50L17.500 54C17 61 14.500 65 11 69 7.500 65 5 61 4.500 54L1.500 50z'
const REMACHES: [number, number, number][] = [[11, 11, 4.2], [31, 11, 2.6], [49, 11, 2.6], [11, 31, 2.6], [11, 49, 2.6]]
/** Los golpes del martillo. */
const GOLPES: [number, number, number][] = [[21, 7, 4], [40, 14, 4.500], [57, 10, 3], [7, 21, 4], [14, 40, 4.500], [17, 17, 3.500], [10, 58, 3]]

/** Herraje de una esquina. La placa se espeja; la luz viene siempre de arriba. */
function Esquina({ x, y }: { x: 0 | 1; y: 0 | 1 }): ReactNode {
  const enX = (v: number): number => (x ? 72 - v : v), enY = (v: number): number => (y ? 72 - v : v)
  return (
    <svg className="esquina" data-x={x} data-y={y} viewBox="0 0 72 72">
      <g transform={`translate(${x * 72} ${y * 72}) scale(${x ? -1 : 1} ${y ? -1 : 1})`}>
        <path d="M22 22C30 22 34 26 33 31 32 35 27 35 27 31.500" fill="none" stroke="#17130f" strokeWidth="4.600" strokeLinecap="round" />
        <path d="M22 22C30 22 34 26 33 31 32 35 27 35 27 31.500" fill="none" stroke="#7d776d" strokeWidth="2.200" strokeLinecap="round" />
        <path d={PLACA} fill="url(#hierro)" stroke="#120e0a" strokeWidth="1.800" strokeLinejoin="round" />
        {GOLPES.map(([a, b, r]) => <ellipse key={`${a}-${b}`} cx={a} cy={b} rx={r} ry={r * 0.7} fill="#b3ac9f" fillOpacity="0.28" />)}
        <path d="M4 48V4H48" fill="none" stroke="#a49b8b" strokeOpacity="0.45" strokeWidth="1" />
      </g>
      {REMACHES.map(([a, b, r]) => (
        <g key={`${a}-${b}`}>
          <circle cx={enX(a)} cy={enY(b) + 0.9} r={r + 0.8} fill="#0f0b08" />
          <circle cx={enX(a)} cy={enY(b)} r={r} fill="#989185" />
          <circle cx={enX(a) - r * 0.28} cy={enY(b) - r * 0.32} r={r * 0.42} fill="#e6dfcf" />
        </g>
      ))}
    </svg>
  )
}

/** El marco del tablero: guarda en los cuatro lados y herrajes. Está quieto y no recibe toques. */
export const Marco = memo(function Marco(): ReactNode {
  return (
    <div className="tablero" aria-hidden="true">
      <svg className="defs" width="0" height="0"><linearGradient id="hierro" x2="1" y2="1"><stop stopColor="#8f897e" /><stop offset="0.5" stopColor="#5f5a53" /><stop offset="1" stopColor="#3a3631" /></linearGradient></svg>
      <i className="guarda arriba" /><i className="guarda abajo" /><i className="guarda izquierda" /><i className="guarda derecha" />
      <Esquina x={0} y={0} /><Esquina x={1} y={0} /><Esquina x={0} y={1} /><Esquina x={1} y={1} />
    </div>
  )
})
