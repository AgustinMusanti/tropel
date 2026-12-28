import type { Casa } from '@vendaval/engine'
import type { ReactNode } from 'react'

const FORMA = 'M4 4.500C10 6 15 5.500 20 3 25 5.500 30 6 36 4.500V22C36 32.500 29 39.500 20 44 11 39.500 4 32.500 4 22z'
/** Por dónde se parte: los dos pedazos comparten la misma grieta. */
const GRIETA = 'L21 9 16.500 17 23 24 18 32 21.500 38 19 48'

/** El escudo de una casa: su color y su emblema. Partido, para quien quedó afuera. El color sale de `--casa` y `--sobre`. */
export function Escudo({ casa, partido = false, className = '' }: { casa: Casa; partido?: boolean; className?: string }): ReactNode {
  const entero = (
    <>
      <path d={FORMA} className="canto" />
      <path d={FORMA} className="campo" />
      <path d="M20 3C25 5.500 30 6 36 4.500V22C36 32.500 29 39.500 20 44z" className="media-sombra" />
      <use href={`#emblema-${casa}`} x="8.500" y="10" width="23" height="23" />
      <path d={FORMA} className="metal" />
    </>
  )
  return (
    <svg className={`escudo ${partido ? 'partido' : ''} ${className}`} viewBox="0 0 40 47" aria-hidden="true">
      {partido ? <><g transform="translate(-2 .5) rotate(-7 20 44)"><g clipPath="url(#escudo-izquierda)">{entero}</g></g><g transform="translate(2 1.500) rotate(8 20 44)"><g clipPath="url(#escudo-derecha)">{entero}</g></g></> : entero}
    </svg>
  )
}
export const DefsEscudo = (): ReactNode => (
  <>
    <clipPath id="escudo-izquierda"><path d={`M-4-4H18${GRIETA}H-4z`} /></clipPath>
    <clipPath id="escudo-derecha"><path d={`M44-4H18${GRIETA}H44z`} /></clipPath>
  </>
)
