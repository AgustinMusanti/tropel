import type { Vista } from '@vendaval/engine'
import { useEffect, useState, type ReactNode } from 'react'
import { usarJuego } from '../juego.ts'
import { avisos, queda } from '../reloj.ts'

export const enMinutos = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** Lo que le queda al turno, al lado de quien juega. */
export function Reloj({ vista, jugador }: { vista: Vista; jugador: number }): ReactNode {
  const r = usarJuego((j) => (j.reloj?.jugador === jugador ? j.reloj : null)), [, repetir] = useState(0)
  useEffect(() => {
    if (r?.desde == null) return
    const t = setInterval(() => repetir((x) => x + 1), 250)
    return () => clearInterval(t)
  }, [r])
  if (!r || vista.fase === 'fin') return null
  const s = Math.ceil(queda(r) / 1000)
  return <span className={`reloj ${s <= avisos(vista).apura ? 'apura' : ''}`} role="timer" aria-label={`Quedan ${enMinutos(s)}`} title="Tiempo que queda del turno">{enMinutos(s)}</span>
}

/** "Se terminó el tiempo de Agus": para todos, y también por encima del traspaso. */
export function SeAcabo(): ReactNode {
  const cartel = usarJuego((j) => j.seAcabo)
  return <div className="ausentes se-acabo" role="status">{cartel && <p className="papel" key={cartel.n}>Se terminó el tiempo de {cartel.nombre}.</p>}</div>
}
