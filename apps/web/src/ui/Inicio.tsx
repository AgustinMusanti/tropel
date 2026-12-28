import { CONFIG, INFO_ESTILO, sortearPersonaje, type Casa, type Control } from '@vendaval/engine'
import { Fragment, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { despertarSonido } from '../animacion/sonido.ts'
import { CASAS, Emblema } from '../casas.tsx'
import { hayPartidaVieja, mesaGuardada, partidaGuardada, type Mesa } from '../guardado.ts'
import { Icono } from '../iconos.tsx'
import { continuar, empezar } from '../juego.ts'
import { Lamina } from '../mapa/lamina.ts'
import { NOMBRES, ORDEN } from '../nombres.ts'
import { MAPA } from '@vendaval/engine'
import { acostar, iconoOfrecido, ofrecerIcono } from '../pantalla.ts'
import { crearSala, dejarSala, mirarSala, pase, usarSala, volverASala } from '../sala.ts'
import type { SalaVista } from '@vendaval/server/protocolo'
import { Modo, TituloEquipo } from './Equipos.tsx'
import { Reglas } from './Reglas.tsx'
import { EnSala, MiLugar } from './Sala.tsx'
import logo from '../tablero/logo.svg'

const CONTROLES: [Control, string][] = [['humano', 'Persona'], ['tranquilo', 'Bot tranquilo'], ['picante', 'Bot picante']]
type Lugar = Mesa['jugadores'][number]
const otroBot = (js: readonly Lugar[]): Pick<Lugar, 'nombre' | 'estilo'> => { const { nombre, estilo } = sortearPersonaje(js.map((j) => j.nombre), Math.random); return { nombre, estilo } }
const otraPersona = (js: readonly Lugar[]): string => NOMBRES.find((n) => !js.some((j) => j.nombre.trim().toLowerCase() === n.toLowerCase())) ?? `Jugador ${js.length + 1}`
/** Los bots se sortean de nuevo en cada partida. */
const sortearBots = (js: readonly Lugar[]): Lugar[] => js.reduce<Lugar[]>((r, j) => [...r, j.control === 'humano' ? j : { ...j, ...otroBot([...r, ...js.filter((x) => x.control === 'humano')]) }], [])
/** Se recuerda quiénes jugaron, no las opciones: una partida nueva arranca siempre con las de fábrica. */
const inicial = (): Mesa => ({ jugadores: sortearBots(mesaGuardada()?.jugadores ?? [0, 1].map((i) => ({ nombre: NOMBRES[i]!, casa: ORDEN[i]!, control: 'humano' }))), opciones: { ...CONFIG.opciones } })

export function Inicio(): ReactNode {
  const codigo = usarSala((s) => s.codigo)
  // Quien armó la sala lo ve sobre el código, dentro de la invitación.
  const invita = usarSala((s) => !!s.codigo && s.sala?.yo === 0)
  const [modo, setModo] = useState<'portada' | 'local' | 'sala'>('portada')
  /** La mesa que venía armada en una sala, para seguirla en este dispositivo con otra persona. */
  const [traida, setTraida] = useState<Mesa | null>(null)
  const alMismo = (s: SalaVista): void => {
    const js: Lugar[] = s.lugares.map(({ nombre, casa, control, estilo }) => ({ nombre, casa, control, estilo })), lleno = js.length >= (s.opciones.equipos ? CONFIG.equipos.jugadores : CONFIG.jugadoresMax)
    if (lleno) js.pop()
    js.splice(1, 0, { nombre: otraPersona(js), casa: ORDEN.find((c) => !js.some((j) => j.casa === c))!, control: 'humano' })
    dejarSala()
    setTraida({ jugadores: js, opciones: s.opciones })
    setModo('local')
  }
  const volver = (): void => { setTraida(null); setModo('portada') }
  return (
    <main className="inicio">
      <Fondo />
      <div className="papel hoja-inicio">
        {!invita && <h1><img src={logo} alt="Tropel" /></h1>}
        <AgregarAInicio />
        {codigo ? <EnSala alMismo={alMismo} /> : modo === 'local' ? <EsteDispositivo traida={traida} alVolver={volver} /> : modo === 'sala' ? <MiLugar titulo="Tu lugar en la sala" boton="Crear la sala" ocupados={[]} alListo={crearSala} alVolver={volver} /> : <Portada alElegir={setModo} />}
      </div>
    </main>
  )
}

/** Donde no hay pantalla completa (iPhone), jugar desde un ícono propio saca las barras del navegador. Sale una sola vez. */
function AgregarAInicio(): ReactNode {
  const [donde, setDonde] = useState(ofrecerIcono)
  useEffect(() => { if (donde) iconoOfrecido() }, [donde])
  if (!donde) return null
  return (
    <section className="guardada icono-propio">
      <p><strong>Para jugar a pantalla completa, agregalo a inicio.</strong> {donde === 'apple' ? 'En Safari, tocá Compartir y elegí “Agregar a inicio”.' : 'En el menú del navegador, elegí “Agregar a la pantalla principal”.'} Abrilo desde el ícono y ahí entrá a la sala con el código.</p>
      <button type="button" className="boton" onClick={() => setDonde(null)}>Entendido</button>
    </section>
  )
}

function Portada({ alElegir }: { alElegir: (m: 'local' | 'sala') => void }): ReactNode {
  const [guardada] = useState(partidaGuardada)
  const [vieja] = useState(hayPartidaVieja)
  const [propia] = useState(pase)
  const [codigo, setCodigo] = useState('')
  const error = usarSala((s) => s.error)
  const unirse = (ev: FormEvent): void => { ev.preventDefault(); if (codigo.length === 4) mirarSala(codigo) }
  return (
    <>
      {error && <p className="problema" role="alert">{error}</p>}
      {propia && !error && (
        <section className="guardada">
          <p><strong>Tenés un lugar en la sala {propia.codigo}.</strong> Cada uno juega en el suyo.</p>
          <button type="button" className="boton principal" onClick={() => { despertarSonido(); void acostar(); volverASala() }}>Volver a la partida</button>
        </section>
      )}
      {guardada && (
        <section className="guardada">
          <p><strong>Hay una partida empezada.</strong> {guardada.estado.jugadores.map((j) => j.nombre).join(', ')}, ronda {guardada.estado.ronda}.</p>
          <button type="button" className="boton principal" onClick={() => { despertarSonido(); void acostar(); continuar() }}>Continuar</button>
        </section>
      )}
      {vieja && <section className="guardada"><p><strong>Había una partida guardada, pero es de antes.</strong> El mapa cambió y ya no se puede continuar. Empezá otra acá abajo.</p></section>}
      <h2>Nueva partida</h2>
      <div className="modos">
        <button type="button" className="boton" onClick={() => alElegir('local')}><strong>En este dispositivo</strong><span>Se lo van pasando en cada turno.</span></button>
        <button type="button" className="boton" onClick={() => alElegir('sala')}><strong>Cada uno en el suyo</strong><span>Se juntan en una sala con un código.</span></button>
      </div>
      <form className="unirse" onSubmit={unirse}>
        <h2><label htmlFor="codigo">Unirme a una partida</label></h2>
        <input id="codigo" value={codigo} placeholder="Código" autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(ev) => setCodigo(ev.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))} />
        <button type="submit" className="boton" disabled={codigo.length !== 4}>Unirme</button>
      </form>
    </>
  )
}

/** Todos juegan acá: se arma la mesa entera de una vez. */
function EsteDispositivo({ traida, alVolver }: { traida: Mesa | null; alVolver: () => void }): ReactNode {
  const [guardada] = useState(partidaGuardada)
  const [mesa, setMesa] = useState(() => traida ?? inicial())
  const { jugadores, opciones } = mesa
  const cambiar = (i: number, c: Partial<Lugar>): void => setMesa({ ...mesa, jugadores: jugadores.map((j, k) => (k === i ? { ...j, ...c } : j)) })
  /** Al pasar de persona a bot, o al revés, cambia también quién es. */
  const manejar = (i: number, control: Control): void => {
    const eraBot = jugadores[i]!.control !== 'humano', otros = jugadores.filter((_, k) => k !== i)
    cambiar(i, control === 'humano' ? { control, estilo: null, ...(eraBot && { nombre: otraPersona(otros) }) } : { control, ...(!eraBot && otroBot(otros)) })
  }
  const libres = ORDEN.filter((c) => !jugadores.some((j) => j.casa === c))
  const nombres = jugadores.map((j) => j.nombre.trim().toLowerCase())
  const falta = nombres.some((n) => !n) ? 'Falta un nombre.'
    : new Set(nombres).size < nombres.length ? 'Hay dos nombres iguales.'
      : !jugadores.some((j) => j.control === 'humano') ? 'Tiene que jugar al menos una persona.' : null
  const otroMas = (js: Lugar[]): Lugar[] => [...js, {
    ...otroBot(js),
    casa: ORDEN.find((c) => !js.some((j) => j.casa === c))!, control: 'tranquilo',
  }]
  const unaPersona = (js: Lugar[]): Lugar[] => [...js, { nombre: otraPersona(js), casa: ORDEN.find((c) => !js.some((j) => j.casa === c))!, control: 'humano' }]
  const enEquipos = opciones.equipos, cuatro = CONFIG.equipos.jugadores
  // En equipos la mesa es siempre de cuatro: los dos primeros contra los otros dos.
  const cambiarModo = (equipos: boolean): void => {
    let js = jugadores
    while (equipos && js.length < cuatro) js = otroMas(js)
    setMesa({ jugadores: js, opciones: { ...opciones, equipos } })
  }
  /** Cambia de lugar con quien está a la misma altura en el otro equipo. */
  const cruzar = (i: number): void => { const k = (i + 2) % cuatro; setMesa({ ...mesa, jugadores: jugadores.map((j, n) => (n === i ? jugadores[k]! : n === k ? jugadores[i]! : j)) }) }
  const filas = jugadores.map((j, i) => ({ j, i }))
  return (
    <form onSubmit={(ev) => { ev.preventDefault(); if (falta) return; void acostar(); empezar({ ...mesa, jugadores: jugadores.map(({ nombre, casa, control, estilo }, i) => ({ nombre: nombre.trim(), casa, control, estilo: control === 'humano' ? null : estilo ?? null, ...(enEquipos && { equipo: i < 2 ? 0 : 1 }) })) }) }}>
      <h2>Nueva partida</h2>
      <Modo equipos={enEquipos} sobran={jugadores.length > cuatro} alCambiar={cambiarModo} />
      {(enEquipos ? [filas.slice(0, 2), filas.slice(2)] : [filas]).map((grupo, g) => <Fragment key={g}>{enEquipos && <TituloEquipo cual={g} />}<ul className={`lugares ${!enEquipos && jugadores.length <= CONFIG.jugadoresMin ? 'justos' : ''}`}>
        {grupo.map(({ j, i }) => {
          const c = CASAS[j.casa]
          return (
            <li key={j.casa} style={{ '--casa': c.color, '--sobre': c.sobre } as CSSProperties}>
              <button type="button" className="sello" aria-label={`Emblema ${c.nombre}. Cambiar`} disabled={!libres.length} onClick={() => cambiar(i, { casa: siguiente(j.casa, libres) })}><Emblema casa={j.casa} /></button>
              {j.control !== 'humano' && j.estilo ? <button type="button" className="personaje" aria-label={`${j.nombre}, bot ${INFO_ESTILO[j.estilo].nombre.toLowerCase()}. Cambiar por otro`} onClick={() => cambiar(i, otroBot(jugadores))}><strong>{j.nombre}</strong><small>{INFO_ESTILO[j.estilo].nombre}</small></button> : <input value={j.nombre} maxLength={12} aria-label={`Nombre del jugador ${i + 1}`} autoComplete="off" spellCheck={false} onChange={(ev) => cambiar(i, { nombre: ev.target.value })} />}
              <select value={j.control} aria-label={`Quién maneja a ${j.nombre || `jugador ${i + 1}`}`} onChange={(ev) => manejar(i, ev.target.value as Control)}>
                {CONTROLES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
              {enEquipos ? <button type="button" className="quitar" aria-label={`Pasar a ${j.nombre || `jugador ${i + 1}`} al otro equipo`} onClick={() => cruzar(i)}><Icono de="cambiar" /></button> : <button type="button" className="quitar" aria-label={`Sacar a ${j.nombre || `jugador ${i + 1}`}`} disabled={jugadores.length <= CONFIG.jugadoresMin} onClick={() => setMesa({ ...mesa, jugadores: jugadores.filter((_, k) => k !== i) })}><Icono de="cerrar" /></button>}
            </li>
          )
        })}
      </ul></Fragment>)}
      {!enEquipos && jugadores.length < CONFIG.jugadoresMax && <div className="sumar-bots">
        <button type="button" className="boton callado sumar" onClick={() => setMesa({ ...mesa, jugadores: unaPersona(jugadores) })}><Icono de="mas" />Sumar persona</button>
        <button type="button" className="boton callado sumar" onClick={() => setMesa({ ...mesa, jugadores: otroMas(jugadores) })}><Icono de="mas" />Sumar bot</button>
      </div>}
      {jugadores.some((j) => j.control !== 'humano') && <p className="aclaracion">Tocá el nombre de un bot para que venga otro.</p>}
      <Reglas opciones={opciones} alCambiar={(c) => setMesa({ ...mesa, opciones: { ...opciones, ...c } })} />
      <div className="arrancar">
          <button type="button" className="boton callado" onClick={alVolver}>Volver</button>
        {falta ? <p role="status">{falta}</p> : guardada && <p>Reemplaza la que está empezada.</p>}
        <button type="submit" className={`boton ${guardada ? '' : 'principal'}`} disabled={falta !== null}>Empezar</button>
      </div>
    </form>
  )
}
/** La próxima casa libre, dando la vuelta. */
const siguiente = (casa: Casa, libres: readonly Casa[]): Casa => {
  const i = ORDEN.indexOf(casa)
  return [...ORDEN.slice(i + 1), ...ORDEN.slice(0, i)].find((c) => libres.includes(c)) ?? casa
}

/** El atlas de fondo, sin dueños. */
function Fondo(): ReactNode {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!
    new Lamina(el, 1.5).poner({})
    const medir = (): void => { el.style.transform = `translate(-50%, -50%) scale(${Math.max(innerWidth / MAPA.ancho, innerHeight / MAPA.alto) * 1.06})` }
    medir()
    addEventListener('resize', medir)
    return () => removeEventListener('resize', medir)
  }, [])
  return <div className="fondo" aria-hidden="true"><div className="lamina" ref={ref} style={{ width: MAPA.ancho, height: MAPA.alto }} /></div>
}
