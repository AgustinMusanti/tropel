import { avanceObjetivo, CONFIG, motivoNoBono, nombre, objetivo, textoCondicion, type Vista } from '@vendaval/engine'
import { useState, type ReactNode } from 'react'
import { Icono } from '../iconos.tsx'
import { comparten, turnoDe, usarJuego } from '../juego.ts'
import { CaraNaipe, claseNaipe } from './Naipe.tsx'

/** Cartas y objetivo. Si el dispositivo se comparte, se ven solo mientras se mantiene apretado. */
export function Secretos({ vista, alUsarCartas }: { vista: Vista; alUsarCartas: () => void }): ReactNode {
  const [ver, setVer] = useState(false), enLinea = usarJuego((x) => x.enLinea)
  const j = vista.yo === null ? null : vista.jugadores[vista.yo]!
  if (!j?.mano || !j.objetivo) return null
  const o = objetivo(j.objetivo, vista.jugadores.length), sostener = comparten(vista), tacticas = vista.opciones.tacticas
  const usar = turnoDe(vista) === j.id && j.mano.length > 0 && !vista.turno.pendiente
    && (vista.fase === 'refuerzos' || vista.fase === 'carta' || (tacticas && (vista.fase === 'ataque' || vista.fase === 'reagrupar')))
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
          {j.mano.length > 0 && <ul className={`mano ${tacticas ? 'con-tacticas' : ''}`}>{j.mano.map((c) => <li key={c.id} className={claseNaipe(c, vista)}><CaraNaipe carta={c} vista={vista} /></li>)}</ul>}
          {!reparto && <p className="aclaracion">{j.mano.length === 0 ? 'Todavía no tenés cartas: levantás una al terminar un turno en el que conquistes.' : 'Tres iguales o tres distintas se canjean por tropas. Si el país es tuyo, la carta le suma 3 una vez.'}{!sostener && ' Tocá acá para tapar.'}</p>}
        </div>
      )}
      {enLinea ? (
        // Cada uno tiene su pantalla: lo propio está siempre a la vista. Al tocarlo se ve en grande.
        <button type="button" className="papel propias" aria-expanded={ver} onClick={() => setVer(!ver)}>
          <span className="mi-objetivo"><strong>{o.titulo}</strong>{avanceObjetivo(vista, j.id, o).map((a) => {
            const t = textoCondicion(a.condicion)
            return <span key={t} className={a.actual >= a.meta ? 'cumplida' : ''}><span className="que">{t[0]!.toUpperCase() + t.slice(1)} </span><b>{Math.min(a.actual, a.meta)}/{a.meta}</b></span>
          })}</span>
          {j.mano.length > 0 && <span className="mis-cartas">{j.mano.map((c) => <span key={c.id} className={motivoNoBono(vista, j.id, c) === null ? 'da' : ''}><Icono de={c.simbolo} /><span className="pais">{nombre(c.pais)}</span>{motivoNoBono(vista, j.id, c) === null && <b>+{CONFIG.bonoPais}</b>}</span>)}</span>}
        </button>
      ) : <button type="button" className="boton espiar" aria-pressed={ver} {...gestos}>
        <Icono de="cartas" /><span>{reparto ? sostener ? `Objetivo de ${j.nombre}` : 'Tu objetivo' : 'Cartas y objetivo'}<small>{sostener ? 'Mantené apretado' : ver ? 'Tocá para tapar' : 'Tocá para ver'}</small></span>
      </button>}
      {usar && <button type="button" className="boton usar" onClick={() => { setVer(false); alUsarCartas() }}>Usar cartas</button>}
    </section>
  )
}
