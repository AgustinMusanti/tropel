import { CONFIG, type Casa, type Control } from '@vendaval/engine'
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { despertarSonido } from '../animacion/sonido.ts'
import { CASAS, Emblema } from '../casas.tsx'
import { hayPartidaVieja, mesaGuardada, partidaGuardada, type Mesa } from '../guardado.ts'
import { Icono } from '../iconos.tsx'
import { continuar, empezar } from '../juego.ts'
import { Lamina } from '../mapa/lamina.ts'
import { NOMBRES, ORDEN } from '../nombres.ts'
import { MAPA } from '@vendaval/engine'
import { acostar, iconoOfrecido, ofrecerIcono } from '../pantalla.ts'
import { crearSala, mirarSala, pase, usarSala, volverASala } from '../sala.ts'
import { Reglas } from './Reglas.tsx'
import { EnSala, MiLugar } from './Sala.tsx'

const CONTROLES: [Control, string][] = [['humano', 'Persona'], ['tranquilo', 'Bot tranquilo'], ['picante', 'Bot picante']]
type Lugar = Mesa['jugadores'][number]
/** Se recuerda quiénes jugaron, no las opciones: una partida nueva arranca siempre con viento, tácticas y comandante apagados. */
const inicial = (): Mesa => ({ jugadores: mesaGuardada()?.jugadores ?? [0, 1].map((i) => ({ nombre: NOMBRES[i]!, casa: ORDEN[i]!, control: 'humano' })), opciones: { ...CONFIG.opciones } })

export function Inicio(): ReactNode {
  const codigo = usarSala((s) => s.codigo)
  const [modo, setModo] = useState<'portada' | 'local' | 'sala'>('portada')
  const volver = (): void => setModo('portada')
  return (
    <main className="inicio">
      <Fondo />
      <div className="papel hoja-inicio">
        <h1>Vendaval</h1>
        <AgregarAInicio />
        {codigo ? <EnSala /> : modo === 'local' ? <EsteDispositivo alVolver={volver} /> : modo === 'sala' ? <MiLugar titulo="Tu lugar en la sala" boton="Crear la sala" ocupados={[]} alListo={crearSala} alVolver={volver} /> : <Portada alElegir={setModo} />}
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
function EsteDispositivo({ alVolver }: { alVolver: () => void }): ReactNode {
  const [guardada] = useState(partidaGuardada)
  const [mesa, setMesa] = useState(inicial)
  const { jugadores, opciones } = mesa
  const cambiar = (i: number, c: Partial<Lugar>): void => setMesa({ ...mesa, jugadores: jugadores.map((j, k) => (k === i ? { ...j, ...c } : j)) })
  const libres = ORDEN.filter((c) => !jugadores.some((j) => j.casa === c))
  const nombres = jugadores.map((j) => j.nombre.trim().toLowerCase())
  const falta = nombres.some((n) => !n) ? 'Falta un nombre.'
    : new Set(nombres).size < nombres.length ? 'Hay dos nombres iguales.'
      : !jugadores.some((j) => j.control === 'humano') ? 'Tiene que jugar al menos una persona.' : null
  const sumar = (): void => {
    const nombre = NOMBRES.find((n) => !nombres.includes(n.toLowerCase())) ?? `Jugador ${jugadores.length + 1}`
    setMesa({ ...mesa, jugadores: [...jugadores, { nombre, casa: libres[0]!, control: 'tranquilo' }] })
  }
  return (
    <form onSubmit={(ev) => { ev.preventDefault(); if (falta) return; void acostar(); empezar({ ...mesa, jugadores: jugadores.map((j) => ({ ...j, nombre: j.nombre.trim() })) }) }}>
      <h2>Nueva partida</h2>
      <ul className={`lugares ${jugadores.length <= CONFIG.jugadoresMin ? 'justos' : ''}`}>
        {jugadores.map((j, i) => {
          const c = CASAS[j.casa]
          return (
            <li key={j.casa} style={{ '--casa': c.color, '--sobre': c.sobre } as CSSProperties}>
              <button type="button" className="sello" aria-label={`Emblema ${c.nombre}. Cambiar`} disabled={!libres.length} onClick={() => cambiar(i, { casa: siguiente(j.casa, libres) })}><Emblema casa={j.casa} /></button>
              <input value={j.nombre} maxLength={12} aria-label={`Nombre del jugador ${i + 1}`} autoComplete="off" spellCheck={false} onChange={(ev) => cambiar(i, { nombre: ev.target.value })} />
              <select value={j.control} aria-label={`Quién maneja a ${j.nombre || `jugador ${i + 1}`}`} onChange={(ev) => cambiar(i, { control: ev.target.value as Control })}>
                {CONTROLES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
              <button type="button" className="quitar" aria-label={`Sacar a ${j.nombre || `jugador ${i + 1}`}`} disabled={jugadores.length <= CONFIG.jugadoresMin} onClick={() => setMesa({ ...mesa, jugadores: jugadores.filter((_, k) => k !== i) })}><Icono de="cerrar" /></button>
            </li>
          )
        })}
      </ul>
      {jugadores.length < CONFIG.jugadoresMax && <button type="button" className="boton callado sumar" onClick={sumar}><Icono de="mas" />Sumar jugador</button>}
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
