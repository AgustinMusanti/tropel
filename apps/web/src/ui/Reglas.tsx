import { CONFIG, type Opciones } from '@vendaval/engine'
import type { ReactNode } from 'react'

const OPCIONES: [keyof Opciones, string, string][] = [
  ['repartoAlAzar', 'Reparto rápido al azar', 'Los países salen sorteados en vez de elegirse de a uno.'],
  ['viento', 'Viento', 'Cambia cada ronda y abre o cierra las rutas por mar.'],
  ['tacticas', 'Cartas tácticas', 'Cada carta tiene además un efecto. Una por turno.'],
  ['comandante', 'Comandante', 'Uno por jugador. Mejora un ataque por turno y la defensa.'],
  ['defensaFerrea', 'Defensa férrea', 'El que defiende tira hasta 3 dados en vez de 2.'],
  ['partidaCorta', 'Partida corta', `Termina en ${CONFIG.rondasPartidaCorta} rondas: gana quien sume más países y continentes.`],
]

/** Los interruptores de las opciones de partida. Se abren solos si hay algo prendido. */
export function Reglas({ opciones, alCambiar }: { opciones: Opciones; alCambiar: (c: Partial<Opciones>) => void }): ReactNode {
  return (
    <details open={OPCIONES.some(([k]) => opciones[k])}>
      <summary>Opciones de partida</summary>
      {OPCIONES.map(([k, n, texto]) => (
        <label key={k} className="interruptor">
          <span><strong>{n}</strong>{texto}</span>
          <input type="checkbox" role="switch" checked={opciones[k]} onChange={(ev) => alCambiar({ [k]: ev.target.checked })} />
        </label>
      ))}
    </details>
  )
}
export const prendidas = (o: Opciones): string[] => OPCIONES.filter(([k]) => o[k]).map(([, n]) => n)
