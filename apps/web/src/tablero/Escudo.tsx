import type { Casa } from '@vendaval/engine'
import type { ReactNode } from 'react'

const FORMA = 'M4 4.500C10 6 15 5.500 20 3 25 5.500 30 6 36 4.500V22C36 32.500 29 39.500 20 44 11 39.500 4 32.500 4 22z'
/** Por dónde se parte: los dos pedazos comparten la misma grieta. */
const GRIETA = 'L21 9 16.500 17 23 24 18 32 21.500 38 19 48'

/** El escudo de una casa: su color y su emblema. Partido, para quien quedó afuera. En equipos, los compañeros comparten el metal del borde. El color sale de `--casa` y `--sobre`. */
export function Escudo({ casa, partido = false, equipo = null, className = '' }: { casa: Casa; partido?: boolean; equipo?: number | null; className?: string }): ReactNode {
  const entero = (
    <>
      <path d={FORMA} className="canto" />
      <path d={FORMA} className="campo" />
      <path d={FORMA} fill="url(#esmalte-hondo)" />
      <use href={`#emblema-${casa}`} x="8.500" y="10" width="23" height="23" />
      <path d="M7 8C12 8.800 16 8 20 6 24 8 28 8.800 33 8V15C24 14 13 17 7 24z" fill="url(#esmalte-luz)" />
      <path d={FORMA} className="metal" />
      {equipo !== null && <path d={FORMA} className="remaches" />}
      <path d={FORMA} className="filo" />
    </>
  )
  return (
    <svg className={`escudo ${partido ? 'partido' : ''} ${className}`} viewBox="0 0 40 47" data-equipo={equipo ?? undefined} aria-hidden="true">
      {partido ? <><g transform="translate(-2 .5) rotate(-7 20 44)"><g clipPath="url(#escudo-izquierda)">{entero}</g></g><g transform="translate(2 1.500) rotate(8 20 44)"><g clipPath="url(#escudo-derecha)">{entero}</g></g></> : entero}
    </svg>
  )
}
export const DefsEscudo = (): ReactNode => (
  <>
    <linearGradient id="canto-acero" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f4f5f4" /><stop offset="0.35" stopColor="#a9adb0" /><stop offset="0.7" stopColor="#63666a" /><stop offset="1" stopColor="#34363a" /></linearGradient>
    <linearGradient id="canto-oxido" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#b9774a" /><stop offset="0.5" stopColor="#7a4426" /><stop offset="1" stopColor="#3b2014" /></linearGradient>
    <linearGradient id="esmalte-luz" x1="0" y1="0" x2="0.3" y2="1"><stop stopColor="#fff" stopOpacity="0.62" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
    <radialGradient id="esmalte-hondo" cx="0.36" cy="0.3" r="0.85"><stop offset="0.45" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.42" /></radialGradient>
    <clipPath id="escudo-izquierda"><path d={`M-4-4H18${GRIETA}H-4z`} /></clipPath>
    <clipPath id="escudo-derecha"><path d={`M44-4H18${GRIETA}H44z`} /></clipPath>
  </>
)
