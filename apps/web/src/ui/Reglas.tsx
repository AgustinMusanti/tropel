import { CONFIG, type Opciones } from '@vendaval/engine'
import type { ReactNode } from 'react'
import { enMinutos } from './Reloj.tsx'

/** Las que se prenden y se apagan. */
type Interruptor = Exclude<keyof Opciones, 'tiempo'>
const OPCIONES: [Interruptor, string, string][] = [
  ['repartoAlAzar', 'Reparto rápido al azar', 'Los países salen sorteados en vez de elegirse de a uno.'],
  ['viento', 'Viento', 'Cambia cada ronda y abre o cierra las rutas por mar.'],
  ['tacticas', 'Cartas tácticas', 'Cada carta tiene además un efecto. Una por turno.'],
  ['comandante', 'Comandante', 'Uno por jugador. Mejora un ataque por turno y la defensa.'],
  ['defensaFerrea', 'Defensa férrea', 'El que defiende tira hasta 3 dados en vez de 2.'],
  ['partidaCorta', 'Partida corta', `Termina en ${CONFIG.rondasPartidaCorta} rondas: gana quien sume más países y continentes.`],
]

const textoTiempo = (s: number): string => (s ? enMinutos(s) : 'Sin límite')
/** "2:30 por turno": para contarlo en una línea. */
export const tiempoDe = (o: Opciones): string => (o.tiempo ? `${enMinutos(o.tiempo)} por turno` : 'sin límite de tiempo')

/** Los interruptores de las opciones de partida. Se abren solos si hay algo prendido. */
export function Reglas({ opciones, alCambiar }: { opciones: Opciones; alCambiar: (c: Partial<Opciones>) => void }): ReactNode {
  return (
    <>
    <fieldset className="tiempos">
      <legend>Tiempo por turno</legend>
      {CONFIG.tiempos.map((s) => <label key={s}><input type="radio" name="tiempo" checked={opciones.tiempo === s} onChange={() => alCambiar({ tiempo: s })} /><span>{textoTiempo(s)}</span></label>)}
    </fieldset>
    <details open={OPCIONES.some(([k]) => opciones[k])}>
      <summary>Opciones de partida</summary>
      {OPCIONES.map(([k, n, texto]) => (
        <label key={k} className="interruptor">
          <span><strong>{n}</strong>{texto}</span>
          <input type="checkbox" role="switch" checked={opciones[k]} onChange={(ev) => alCambiar({ [k]: ev.target.checked })} />
        </label>
      ))}
    </details>
    </>
  )
}
export const prendidas = (o: Opciones): string[] => OPCIONES.filter(([k]) => o[k]).map(([, n]) => n)
