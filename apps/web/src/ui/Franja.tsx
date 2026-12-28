import { CONFIG, cuantosTiene, territoriosDe, type Vista } from '@vendaval/engine'
import type { CSSProperties, ReactNode } from 'react'
import { CASAS } from '../casas.tsx'
import { Icono } from '../iconos.tsx'
import { callarTodo, hayAudio, turnoDe, usarJuego } from '../juego.ts'
import { alternarCompleta, usarPantalla } from '../pantalla.ts'
import { Escudo } from '../tablero/Escudo.tsx'
import { Reloj } from './Reloj.tsx'
import { PlacaTerreno } from './Terreno.tsx'

/** Jugadores, registro y ajustes: todo en una sola franja. */
export function Franja({ vista, registro, alAbrirOpciones }: { vista: Vista; registro: string; alAbrirOpciones: () => void }): ReactNode {
  const activo = turnoDe(vista), meta = CONFIG.dominio[vista.jugadores.length]!
  const sonido = usarJuego((j) => hayAudio(j.audio))
  const { celular, puede, completa } = usarPantalla()
  return (
    <header className="franja">
      <ol className="jugadores" aria-label="Jugadores">
        {vista.orden.map((id) => {
          const j = vista.jugadores[id]!, n = cuantosTiene(vista, id), c = CASAS[j.casa]
          const tropas = territoriosDe(vista, id).reduce((s, t) => s + vista.territorios[t]!.tropas, 0)
          return (
            <li key={id} className={`${id === activo ? 'activo' : ''} ${j.vivo ? '' : 'afuera'}`} style={{ '--casa': c.color, '--sobre': c.sobre } as CSSProperties} aria-current={id === activo ? 'step' : undefined}>
              <Escudo casa={j.casa} partido={!j.vivo} />
              <span className="quien" style={{ '--letras': j.nombre.length } as CSSProperties}>{j.nombre}{!j.vivo && <span className="solo-lector">, quedó afuera</span>}</span>
              {id === activo && <Reloj vista={vista} jugador={id} />}
              <span className="dominio" title={`${n} de ${meta} países para ganar por dominio`}><b>{n}</b><span className="meta">/{meta}</span></span>
              <span className="dato" title="Tropas"><Icono de="tropas" />{tropas}</span>
              <span className="dato" title="Cartas"><Icono de="cartas" />{j.cantidadCartas}</span>
            </li>
          )
        })}
      </ol>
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
