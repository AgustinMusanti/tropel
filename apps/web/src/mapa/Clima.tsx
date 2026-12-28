import { MAPA, type Terreno } from '@vendaval/engine'
import { memo, useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { enElAire, pintarTerreno } from './terreno.ts'

/** La condición de la ronda sobre el mapa. Se dibuja una vez por cambio; lo que se mueve son copos y rachas sueltos. */
export const Clima = memo(function Clima({ terreno }: { terreno: Terreno }): ReactNode {
  const lienzo = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (lienzo.current) pintarTerreno(lienzo.current, terreno) }, [terreno])
  if (terreno === 'despejado') return null
  return (
    <div className={`clima ${terreno}`} key={terreno} aria-hidden="true">
      <canvas ref={lienzo} style={{ width: MAPA.ancho, height: MAPA.alto }} />
      {enElAire(terreno).map(([x, y], i) => (
        <i key={i} style={{ left: x, top: y, '--tarde': `${-((i * 1.7) % 6)}s`, '--ritmo': `${5 + (i % 3)}s` } as CSSProperties}>
          {terreno === 'arena' && <svg viewBox="0 0 70 20" width="70" height="20"><path d="M2 7C16 1 28 12 42 6s18-3 26 0M14 15c10-4 20 3 32-1" /></svg>}
        </i>
      ))}
    </div>
  )
})
