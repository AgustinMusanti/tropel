import type { Opciones as TOpciones } from '@vendaval/engine'
import { useEffect, useRef, type ReactNode } from 'react'
import type { Velocidad } from '../animacion/escenario.ts'
import { Icono } from '../iconos.tsx'
import { cambiarAudio, cambiarVelocidad, irAlInicio, usarJuego } from '../juego.ts'
import { ProbarSonido } from './Sonido.tsx'
import { ComoSeJuega, tiempoDe, valenPactos } from './Reglas.tsx'

const VELOCIDADES: [Velocidad, string][] = [['normal', 'Normal'], ['rapida', 'Rápida'], ['instantanea', 'Instantánea']]
const NOMBRES: Record<Exclude<keyof TOpciones, 'tiempo'>, string> = { equipos: 'equipos de a dos', pactos: 'pactos', repartoAlAzar: 'reparto al azar', terreno: 'condiciones del terreno', obras: 'catapultas y castillos', tacticas: 'cartas tácticas', comandante: 'comandante', defensaFerrea: 'defensa férrea', partidaCorta: 'partida corta' }

/** Música y efectos por separado: silencio y volumen. Se recuerda en este dispositivo. */
function Sonido(): ReactNode {
  const audio = usarJuego((j) => j.audio)
  return (
    <section className="sonidos" aria-label="Sonido">
      {([['musica', 'Música'], ['efectos', 'Efectos']] as const).map(([k, nombre]) => {
        const c = audio[k], poner = (x: Partial<typeof c>): void => cambiarAudio({ ...audio, [k]: { ...c, ...x } })
        return (
          <div key={k}>
            <button type="button" className="cuadrado" aria-label={`${c.si ? 'Silenciar' : 'Activar'}: ${nombre.toLowerCase()}`} aria-pressed={!c.si} onClick={() => poner({ si: !c.si, ...(!c.si && !c.volumen && { volumen: 0.5 }) })}><Icono de={c.si ? 'sonido' : 'silencio'} /></button>
            <label><span>{nombre}</span><input type="range" min="0" max="100" step="5" value={c.si ? Math.round(c.volumen * 100) : 0} onChange={(ev) => { const v = Number(ev.target.value) / 100; poner({ volumen: v, si: v > 0 }) }} /></label>
          </div>
        )
      })}
      <ProbarSonido />
    </section>
  )
}

export function Opciones({ alCerrar }: { alCerrar: () => void }): ReactNode {
  const ref = useRef<HTMLDialogElement>(null)
  const opciones = usarJuego((j) => j.estado.opciones), cuantos = usarJuego((j) => j.estado.jugadores.length), velocidad = usarJuego((j) => j.velocidad), enLinea = usarJuego((j) => j.enLinea)
  useEffect(() => { ref.current?.showModal() }, [])
  const prendidas = (Object.keys(NOMBRES) as (keyof typeof NOMBRES)[]).filter((k) => opciones[k] && (k !== 'pactos' || valenPactos(opciones, cuantos))).map((k) => NOMBRES[k])
  return (
    <dialog ref={ref} className="papel ventana" onClose={alCerrar} onClick={(ev) => { if (ev.target === ev.currentTarget) alCerrar() }} aria-labelledby="titulo-opciones">
      <div className="ventana-hoja">
        <header><h2 id="titulo-opciones">Opciones</h2><button type="button" className="cuadrado" aria-label="Cerrar" onClick={alCerrar}><Icono de="cerrar" /></button></header>
        <fieldset>
          <legend>Animaciones</legend>
          {VELOCIDADES.map(([v, n]) => <label key={v}><input type="radio" name="velocidad" checked={velocidad === v} onChange={() => cambiarVelocidad(v)} /><span>{n}</span></label>)}
        </fieldset>
        <Sonido />
        <section>
          <h3>Esta partida</h3>
          <p>{prendidas.length ? `Se juega con ${new Intl.ListFormat('es').format(prendidas)}.` : 'Se juega con las reglas de siempre, sin agregados.'} {opciones.tiempo ? `Hay ${tiempoDe(opciones)}.` : 'Sin límite de tiempo.'}</p>
          <button type="button" className="boton" onClick={irAlInicio}>Salir al inicio</button>
          <p className="aclaracion">{enLinea ? 'Tu lugar te espera: volvés desde el inicio, con este mismo dispositivo.' : 'Queda guardada en este dispositivo y la podés continuar.'}</p>
        </section>
        <ComoSeJuega />
        <footer>
          <h3>Créditos</h3>
          <p>Mapa simplificado para el juego. No expresa postura sobre límites ni soberanía. Geometría de Natural Earth, de dominio público. Letras Piazzolla y Alegreya Sans.</p>
        </footer>
      </div>
    </dialog>
  )
}
