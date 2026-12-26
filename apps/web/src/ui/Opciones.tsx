import type { Opciones as TOpciones } from '@vendaval/engine'
import { useEffect, useRef, type ReactNode } from 'react'
import type { Velocidad } from '../animacion/escenario.ts'
import { Icono } from '../iconos.tsx'
import { cambiarVelocidad, irAlInicio, usarJuego } from '../juego.ts'
import { tiempoDe } from './Reglas.tsx'

const VELOCIDADES: [Velocidad, string][] = [['normal', 'Normal'], ['rapida', 'Rápida'], ['instantanea', 'Instantánea']]
const NOMBRES: Record<Exclude<keyof TOpciones, 'tiempo'>, string> = { repartoAlAzar: 'reparto al azar', viento: 'viento', tacticas: 'cartas tácticas', comandante: 'comandante', defensaFerrea: 'defensa férrea', partidaCorta: 'partida corta' }

export function Opciones({ alCerrar }: { alCerrar: () => void }): ReactNode {
  const ref = useRef<HTMLDialogElement>(null)
  const opciones = usarJuego((j) => j.estado.opciones), velocidad = usarJuego((j) => j.velocidad), enLinea = usarJuego((j) => j.enLinea)
  useEffect(() => { ref.current?.showModal() }, [])
  const prendidas = (Object.keys(NOMBRES) as (keyof typeof NOMBRES)[]).filter((k) => opciones[k]).map((k) => NOMBRES[k])
  return (
    <dialog ref={ref} className="papel ventana" onClose={alCerrar} onClick={(ev) => { if (ev.target === ev.currentTarget) alCerrar() }} aria-labelledby="titulo-opciones">
      <div className="ventana-hoja">
        <header><h2 id="titulo-opciones">Opciones</h2><button type="button" className="cuadrado" aria-label="Cerrar" onClick={alCerrar}><Icono de="cerrar" /></button></header>
        <fieldset>
          <legend>Animaciones</legend>
          {VELOCIDADES.map(([v, n]) => <label key={v}><input type="radio" name="velocidad" checked={velocidad === v} onChange={() => cambiarVelocidad(v)} /><span>{n}</span></label>)}
        </fieldset>
        <section>
          <h3>Esta partida</h3>
          <p>{prendidas.length ? `Se juega con ${new Intl.ListFormat('es').format(prendidas)}.` : 'Se juega con las reglas de siempre, sin agregados.'} {opciones.tiempo ? `Hay ${tiempoDe(opciones)}.` : 'Sin límite de tiempo.'}</p>
          <button type="button" className="boton" onClick={irAlInicio}>Salir al inicio</button>
          <p className="aclaracion">{enLinea ? 'Tu lugar te espera: volvés desde el inicio, con este mismo dispositivo.' : 'Queda guardada en este dispositivo y la podés continuar.'}</p>
        </section>
        <footer>
          <h3>Créditos</h3>
          <p>Mapa simplificado para el juego. No expresa postura sobre límites ni soberanía. Geometría de Natural Earth, de dominio público. Letras Piazzolla y Alegreya Sans.</p>
        </footer>
      </div>
    </dialog>
  )
}
