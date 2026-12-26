import { CONFIG, INFO_TACTICA, avanceObjetivo, objetivo, textoCondicion, type Carta, type Vista } from '@vendaval/engine'
import { useState, type ReactNode } from 'react'
import { Icono } from '../iconos.tsx'
import { comparten, turnoDe } from '../juego.ts'

const SIMBOLO = { faro: 'Faro', ancla: 'Ancla', brujula: 'Brújula', comodin: 'Comodín' } as const

export function CaraNaipe({ carta, tacticas }: { carta: Carta; tacticas: boolean }): ReactNode {
  if (!tacticas) return <><Icono de={carta.simbolo} className="figura" /><strong>{SIMBOLO[carta.simbolo]}</strong></>
  const t = INFO_TACTICA[carta.tactica]
  return <><span className="simbolo" title={SIMBOLO[carta.simbolo]}><Icono de={carta.simbolo} /></span><Icono de={carta.tactica} className="figura" /><strong>{t.nombre}</strong><span>{t.texto}</span></>
}

/** Cartas y objetivo. Si el dispositivo se comparte, se ven solo mientras se mantiene apretado. */
export function Secretos({ vista, alUsarCartas }: { vista: Vista; alUsarCartas: () => void }): ReactNode {
  const [ver, setVer] = useState(false)
  const j = vista.yo === null ? null : vista.jugadores[vista.yo]!
  if (!j?.mano || !j.objetivo) return null
  const o = objetivo(j.objetivo, vista.jugadores.length), sostener = comparten(vista), tacticas = vista.opciones.tacticas
  const usar = turnoDe(vista) === j.id && j.mano.length > 0 && !vista.turno.pendiente
    && ((tacticas && vista.fase !== 'eleccion' && vista.fase !== 'ubicacion' && vista.fase !== 'fin') || (vista.fase === 'descarte' && j.mano.length > CONFIG.manoMaxima))
  const reparto = vista.fase === 'eleccion'
  const tecla = (abre: boolean) => (ev: React.KeyboardEvent) => { if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); if (!ev.repeat) setVer(abre) } }
  const gestos = sostener ? {
    onPointerDown: (ev: React.PointerEvent<HTMLButtonElement>) => { ev.currentTarget.setPointerCapture(ev.pointerId); setVer(true) },
    onPointerUp: () => setVer(false), onPointerCancel: () => setVer(false), onBlur: () => setVer(false),
    onKeyDown: tecla(true), onKeyUp: tecla(false), onContextMenu: (ev: React.MouseEvent) => ev.preventDefault(),
  } : { onClick: () => setVer(!ver) }
  return (
    <section className="secretos" aria-label="Tus cartas y tu objetivo">
      {ver && (
        <div className="papel a-la-vista" onClick={() => setVer(false)}>
          <div className="objetivo">
            <h2>{o.titulo}</h2>
            <ul>
              {avanceObjetivo(vista, j.id, o).map((a) => {
                const t = textoCondicion(a.condicion)
                return <li key={t} className={a.actual >= a.meta ? 'cumplida' : ''}><span>{t[0]!.toUpperCase() + t.slice(1)}</span><b>{Math.min(a.actual, a.meta)}/{a.meta}</b></li>
              })}
            </ul>
          </div>
          {j.mano.length > 0 && <ul className={`mano ${tacticas ? 'con-tacticas' : ''}`}>{j.mano.map((c) => <li key={c.id} className={`naipe ${tacticas ? '' : 'simple'}`}><CaraNaipe carta={c} tacticas={tacticas} /></li>)}</ul>}
          {!reparto && <p className="aclaracion">{j.mano.length === 0 ? 'Todavía no tenés cartas: robás una por turno si conquistás.' : 'Tres iguales o tres distintas se canjean por tropas.'}{!sostener && ' Tocá acá para tapar.'}</p>}
        </div>
      )}
      <button type="button" className="boton espiar" aria-pressed={ver} {...gestos}>
        <Icono de="cartas" /><span>{reparto ? sostener ? `Objetivo de ${j.nombre}` : 'Tu objetivo' : 'Cartas y objetivo'}<small>{sostener ? 'Mantené apretado' : ver ? 'Tocá para tapar' : 'Tocá para ver'}</small></span>
      </button>
      {usar && <button type="button" className="boton usar" onClick={() => { setVer(false); alUsarCartas() }}>Usar cartas</button>}
    </section>
  )
}
