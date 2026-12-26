import type { Casa } from '@vendaval/engine'
import type { ReactNode } from 'react'

/** Color de cada casa y la tinta que se lee encima. Verificados para protanopía, deuteranopía y tritanopía. */
export const CASAS: Record<Casa, { nombre: string; color: string; sobre: string }> = {
  petrel: { nombre: 'Petrel', color: '#2f62b5', sobre: '#f4f4e8' },
  anzuelo: { nombre: 'Anzuelo', color: '#c93a20', sobre: '#f4f4e8' },
  nacar: { nombre: 'Nácar', color: '#c3a3ea', sobre: '#10282f' },
  brasa: { nombre: 'Brasa', color: '#f3b52f', sobre: '#10282f' },
  junco: { nombre: 'Junco', color: '#7cc49a', sobre: '#10282f' },
  nudo: { nombre: 'Nudo', color: '#4b3530', sobre: '#f4f4e8' },
}
export const PAPEL = '#ece8d2'

/** Emblemas de trazo único, en una grilla de 24. Se usan con <use href="#emblema-…">. */
const EMBLEMAS: Record<Casa, ReactNode> = {
  petrel: <path d="M2 9.500c4-2.600 7.300-1.500 10 3.200 2.700-4.700 6-5.800 10-3.200-3.700.4-6.200 2.400-7.600 6.200L12 19l-2.400-3.300C8.200 11.900 5.700 9.900 2 9.500z" fill="currentColor" stroke="none" />,
  anzuelo: <><circle cx="15" cy="4.500" r="2" /><path d="M15 6.500v9a5 5 0 0 1-10 0v-2.500l3.200 2.600" /></>,
  nacar: <><path d="M12 20 3.500 11.500a8.700 8.700 0 0 1 17 0z" /><path d="M12 20 8.500 5.500M12 20l3.500-14.500M12 20V4.500" /><path d="M9.500 20.500h5" /></>,
  brasa: <path d="M12 2.500c.6 4 5.800 6 5.800 11.300A5.900 5.900 0 0 1 12 20.500a5.900 5.900 0 0 1-5.800-6.700c0-2 1-3.300 2.200-4.300.2 1.700.9 2.600 1.900 3C10 8.700 10.200 5.300 12 2.500z" fill="currentColor" stroke="none" />,
  junco: <><path d="M12 21V8M7 21c0-5-.6-7.500-2.500-10M17 21c0-5 .6-7.500 2.500-10" /><path d="M12 8V3M4.500 11 3.200 7M19.500 11l1.300-4" strokeWidth="4" /></>,
  nudo: <path d="M2.500 17c5 0 6-10 11-10a4.200 4.200 0 0 1 0 8.500C8.500 15.500 7.500 7 2.500 7M13 7.200c3.500-.7 5.500.3 8.500.3M13.500 15.500c3 .8 5 1.500 8 1.500" />,
}
export const DefsEmblemas = (): ReactNode =>
  (Object.keys(EMBLEMAS) as Casa[]).map((c) => (
    <symbol key={c} id={`emblema-${c}`} viewBox="0 0 24 24">
      <g fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round">{EMBLEMAS[c]}</g>
    </symbol>
  ))
export const Emblema = ({ casa, className }: { casa: Casa; className?: string }): ReactNode => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><use href={`#emblema-${casa}`} /></svg>
)

/**
 * Tramas de grabado: el sistema heráldico para "escribir" colores en blanco y negro.
 * Azul horizontal, rojo vertical, oro puntos, verde diagonal, púrpura diagonal opuesta, negro cruzado.
 */
export const DefsTramas = (): ReactNode => (
  <>
    <pattern id="trama-petrel" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 3.500h7" /></pattern>
    <pattern id="trama-anzuelo" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M3.500 0v7" /></pattern>
    <pattern id="trama-brasa" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M2.200 2.200h.01M6.700 6.700h.01" strokeWidth="2.400" strokeLinecap="round" /></pattern>
    <pattern id="trama-junco" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 3.500h7" /></pattern>
    <pattern id="trama-nacar" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 3.500h7" /></pattern>
    <pattern id="trama-nudo" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 4h8M4 0v8" /></pattern>
  </>
)
