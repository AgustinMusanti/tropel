import { CONFIG, IDS, INFO_TERRENO, TERRENOS, type Opciones } from '@vendaval/engine'
import type { ReactNode } from 'react'
import { enMinutos } from './Reloj.tsx'

/** Las que se prenden y se apagan. */
type Interruptor = Exclude<keyof Opciones, 'tiempo' | 'equipos'>
const OPCIONES: [Interruptor, string, string][] = [
  ['repartoAlAzar', 'Reparto rápido al azar', 'Los países salen sorteados en vez de elegirse de a uno.'],
  ['terreno', 'Condiciones del terreno', 'Una por ronda, igual para todos, y se sabe cuál viene después.'],
  ['obras', 'Catapultas y castillos', 'Se construyen con tropas. Una golpea de lejos, el otro defiende.'],
  ['pactos', 'Pactos', `Desde ${CONFIG.pactos.jugadoresMin} jugadores: ${CONFIG.pactos.rondas} rondas sin atacarse. Se proponen tocando un escudo.`],
  ['tacticas', 'Cartas tácticas', 'Cada carta tiene además un efecto. Una por turno.'],
  ['comandante', 'Comandante', 'Uno por jugador. Mejora un ataque por turno y la defensa.'],
  ['defensaFerrea', 'Defensa férrea', 'El que defiende tira hasta 3 dados en vez de 2.'],
  ['partidaCorta', 'Partida corta', `Termina en ${CONFIG.rondasPartidaCorta} rondas: gana quien sume más países y continentes.`],
]

const textoTiempo = (s: number): string => (s ? enMinutos(s) : 'Sin límite')
/** "2:30 por turno": para contarlo en una línea. */
export const tiempoDe = (o: Opciones): string => (o.tiempo ? `${enMinutos(o.tiempo)} por turno` : 'sin límite de tiempo')

const { iguales, distintas, incremento, tope } = CONFIG.canje
const { catapulta: K, castillo: C } = CONFIG.obras
const COMO_SE_JUEGA: [string, string][] = [
  ['Para ganar', `Terminá tu turno con el objetivo secreto cumplido, o con los países que pide Dominio. Algunos objetivos tienen dos condiciones: hay que cumplir las dos.`],
  ['El turno', 'Primero ubicás refuerzos, después atacás todo lo que quieras y al final podés mover tropas una vez entre países tuyos.'],
  ['El mapa', `Son ${IDS.length} países. Se ataca al vecino, por tierra o por las rutas de mar. Dos rutas salen por un borde y entran por el otro: Chile con Nueva Zelanda, y Estados Unidos con Kamchatka.`],
  ['El terreno', `Cada ronda trae una condición. ${TERRENOS.filter((t) => t !== 'despejado').map((t) => INFO_TERRENO[t].texto).join(' ')} Tocá la placa de arriba para recordarla. Se puede apagar al crear la partida.`],
  ['Catapultas y castillos', `Se construyen en Refuerzos, con tropas de un país tuyo donde quede al menos una. Podés tener hasta ${K.porJugador} de cada tipo, y una de cada tipo por país. La catapulta cuesta ${K.costo} tropas: en Ataque dispara una vez por turno, hasta ${K.alcance} países de distancia, y quita ${K.bajas} tropas o destruye un castillo. No conquista. El castillo cuesta ${C.costo} tropas: al defender suma ${C.dados} dado, hasta ${C.tope}. Si te toman el país, el castillo se cae y la catapulta cambia de dueño.`],
  ['Bots', 'Cada bot tiene un nombre de la historia y una manera de jugar: agresivo, defensivo, oportunista o diplomático. Aparte se elige su nivel, tranquilo o picante. Tocá su placa para ver cómo juega.'],
  ['Pactos', `Con ${CONFIG.pactos.jugadoresMin} jugadores o más, en tu turno podés tocar un escudo y proponer un pacto: ${CONFIG.pactos.rondas} rondas sin atacarse ni dispararse catapultas. Se puede uno por vez, y se contesta en el turno propio. Lo ven todos: una soga une los dos escudos. Si lo rompés, recién vas a poder atacar en tu próximo turno. Cuando quedan dos jugadores se terminan.`],
  ['2 contra 2', `Los turnos van intercalados y los compañeros comparten el metal del borde del escudo. No se pueden atacar. Al reagrupar podés pasarle tropas a un país vecino de tu compañero, y una vez por turno, darle una carta. No hay objetivos secretos: gana el equipo que junte ${CONFIG.equipos.dominio} países al terminar un turno, o que deje afuera al otro. Si uno cae, el otro sigue.`],
  ['Las cartas', `Si conquistaste, levantás una. Da ${CONFIG.bonoPais} tropas en su país, si es tuyo. Tres con el mismo símbolo valen ${iguales} tropas, y tres distintas, ${distintas}. Cada canje suma ${incremento} más, hasta ${tope}. Con ${CONFIG.manoMaxima} hay que canjear.`],
  ['El tiempo', `El reloj es para todo el turno y se frena con los dados. Si llega a cero, las tropas que falten van a tus fronteras y pasa el turno. Para elegir cada país del reparto hay ${CONFIG.segundosEleccion} segundos.`],
]
export function ComoSeJuega(): ReactNode {
  return (
    <details className="como">
      <summary>Cómo se juega</summary>
      <dl>{COMO_SE_JUEGA.map(([t, x]) => <div key={t}><dt>{t}</dt><dd>{x}</dd></div>)}</dl>
    </details>
  )
}

/** Los interruptores de las opciones de partida. Se abren solos si algo no está como viene de fábrica. */
export function Reglas({ opciones, alCambiar }: { opciones: Opciones; alCambiar: (c: Partial<Opciones>) => void }): ReactNode {
  // En equipos no hay con quién pactar.
  const visibles = OPCIONES.filter(([k]) => k !== 'pactos' || !opciones.equipos)
  return (
    <>
    <fieldset className="tiempos">
      <legend>Tiempo por turno</legend>
      {CONFIG.tiempos.map((s) => <label key={s}><input type="radio" name="tiempo" checked={opciones.tiempo === s} onChange={() => alCambiar({ tiempo: s })} /><span>{textoTiempo(s)}</span></label>)}
    </fieldset>
    <details open={visibles.some(([k]) => opciones[k] !== CONFIG.opciones[k])}>
      <summary>Opciones de partida</summary>
      {visibles.map(([k, n, texto]) => (
        <label key={k} className="interruptor">
          <span><strong>{n}</strong>{texto}</span>
          <input type="checkbox" role="switch" checked={opciones[k]} onChange={(ev) => alCambiar({ [k]: ev.target.checked })} />
        </label>
      ))}
    </details>
    <ComoSeJuega />
    </>
  )
}
export const valenPactos = (o: Opciones, jugadores: number): boolean => o.pactos && !o.equipos && jugadores >= CONFIG.pactos.jugadoresMin
export const prendidas = (o: Opciones, jugadores: number): string[] => OPCIONES.filter(([k]) => (k === 'pactos' ? valenPactos(o, jugadores) : o[k])).map(([, n]) => n)
