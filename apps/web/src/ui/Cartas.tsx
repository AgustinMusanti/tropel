import { CONFIG, INFO_TACTICA, MAPA, motivoNoPasoSecreto, nombre, valorCanje, type Accion, type Carta, type Vista } from '@vendaval/engine'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icono } from '../iconos.tsx'
import { elegirModo, jugar, turnoDe } from '../juego.ts'
import { CaraNaipe } from './Mano.tsx'

/** Para usar una carta hay que verla: se abre a propósito, no por mantener apretado. */
export function Cartas({ vista: v, alCerrar }: { vista: Vista; alCerrar: () => void }): ReactNode {
  const ref = useRef<HTMLDialogElement>(null)
  const [elegidas, setElegidas] = useState<number[]>([])
  const yo = turnoDe(v), mano = v.jugadores[yo]!.mano ?? []
  useEffect(() => { ref.current?.showModal() }, [])
  const cartas = elegidas.flatMap((id) => mano.filter((c) => c.id === id))
  const una = cartas.length === 1 ? cartas[0]! : null
  const valor = valorCanje(cartas, v.canjes)
  const espia = v.turno.espia
  const hacer = (a: Accion, sigue = false): void => { setElegidas([]); if (!sigue) alCerrar(); void jugar(a) }
  const puedeCanjear = v.fase === 'refuerzos' || v.fase === 'descarte'
  return (
    <dialog ref={ref} className="papel ventana cartas" onClose={alCerrar} onClick={(ev) => { if (ev.target === ev.currentTarget) alCerrar() }} aria-labelledby="titulo-cartas">
      <div className="ventana-hoja">
        <header><h2 id="titulo-cartas">Tus cartas</h2><button type="button" className="cuadrado" aria-label="Cerrar" onClick={alCerrar}><Icono de="cerrar" /></button></header>
        {mano.length ? (
          <ul className={`mano ${v.opciones.tacticas ? 'con-tacticas' : ''}`}>
            {mano.map((c) => (
              <li key={c.id}>
                <button type="button" className={`naipe ${v.opciones.tacticas ? '' : 'simple'}`} aria-pressed={elegidas.includes(c.id)} onClick={() => setElegidas(elegidas.includes(c.id) ? elegidas.filter((x) => x !== c.id) : [...elegidas, c.id].slice(-3))}>
                  <CaraNaipe carta={c} tacticas={v.opciones.tacticas} />
                </button>
              </li>
            ))}
          </ul>
        ) : <p>No te quedan cartas.</p>}
        {una && v.opciones.tacticas && v.fase !== 'descarte' && (v.turno.tacticaJugada
          ? <p className="aclaracion">Ya jugaste una táctica este turno.</p>
          : <Tactica v={v} carta={una} hacer={hacer} alCerrar={alCerrar} />)}
        {una && v.fase === 'descarte' && mano.length > CONFIG.manoMaxima && <button type="button" className="boton" onClick={() => hacer({ tipo: 'descartar', jugador: yo, carta: una.id })}>Descartar esta</button>}
        {valor !== null && puedeCanjear && <button type="button" className="boton principal" onClick={() => hacer({ tipo: 'canjear', jugador: yo, cartas: elegidas })}>Canjear por {valor} tropas</button>}
        {!cartas.length && mano.length > 0 && <p className="aclaracion">{v.fase === 'descarte' ? 'Te pasaste del máximo: canjeá tres o descartá una.' : `Elegí una para jugar su efecto${puedeCanjear ? ', o tres iguales o distintas para canjearlas por tropas' : ''}.`}</p>}
        {cartas.length === 3 && valor === null && <p className="aclaracion">Esas tres no combinan: tienen que ser iguales o todas distintas.</p>}
        {espia && (
          <section className="espiada">
            <h3>La mano de {v.jugadores[espia.rival]!.nombre}</h3>
            {espia.mano.length ? <ul className="mano con-tacticas">{espia.mano.map((c) => <li key={c.id} className="naipe"><CaraNaipe carta={c} tacticas /></li>)}</ul> : <p>No tiene cartas.</p>}
          </section>
        )}
      </div>
    </dialog>
  )
}

function Tactica({ v, carta, hacer, alCerrar }: { v: Vista; carta: Carta; hacer: (a: Accion, sigue?: boolean) => void; alCerrar: () => void }): ReactNode {
  const yo = turnoDe(v), t = carta.tactica, base = { tipo: 'jugar_tactica', jugador: yo, carta: carta.id } as const
  if (t === 'espia') {
    return <div className="a-quien"><p>¿A quién espiás?</p>{v.jugadores.filter((j) => j.id !== yo && j.vivo).map((j) => <button key={j.id} type="button" className="boton" onClick={() => hacer({ ...base, rival: j.id }, true)}>{j.nombre}</button>)}</div>
  }
  if (t === 'paso_secreto') {
    const rutas = MAPA.rutas.filter((r) => motivoNoPasoSecreto(v, yo, r.id) === null)
    if (!rutas.length) return <p className="aclaracion">Todas las rutas están abiertas: guardala para otro momento.</p>
    // Primero las que salen de un país propio.
    const mia = (ids: readonly string[]): number => Number(ids.some((id) => v.territorios[id]!.dueno === yo))
    return <div className="a-quien"><p>¿Qué ruta abrís?</p>{rutas.sort((a, b) => mia(b.entre) - mia(a.entre)).map((r) => <button key={r.id} type="button" className="boton" onClick={() => hacer({ ...base, ruta: r.id })}>{r.entre.map(nombre).join(' – ')}</button>)}</div>
  }
  const enMapa = t === 'niebla' || t === 'muralla' || t === 'leva' || t === 'sabotaje'
  return <button type="button" className="boton principal" onClick={() => { if (enMapa) { alCerrar(); elegirModo({ tipo: 'tactica', carta: carta.id, tactica: t }) } else hacer(base) }}>{enMapa ? `Elegir dónde va ${INFO_TACTICA[t].nombre}` : `Jugar ${INFO_TACTICA[t].nombre}`}</button>
}
