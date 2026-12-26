import { INFO_TACTICA, avanceObjetivo, jugadorActivo, objetivo, textoCondicion, type Carta, type Vista } from '@vendaval/engine'
import { useState, type ReactNode } from 'react'
import { Icono } from '../iconos.tsx'

const SIMBOLO = { faro: 'Faro', ancla: 'Ancla', brujula: 'Brújula', comodin: 'Comodín' } as const

function Naipe({ carta, tacticas }: { carta: Carta; tacticas: boolean }): ReactNode {
  if (!tacticas) return <li className="naipe simple"><Icono de={carta.simbolo} className="figura" /><strong>{SIMBOLO[carta.simbolo]}</strong></li>
  const t = INFO_TACTICA[carta.tactica]
  return (
    <li className="naipe">
      <span className="simbolo" title={SIMBOLO[carta.simbolo]}><Icono de={carta.simbolo} /></span>
      <Icono de={carta.tactica} className="figura" /><strong>{t.nombre}</strong><p>{t.texto}</p>
    </li>
  )
}

/** Cartas y objetivo. Se ven solo mientras se mantiene apretado: el dispositivo se comparte. */
export function Secretos({ vista }: { vista: Vista }): ReactNode {
  const [ver, setVer] = useState(false)
  const j = vista.jugadores[jugadorActivo(vista)]!
  if (!j.mano || !j.objetivo) return null
  const o = objetivo(j.objetivo, vista.jugadores.length)
  const tecla = (abre: boolean) => (ev: React.KeyboardEvent) => { if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); setVer(abre) } }
  return (
    <section className="secretos" aria-label="Tus cartas y tu objetivo">
      {ver && (
        <div className="papel a-la-vista">
          <div className="objetivo">
            <h2>{o.titulo}</h2>
            <ul>
              {avanceObjetivo(vista, j.id, o).map((a) => {
                const t = textoCondicion(a.condicion)
                return <li key={t} className={a.actual >= a.meta ? 'cumplida' : ''}><span>{t[0]!.toUpperCase() + t.slice(1)}</span><b>{Math.min(a.actual, a.meta)}/{a.meta}</b></li>
              })}
            </ul>
          </div>
          {j.mano.length > 0 && <ul className={`mano ${vista.opciones.tacticas ? 'con-tacticas' : ''}`}>{j.mano.map((c) => <Naipe key={c.id} carta={c} tacticas={vista.opciones.tacticas} />)}</ul>}
          <p className="aclaracion">{j.mano.length === 0 ? 'Todavía no tenés cartas: robás una por turno si conquistás.' : 'Tres iguales o tres distintas se canjean por tropas.'}</p>
        </div>
      )}
      <button
        type="button" className="boton espiar" aria-pressed={ver}
        onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); setVer(true) }}
        onPointerUp={() => setVer(false)} onPointerCancel={() => setVer(false)} onBlur={() => setVer(false)}
        onKeyDown={tecla(true)} onKeyUp={tecla(false)} onContextMenu={(ev) => ev.preventDefault()}
      >
        <Icono de="cartas" /><span>Cartas y objetivo<small>Mantené apretado</small></span>
      </button>
    </section>
  )
}
