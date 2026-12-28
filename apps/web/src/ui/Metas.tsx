import { avanceObjetivo, cumplida, cumpleObjetivo, dominioDe, metaDominio, objetivo, textoCondicion, textoFalta, type Vista } from '@vendaval/engine'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icono } from '../iconos.tsx'
import { Marcador } from './Equipos.tsx'
import { comparten, turnoDe, usarJuego } from '../juego.ts'

/** Con el objetivo cumplido, qué falta para ganar. Solo se muestra a su dueño; null si no está cumplido o todavía se reparte. */
export function avisoCumplido(v: Vista): string | null {
  const j = v.yo === null ? null : v.jugadores[v.yo]!
  if (!j?.vivo || v.fase === 'eleccion' || v.fase === 'ubicacion' || v.fase === 'fin') return null
  if (v.opciones.equipos) return dominioDe(v, j.id) < metaDominio(v) ? null : `Juntan ${metaDominio(v)} países. ${turnoDe(v) === j.id ? 'Terminá el turno para ganar.' : 'Si llegan así al final del turno de cualquiera de los dos, ganan.'}`
  if (!j.objetivo || !cumpleObjetivo(v, j.id, objetivo(j.objetivo, v.jugadores.length))) return null
  return turnoDe(v) === j.id ? 'Objetivo cumplido. Terminá el turno para ganar.' : 'Objetivo cumplido. Si llega así al final de tu turno, ganás.'
}

/** Qué pide el objetivo, qué ya está y qué falta. Si pide dos cosas, lo primero que se lee es que hacen falta las dos. */
export function Metas({ vista: v, corto = false }: { vista: Vista; corto?: boolean }): ReactNode {
  if (v.opciones.equipos) {
    const aviso = avisoCumplido(v)
    return <span className={`metas ${corto ? 'cortas' : ''}`}><strong className="titulo">{corto ? 'Equipos' : 'Países por equipo'}</strong>{aviso && <span className="logrado"><Icono de="listo" />{corto ? 'Ya llegaron' : aviso}</span>}<Marcador vista={v} /></span>
  }
  const j = v.jugadores[v.yo!]!, o = objetivo(j.objetivo!, v.jugadores.length), avances = avanceObjetivo(v, j.id, o), aviso = avisoCumplido(v)
  const van = avances.filter(cumplida).length
  return (
    <span className={`metas ${corto ? 'cortas' : ''}`}>
      <strong className="titulo">{o.titulo}</strong>
      {aviso ? <span className="logrado"><Icono de="listo" />{aviso}</span>
        : avances.length > 1 && <span className="las-dos"><span>Tenés que cumplir las dos</span> <b>{van} de {avances.length} cumplidas</b></span>}
      {avances.map((a) => {
        const t = textoCondicion(a.condicion), falta = textoFalta(a)
        return (
          <span key={t} className={`condicion ${falta ? 'pendiente' : 'cumplida'}`}>
            <span className="casilla">{!falta && <Icono de="listo" />}</span>
            <span className="que">{t[0]!.toUpperCase() + t.slice(1)}{falta && <b className="falta">{falta}</b>}<span className="solo-lector">{falta ? '' : ' (cumplida)'}</span></span>
            <span className="cuenta">{Math.min(a.actual, a.meta)}/{a.meta}</span>
          </span>
        )
      })}
    </span>
  )
}

/** Avisa una vez que ya se puede ganar. En un dispositivo compartido no sale nada: lo dice "Cartas y objetivo". */
export function Cumplido({ vista: v }: { vista: Vista }): ReactNode {
  const animando = usarJuego((j) => j.animando), aviso = avisoCumplido(v), listo = (v.opciones.equipos || !comparten(v)) && turnoDe(v) === v.yo && aviso !== null
  const avisado = useRef(false), [ver, setVer] = useState(false)
  useEffect(() => {
    if (!listo) { avisado.current = false; setVer(false); return }
    if (animando || avisado.current) return
    avisado.current = true
    setVer(true)
  }, [listo, animando])
  useEffect(() => {
    if (!ver) return
    const t = setTimeout(() => setVer(false), 6000)
    return () => clearTimeout(t)
  }, [ver])
  return <div className="ausentes aviso-logrado" role="status">{ver && <p className="papel"><Icono de="listo" />{aviso}</p>}</div>
}
