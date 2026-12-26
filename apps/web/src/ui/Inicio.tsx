import { CONFIG, type Casa, type Control, type Opciones } from '@vendaval/engine'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CASAS, Emblema } from '../casas.tsx'
import { hayPartidaVieja, mesaGuardada, partidaGuardada, type Mesa } from '../guardado.ts'
import { Icono } from '../iconos.tsx'
import { continuar, empezar } from '../juego.ts'
import { Lamina } from '../mapa/lamina.ts'
import { NOMBRES, ORDEN } from '../nombres.ts'
import { MAPA } from '@vendaval/engine'

const CONTROLES: [Control, string][] = [['humano', 'Persona'], ['tranquilo', 'Bot tranquilo'], ['picante', 'Bot picante']]
const OPCIONES: [keyof Opciones, string, string][] = [
  ['repartoAlAzar', 'Reparto rápido al azar', 'Los países salen sorteados en vez de elegirse de a uno.'],
  ['viento', 'Viento', 'Cambia cada ronda y abre o cierra las rutas por mar.'],
  ['tacticas', 'Cartas tácticas', 'Cada carta tiene además un efecto. Una por turno.'],
  ['comandante', 'Comandante', 'Uno por jugador. Mejora un ataque por turno y la defensa.'],
  ['defensaFerrea', 'Defensa férrea', 'El que defiende tira hasta 3 dados en vez de 2.'],
  ['partidaCorta', 'Partida corta', `Termina en ${CONFIG.rondasPartidaCorta} rondas: gana quien sume más países y continentes.`],
]
type Lugar = Mesa['jugadores'][number]
/** Se recuerda quiénes jugaron, no las opciones: una partida nueva arranca siempre con viento, tácticas y comandante apagados. */
const inicial = (): Mesa => ({ jugadores: mesaGuardada()?.jugadores ?? [0, 1].map((i) => ({ nombre: NOMBRES[i]!, casa: ORDEN[i]!, control: 'humano' })), opciones: { ...CONFIG.opciones } })

export function Inicio(): ReactNode {
  const [guardada] = useState(partidaGuardada)
  const [vieja] = useState(hayPartidaVieja)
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
    <main className="inicio">
      <Fondo />
      <div className="papel hoja-inicio">
        <h1>Vendaval</h1>
        {guardada && (
          <section className="guardada">
            <p><strong>Hay una partida empezada.</strong> {guardada.estado.jugadores.map((j) => j.nombre).join(', ')}, ronda {guardada.estado.ronda}.</p>
            <button type="button" className="boton principal" onClick={continuar}>Continuar</button>
          </section>
        )}
        {vieja && <section className="guardada"><p><strong>Había una partida guardada, pero es de antes.</strong> El juego cambió las reglas y ya no se puede continuar. Empezá otra acá abajo.</p></section>}
        <form onSubmit={(ev) => { ev.preventDefault(); if (!falta) empezar({ ...mesa, jugadores: jugadores.map((j) => ({ ...j, nombre: j.nombre.trim() })) }) }}>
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
          <details open={OPCIONES.some(([k]) => opciones[k])}>
            <summary>Opciones de partida</summary>
            {OPCIONES.map(([k, n, texto]) => (
              <label key={k} className="interruptor">
                <span><strong>{n}</strong>{texto}</span>
                <input type="checkbox" role="switch" checked={opciones[k]} onChange={(ev) => setMesa({ ...mesa, opciones: { ...opciones, [k]: ev.target.checked } })} />
              </label>
            ))}
          </details>
          <div className="arrancar">
            {falta ? <p role="status">{falta}</p> : guardada && <p>Reemplaza la que está empezada.</p>}
            <button type="submit" className={`boton ${guardada ? '' : 'principal'}`} disabled={falta !== null}>Empezar</button>
          </div>
        </form>
      </div>
    </main>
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
