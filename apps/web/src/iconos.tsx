import type { Simbolo, Tactica } from '@vendaval/engine'
import type { ReactNode } from 'react'

const TRAZOS = {
  // Tácticas
  niebla: <path d="M3 8c3-2.500 5 2 9 0s6-1.500 9 0M3 13c3-2.500 5 2 9 0s6-1.500 9 0M6 18c2.500-1.800 4 1.500 6.500 0s3.500-1.200 5.500 0" />,
  paso_secreto: <><path d="M4 19c1-7 5-3 8-7s3-6 8-7" strokeDasharray="3 3.400" /><path d="M15.500 4 20 5l-2 4.200" /></>,
  leva: <><path d="M6 21V4M6 5c4-2.500 6 2 12-.5v8c-6 2.500-8-2-12 .5" /><path d="M13 17h6M16 14v6" /></>,
  doble_marcha: <><path d="M4 7l5 5-5 5M12 7l5 5-5 5" /></>,
  sabotaje: <><path d="M4 20 14 10M9 21l-6-6" /><path d="M14 10l3.500-6.500L20.500 7z" /></>,
  espia: <><path d="M2.500 12c5-7.300 14-7.300 19 0-5 7.300-14 7.300-19 0z" /><circle cx="12" cy="12" r="2.600" /></>,
  moral_alta: <><path d="M12 3v11M7.500 7.500 12 3l4.500 4.500" /><path d="M4 14c2 5 14 5 16 0" /></>,
  muralla: <path d="M3 20V6h4v3h3V6h4v3h3V6h4v14zM3 14.500h18M9 14.500V20M15 14.500V20" />,
  // Obras
  catapulta: <><path d="M2.500 17.500h19M8 17.500l5-9 5 9M15 13 5 8" /><circle cx="4.500" cy="5.500" r="2.300" fill="currentColor" /><circle cx="6.500" cy="19.500" r="2" /><circle cx="17.500" cy="19.500" r="2" /></>,
  castillo: <path d="M3 21V7h3v2.500h2.500V7h7v2.500H18V7h3v14zM9.500 21v-4.500a2.500 2.500 0 0 1 5 0V21M12 7V2.500l4 1.500-4 1.500" />,
  // Símbolos
  faro: <><path d="M9 21l1.200-12h3.600L15 21zM9.500 9V5.500h5V9M12 5.500V3" /><path d="M6.500 7 3 5.500M17.500 7 21 5.500" /></>,
  ancla: <><circle cx="12" cy="5" r="2" /><path d="M12 7v13.500M8 10.500h8M4 13.500c.5 4.500 4 7 8 7s7.500-2.500 8-7" /></>,
  brujula: <><circle cx="12" cy="12" r="9" /><path d="m15.500 8.500-2 5-5 2 2-5z" /></>,
  // Terreno
  despejado: <><circle cx="12" cy="12" r="4.200" /><path d="M12 2.500v2.800M12 18.700v2.800M2.500 12h2.800M18.700 12h2.800M5.300 5.300l2 2M16.700 16.700l2 2M18.700 5.300l-2 2M7.300 16.700l-2 2" /></>,
  nieve: <path d="M12 2.500v19M3.800 7.200l16.400 9.600M20.200 7.200 3.800 16.800M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500M4 11l3.300-1.800L6.800 5.500M20 13l-3.300 1.800.5 3.700M20 11l-3.300-1.800.5-3.700M4 13l3.300 1.800-.5 3.700" />,
  barro: <><path d="M8 3.500h7v8.500c0 1.500 5 1.500 5 4.500H8z" /><path d="M8 7.500h7M2.500 20c2-1.500 3.500 1 5.500 0s3.500-1 5.500 0 4 1 8 0" /></>,
  arena: <path d="M3 7.500h12.500a2.800 2.800 0 1 0-2.700-3.500M3 12h16.500M5 16.500h9.500a2.500 2.500 0 1 1-2.400 3.200M2.500 16.500h.01" />,
  mar_bravo: <path d="M2.500 15C5 6.500 13 3 17.500 9c-3-1.200-5.500.3-5.500 2.700 0 2.300 4 3.300 9.500 3.300M2.500 20c2.500-2 4.500.8 7 0s4.500-1.500 6.500 0 4 .8 5.500 0" />,
  cosecha: <path d="M12 21.500V8M12 12c-4 0-5.500-2.500-5.500-5 3.500 0 5.500 1.800 5.500 5zM12 12c4 0 5.500-2.500 5.500-5-3.500 0-5.500 1.800-5.500 5zM12 18c-4 0-5.500-2.500-5.500-5 3.500 0 5.500 1.800 5.500 5zM12 18c4 0 5.500-2.500 5.500-5-3.500 0-5.500 1.800-5.500 5zM12 7.500c-2-2-2-3.500 0-5.500 2 2 2 3.500 0 5.500z" />,
  // Controles
  mas: <path d="M12 5v14M5 12h14" />,
  menos: <path d="M5 12h14" />,
  encuadrar: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  completa: <path d="M4 10V4h6M20 14v6h-6M4 4l6.500 6.500M20 20l-6.500-6.500" />,
  achicar: <path d="M10.500 4.500v6h-6M13.500 19.500v-6h6M10.500 10.500 4 4M13.500 13.500 20 20" />,
  plegar: <path d="M4 4.500h16v15H4zM10 4.500v15M17 9l-3 3 3 3" />,
  desplegar: <path d="M4 4.500h16v15H4zM10 4.500v15M14 9l3 3-3 3" />,
  cartas: <><path d="M9 5.500 17.500 4 20 17.500 11.500 19z" /><path d="M7 7.500 4 8.500 7.500 21l5-1.300" /></>,
  objetivo: <><circle cx="12" cy="12" r="8.500" /><circle cx="12" cy="12" r="3.500" /><path d="M12 1.500v4M12 18.500v4M1.500 12h4M18.500 12h4" /></>,
  registro: <path d="M5 4h14v16H5zM8.500 8.500h7M8.500 12h7M8.500 15.500h4" />,
  comandante: <path d="M6 22V3l13 4.500L6 12" />,
  tropas: <path d="M12 3a4 4 0 0 1 2.300 7.300c2.700.9 4.200 3.700 4.200 8.200V20h-13v-1.500c0-4.500 1.500-7.300 4.200-8.200A4 4 0 0 1 12 3z" />,
  listo: <path d="m5 12.500 4.500 4.500L19 7" />,
  cambiar: <path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4" />,
  flecha: <path d="M4 12h15M13.500 6.500 19 12l-5.500 5.500" />,
  reglas: <><path d="M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400" /><path d="M12 18h.01" strokeWidth="3" /></>,
  silencio: <path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5" />,
  opciones: <><path d="M4 7h9M18 7h2M4 17h3M12 17h8" /><circle cx="15.500" cy="7" r="2.300" /><circle cx="9.500" cy="17" r="2.300" /></>,
  cerrar: <path d="M6 6l12 12M18 6 6 18" />,
  sonido: <path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />,
} satisfies Record<Tactica | Simbolo | string, ReactNode>
export type NombreIcono = keyof typeof TRAZOS

export const Icono = ({ de, className = 'icono' }: { de: NombreIcono; className?: string }): ReactNode => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round">
    {TRAZOS[de]}
  </svg>
)

/** Los símbolos de las cartas también hacen falta fuera de React. */
export const DefsSimbolos = (): ReactNode => <>{(['faro', 'ancla', 'brujula'] as const).map((s) => (
  <symbol key={s} id={`simbolo-${s}`} viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round">{TRAZOS[s]}</g></symbol>
))}
  <symbol id="dorso" viewBox="0 0 40 56">
    <rect x="4" y="4" width="32" height="48" rx="2" fill="none" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="20" cy="28" r="10.5" fill="none" stroke="currentColor" strokeWidth="1" />
    <path d="M20 12l3.4 12.600L36 28l-12.600 3.400L20 44l-3.400-12.600L4 28l12.600-3.400z" fill="currentColor" />
  </symbol>
</>
