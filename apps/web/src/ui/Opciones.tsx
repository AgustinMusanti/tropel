import type { Opciones as TOpciones } from '@vendaval/engine'
import { useEffect, useRef, type ReactNode } from 'react'
import type { Velocidad } from '../animacion/escenario.ts'
import { Icono } from '../iconos.tsx'
import { cambiarVelocidad, escenaNueva, usarJuego } from '../juego.ts'

const EXTRAS: [keyof TOpciones, string, string][] = [
  ['viento', 'Viento', 'Cambia cada ronda y abre o cierra las rutas por mar.'],
  ['tacticas', 'Cartas tácticas', 'Cada carta tiene además un efecto. Una por turno.'],
  ['comandante', 'Comandante', 'Uno por jugador. Mejora un ataque por turno y la defensa.'],
]
const VELOCIDADES: [Velocidad, string][] = [['normal', 'Normal'], ['rapida', 'Rápida'], ['instantanea', 'Instantánea']]

export function Opciones({ abierto, alCerrar }: { abierto: boolean; alCerrar: () => void }): ReactNode {
  const ref = useRef<HTMLDialogElement>(null)
  const opciones = usarJuego((j) => j.estado.opciones), velocidad = usarJuego((j) => j.velocidad)
  useEffect(() => {
    if (abierto) ref.current?.showModal()
    else ref.current?.close()
  }, [abierto])
  return (
    <dialog ref={ref} className="papel opciones" onClose={alCerrar} onClick={(ev) => { if (ev.target === ev.currentTarget) alCerrar() }} aria-labelledby="titulo-opciones">
      <div className="opciones-hoja">
        <header><h2 id="titulo-opciones">Opciones de partida</h2><button type="button" className="cuadrado" aria-label="Cerrar" onClick={alCerrar}><Icono de="cerrar" /></button></header>
        <p className="aclaracion">Vienen apagadas. Al cambiar una, empieza otra partida de muestra.</p>
        {EXTRAS.map(([k, n, texto]) => (
          <label key={k} className="interruptor">
            <span><strong>{n}</strong>{texto}</span>
            <input type="checkbox" role="switch" checked={opciones[k]} onChange={(ev) => escenaNueva({ [k]: ev.target.checked })} />
          </label>
        ))}
        <fieldset>
          <legend>Animaciones</legend>
          {VELOCIDADES.map(([v, n]) => <label key={v}><input type="radio" name="velocidad" checked={velocidad === v} onChange={() => cambiarVelocidad(v)} /><span>{n}</span></label>)}
        </fieldset>
        <footer>
          <h3>Créditos</h3>
          <p>Mapa simplificado para el juego. No expresa postura sobre límites ni soberanía. Geometría de Natural Earth, de dominio público. Letras Piazzolla y Alegreya Sans.</p>
        </footer>
      </div>
    </dialog>
  )
}
