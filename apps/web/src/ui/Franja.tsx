import { INFO_ESTILO, nombreCorto, cuantosTiene, dominioDe, hayPactos, metaDominio, territoriosDe, type Vista } from '@vendaval/engine'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CASAS } from '../casas.tsx'
import { Icono } from '../iconos.tsx'
import { callarTodo, hayAudio, turnoDe, usarJuego } from '../juego.ts'
import { alternarCompleta, usarPantalla } from '../pantalla.ts'
import { Escudo } from '../tablero/Escudo.tsx'
import { METALES } from './Equipos.tsx'
import { Lazos, Trato } from './Pactos.tsx'
import { Reloj } from './Reloj.tsx'
import { PlacaTerreno } from './Terreno.tsx'

/** Jugadores, registro y ajustes: todo en una sola franja. */
export function Franja({ vista, registro, alAbrirOpciones }: { vista: Vista; registro: string; alAbrirOpciones: () => void }): ReactNode {
  const activo = turnoDe(vista), meta = metaDominio(vista), equipos = vista.opciones.equipos, tratan = hayPactos(vista)
  const sonido = usarJuego((j) => hayAudio(j.audio))
  const lista = useRef<HTMLOListElement>(null), [trato, setTrato] = useState<{ con: number; x: number } | null>(null)
  const cerrar = useCallback(() => setTrato(null), [])
  useEffect(cerrar, [activo, tratan, cerrar])
  const { celular, puede, completa } = usarPantalla()
  return (
    <header className="franja">
      <ol className="jugadores" ref={lista} aria-label="Jugadores">
        {vista.orden.map((id) => {
          const j = vista.jugadores[id]!, n = cuantosTiene(vista, id), c = CASAS[j.casa], corto = nombreCorto(j.nombre)
          const tropas = territoriosDe(vista, id).reduce((s, t) => s + vista.territorios[t]!.tropas, 0)
          return (
            <li key={id} className={`${id === activo ? 'activo' : ''} ${j.vivo ? '' : 'afuera'}`} style={{ '--casa': c.color, '--sobre': c.sobre } as CSSProperties} aria-current={id === activo ? 'step' : undefined}>
              <Escudo casa={j.casa} partido={!j.vivo} equipo={j.equipo} />
              <span className="quien" style={{ '--letras': corto.length } as CSSProperties}><span className="como">{corto}</span>{j.equipo !== null && <span className="solo-lector">, equipo {METALES[j.equipo]}</span>}{!j.vivo && <span className="solo-lector">, quedó afuera</span>}{j.estilo && j.vivo && <small className="caracter">Bot<i> {INFO_ESTILO[j.estilo].nombre.toLowerCase()}</i></small>}</span>
              {id === activo && <Reloj vista={vista} jugador={id} />}
              <span className="dominio" title={equipos ? `${n} países. Con su equipo, ${dominioDe(vista, id)} de ${meta} para ganar` : `${n} de ${meta} países para ganar por dominio`}><b>{n}</b>{!equipos && <span className="meta">/{meta}</span>}</span>
              <span className="dato" title="Tropas"><Icono de="tropas" />{tropas}</span>
              <span className="dato" title="Cartas"><Icono de="cartas" />{j.cantidadCartas}</span>
              {(tratan || j.estilo) && j.vivo && <button type="button" className="tocar-escudo" aria-label={tratan ? `Pactos: ${corto}` : `${corto}: cómo juega`} aria-expanded={trato?.con === id} onClick={(ev) => setTrato(trato?.con === id ? null : { con: id, x: ev.currentTarget.parentElement!.offsetLeft })} />}
            </li>
          )
        })}
      </ol>
      <Lazos vista={vista} lista={lista} />
      {trato && <Trato key={trato.con} vista={vista} {...trato} alCerrar={cerrar} />}
      <p className="registro" aria-live="polite">{registro}</p>
      {vista.opciones.terreno && <PlacaTerreno terreno={vista.terreno} pronostico={vista.pronostico} ronda={vista.ronda} />}
      <div className="ajustes">
        {celular && puede && <button type="button" aria-label={completa ? 'Salir de pantalla completa' : 'Pantalla completa'} onClick={alternarCompleta}><Icono de={completa ? 'achicar' : 'completa'} /></button>}
        <button type="button" aria-label={sonido ? 'Silenciar' : 'Activar el sonido'} aria-pressed={!sonido} onClick={callarTodo}><Icono de={sonido ? 'sonido' : 'silencio'} /></button>
        <button type="button" aria-label="Opciones" onClick={alAbrirOpciones}><Icono de="opciones" /></button>
      </div>
    </header>
  )
}
