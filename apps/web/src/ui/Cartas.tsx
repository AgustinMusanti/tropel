import { nombreCorto, companeroDe, CONFIG, debeCanjear, INFO_TACTICA, motivoNoBono, motivoNoDarCarta, motivoNoPasoSecreto, nombre, sonCompaneros, valorCanje, type Accion, type Carta, type Vista } from '@vendaval/engine'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icono } from '../iconos.tsx'
import { elegirModo, jugar, turnoDe } from '../juego.ts'
import { CaraNaipe, claseNaipe } from './Naipe.tsx'

/** Para usar una carta hay que verla: se abre a propósito, no por mantener apretado. */
export function Cartas({ vista: v, propuesta = [], alCerrar }: { vista: Vista; propuesta?: number[]; alCerrar: () => void }): ReactNode {
  const ref = useRef<HTMLDialogElement>(null)
  const [elegidas, setElegidas] = useState<number[]>(propuesta)
  const yo = turnoDe(v), mano = v.jugadores[yo]!.mano ?? []
  useEffect(() => { ref.current?.showModal() }, [])
  const cartas = elegidas.flatMap((id) => mano.filter((c) => c.id === id))
  const una = cartas.length === 1 ? cartas[0]! : null
  const valor = valorCanje(cartas, v.canjes)
  const espia = v.turno.espia
  const hacer = (a: Accion, sigue = false): void => { setElegidas([]); if (!sigue) alCerrar(); void jugar(a) }
  const puedeCanjear = v.fase === 'refuerzos', obligado = debeCanjear(v, mano.length)
  // Qué cartas cierran un trío con las ya elegidas.
  const sirve = (id: number): boolean => cartas.length === 3 ? elegidas.includes(id)
    : elegidas.includes(id) || mano.some((x) => mano.some((y) => {
      const trio = [...new Set([...elegidas, id, x.id, y.id])]
      return trio.length === 3 && valorCanje(trio.map((n) => mano.find((c) => c.id === n)!), v.canjes) !== null
    }))
  const marca = puedeCanjear && cartas.length > 0 && cartas.length < 3 && mano.some((c) => !elegidas.includes(c.id) && sirve(c.id))
  const { iguales, distintas, incremento, tope } = CONFIG.canje
  const hoy = (base: number): number => Math.min(tope, base + incremento * v.canjes)
  const porque = una ? motivoNoBono(v, yo, una) : null
  const otro = companeroDe(v, yo), socio = otro === null ? null : v.jugadores[otro]!, noDar = socio && motivoNoDarCarta(v, yo)
  return (
    <dialog ref={ref} className="papel ventana cartas" onClose={alCerrar} onClick={(ev) => { if (ev.target === ev.currentTarget) alCerrar() }} aria-labelledby="titulo-cartas">
      <div className="ventana-hoja">
        <header><h2 id="titulo-cartas">Tus cartas</h2><button type="button" className="cuadrado" aria-label="Cerrar" onClick={alCerrar}><Icono de="cerrar" /></button></header>
        {mano.length ? (
          <ul className={`mano ${v.opciones.tacticas ? 'con-tacticas' : ''}`}>
            {mano.map((c) => (
              <li key={c.id}>
                <button type="button" className={`${claseNaipe(c, v)} ${marca && !elegidas.includes(c.id) ? (sirve(c.id) ? 'combina' : 'no-combina') : ''}`} aria-pressed={elegidas.includes(c.id)} onClick={() => setElegidas(elegidas.includes(c.id) ? elegidas.filter((x) => x !== c.id) : [...elegidas, c.id].slice(-3))}>
                  <CaraNaipe carta={c} vista={v} />
                </button>
              </li>
            ))}
          </ul>
        ) : <p>No te quedan cartas.</p>}
        {una && (porque === null
          ? <button type="button" className="boton principal" onClick={() => hacer({ tipo: 'usar_bono', jugador: yo, carta: una.id })}>+{CONFIG.bonoPais} en {nombre(una.pais)}</button>
          : <p className="aclaracion">{porque}</p>)}
        {una && socio && !obligado && (noDar === null
          ? <button type="button" className="boton" onClick={() => hacer({ tipo: 'dar_carta', jugador: yo, carta: una.id })}>Dársela a {nombreCorto(socio.nombre)}</button>
          : <p className="aclaracion">{noDar}</p>)}
        {una && v.opciones.tacticas && !obligado && v.fase !== 'carta' && (v.turno.tacticaJugada
          ? <p className="aclaracion">Ya jugaste una táctica este turno.</p>
          : <Tactica v={v} carta={una} hacer={hacer} alCerrar={alCerrar} />)}
        {valor !== null && puedeCanjear && <button type="button" className="boton principal" onClick={() => hacer({ tipo: 'canjear', jugador: yo, cartas: elegidas })}>Canjear por {valor} tropas</button>}
        {cartas.length === 3 && valor === null && <p className="aclaracion">Esas tres no combinan: tienen que ser tres iguales o tres distintas.</p>}
        {cartas.length === 3 && valor !== null && !puedeCanjear && <p className="aclaracion">Combinan, pero se canjean en tus refuerzos, antes de atacar.</p>}
        {mano.length > 0 && cartas.length < 3 && puedeCanjear && <p className="aclaracion">{obligado ? `Con ${CONFIG.manoMaxima} cartas hay que canjear antes de seguir. ` : ''}Tres símbolos iguales valen {hoy(iguales)} tropas; tres distintos, {hoy(distintas)}.{marca && ' Quedan marcadas las que combinan.'}</p>}
        {!cartas.length && mano.length > 0 && !puedeCanjear && <p className="aclaracion">Tocá una carta para ver qué podés hacer con ella.</p>}
        {socio?.mano && socio.mano.length > 0 && (
          <section className="espiada">
            <h3>Las cartas de {nombreCorto(socio.nombre)}</h3>
            <span className="mis-cartas">{socio.mano.map((c) => <span key={c.id}><Icono de={c.simbolo} />{nombre(c.pais)}</span>)}</span>
          </section>
        )}
        {espia && (
          <section className="espiada">
            <h3>La mano de {nombreCorto(v.jugadores[espia.rival]!.nombre)}</h3>
            {espia.mano.length ? <ul className="mano con-tacticas">{espia.mano.map((c) => <li key={c.id} className="naipe"><CaraNaipe carta={c} vista={{ ...v, yo: null }} /></li>)}</ul> : <p>No tiene cartas.</p>}
          </section>
        )}
      </div>
    </dialog>
  )
}

function Tactica({ v, carta, hacer, alCerrar }: { v: Vista; carta: Carta; hacer: (a: Accion, sigue?: boolean) => void; alCerrar: () => void }): ReactNode {
  const yo = turnoDe(v), t = carta.tactica, base = { tipo: 'jugar_tactica', jugador: yo, carta: carta.id } as const
  if (t === 'espia') {
    return <div className="a-quien"><p>¿A quién espiás?</p>{v.jugadores.filter((j) => j.id !== yo && j.vivo && !sonCompaneros(v, yo, j.id)).map((j) => <button key={j.id} type="button" className="boton" onClick={() => hacer({ ...base, rival: j.id }, true)}>{j.nombre}</button>)}</div>
  }
  if (t === 'paso_secreto') {
    const no = motivoNoPasoSecreto(v)
    if (no) return <p className="aclaracion">{no}</p>
  }
  const enMapa = t === 'niebla' || t === 'muralla' || t === 'leva' || t === 'sabotaje'
  return <button type="button" className="boton principal" onClick={() => { if (enMapa) { alCerrar(); elegirModo({ tipo: 'tactica', carta: carta.id, tactica: t }) } else hacer(base) }}>{enMapa ? `Elegir dónde va ${INFO_TACTICA[t].nombre}` : `Jugar ${INFO_TACTICA[t].nombre}`}</button>
}
