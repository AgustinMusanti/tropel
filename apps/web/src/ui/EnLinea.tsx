import type { Vista } from '@vendaval/engine'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { sonar, vibrar } from '../animacion/sonido.ts'
import { turnoDe, usarJuego } from '../juego.ts'
import { enSala, usarSala } from '../sala.ts'

/** Avisa que empezó el turno propio. No tapa nada: se va solo y los toques lo atraviesan. */
export function TeToca({ vista: v }: { vista: Vista }): ReactNode {
  const animando = usarJuego((j) => j.animando), mio = v.fase !== 'fin' && turnoDe(v) === v.yo
  const avisado = useRef(false), [ver, setVer] = useState(false)
  useEffect(() => {
    if (!mio) { avisado.current = false; setVer(false); return }
    if (animando || avisado.current) return
    avisado.current = true
    setVer(true)
    sonar('turno')
    vibrar(60)
  }, [mio, animando])
  useEffect(() => {
    if (!ver) return
    const t = setTimeout(() => setVer(false), 1700)
    return () => clearTimeout(t)
  }, [ver])
  return <div className="te-toca" role="status">{ver && <p>Te toca</p>}</div>
}

/** Quién falta. La partida lo espera; quien armó la sala puede poner un bot mientras tanto. */
export function Ausentes(): ReactNode {
  const { sala, conectado } = usarSala()
  if (!sala) return null
  if (!conectado) return <div className="ausentes"><p className="papel" role="status">Sin conexión. Volviendo a la partida…</p></div>
  return (
    <div className="ausentes" role="status">
      {sala.lugares.map((l, i) => l.control === 'humano' && !l.conectado && i !== sala.yo && (
        <div key={l.casa} className="papel">
          <p>{l.nombre} se desconectó, esperando…</p>
          {sala.yo === 0 && <button type="button" className="boton" onClick={() => enSala({ t: 'reemplazar', lugar: i })}>Que siga un bot</button>}
        </div>
      ))}
    </div>
  )
}
