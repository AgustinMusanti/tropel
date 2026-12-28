import { CONFIG, type Casa } from '@vendaval/engine'
import type { SalaVista } from '@vendaval/server/protocolo'
import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { renderSVG } from 'uqr'
import { CASAS, Emblema } from '../casas.tsx'
import { Icono } from '../iconos.tsx'
import { despertarSonido } from '../animacion/sonido.ts'
import { acostar } from '../pantalla.ts'
import { decirBot, ORDEN } from '../nombres.ts'
import { dejarSala, enSala, entrarASala, linkDe, usarSala } from '../sala.ts'
import logo from '../tablero/logo.svg'
import { METALES, Modo, TituloEquipo } from './Equipos.tsx'
import { prendidas, Reglas, tiempoDe } from './Reglas.tsx'

const colores = (casa: Casa): CSSProperties => ({ '--casa': CASAS[casa].color, '--sobre': CASAS[casa].sobre }) as CSSProperties
const YO = 'vendaval.nombre'

/** Nombre, color y emblema de quien está con este dispositivo. */
export function MiLugar({ titulo, boton, ocupados, alListo, alVolver, entra = false }: {
  titulo: string; boton: string; ocupados: readonly { nombre: string; casa: Casa }[]; alListo: (nombre: string, casa: Casa) => void; alVolver: () => void
  /** Desde acá se pasa a jugar sin otro toque de por medio. */
  entra?: boolean
}): ReactNode {
  const [nombre, setNombre] = useState(() => localStorage.getItem(YO) ?? '')
  const [elegida, setElegida] = useState<Casa | null>(null)
  const error = usarSala((s) => s.error)
  const libre = (c: Casa): boolean => !ocupados.some((l) => l.casa === c)
  const casa = elegida && libre(elegida) ? elegida : ORDEN.find(libre)!
  const listo = nombre.trim().length > 0
  const [toco, setToco] = useState(false)
  return (
    <form onSubmit={(ev) => {
      ev.preventDefault()
      if (!listo) return setToco(true)
      despertarSonido()
      if (entra) void acostar()
      try { localStorage.setItem(YO, nombre.trim()) } catch { /* la próxima lo escribe de nuevo */ }
      alListo(nombre.trim(), casa)
    }}>
      <h2>{titulo}</h2>
      {error && <p className="problema" role="alert">{error}</p>}
      <label className="campo">Tu nombre<input value={nombre} maxLength={12} placeholder="Escribilo acá" autoComplete="off" spellCheck={false} onChange={(ev) => setNombre(ev.target.value)} /></label>
      {toco && !listo && <p className="problema" role="alert">Escribí tu nombre para entrar.</p>}
      <fieldset className="emblemas">
        <legend>Tu color y emblema</legend>
        {ORDEN.map((c) => {
          const de = ocupados.find((l) => l.casa === c)
          return (
            <label key={c} style={colores(c)}>
              <input type="radio" name="casa" aria-label={de ? `${CASAS[c].nombre}: lo tiene ${de.nombre}` : CASAS[c].nombre} checked={casa === c} disabled={!!de} onChange={() => setElegida(c)} />
              <span className="sello"><Emblema casa={c} /></span>
            </label>
          )
        })}
      </fieldset>
      <div className="arrancar">
        <button type="button" className="boton callado" onClick={alVolver}>Volver</button>
        <button type="submit" className="boton principal" style={colores(casa)}>{boton}</button>
      </div>
    </form>
  )
}

/** La sala antes de empezar: elegir lugar, o esperar a los demás. */
const cupo = (s: SalaVista): number => (s.opciones.equipos ? CONFIG.equipos.jugadores : CONFIG.jugadoresMax)
export function EnSala({ alMismo }: { alMismo: (s: SalaVista) => void }): ReactNode {
  const { codigo, sala, conectado, error } = usarSala()
  if (!sala) {
    return (
      <>
        <p className="indicacion" role="status">{error ?? `Entrando a la sala ${codigo}…`}</p>
        <div className="arrancar"><button type="button" className="boton" onClick={dejarSala}>Volver</button></div>
      </>
    )
  }
  if (sala.yo === null) {
    const lleno = sala.empezada ? 'Esa partida ya empezó: no se puede entrar.' : sala.lugares.length >= cupo(sala) && sala.lugares.every((l) => l.control === 'humano') ? 'La sala está llena.' : null
    if (lleno) return <><p className="indicacion" role="status">{lleno}</p><div className="arrancar"><button type="button" className="boton" onClick={dejarSala}>Volver</button></div></>
    return <MiLugar titulo={`Sala ${sala.codigo}, con ${new Intl.ListFormat('es').format(sala.lugares.map((l) => l.nombre))}`} boton="Entrar a la sala" entra ocupados={sala.lugares.filter((l) => l.control === 'humano')} alListo={entrarASala} alVolver={dejarSala} />
  }
  return <Espera sala={sala} yo={sala.yo} conectado={conectado} error={error} alMismo={alMismo} />
}

function Espera({ sala, yo, conectado, error, alMismo }: { sala: SalaVista; yo: number; conectado: boolean; error: string | null; alMismo: (s: SalaVista) => void }): ReactNode {
  const creador = yo === 0, hayLugar = sala.lugares.length < cupo(sala), con = prendidas(sala.opciones, sala.lugares.length)
  const enEquipos = sala.opciones.equipos, filas = sala.lugares.map((l, i) => ({ l, i })), grupos = enEquipos ? [0, 1].map((e) => filas.filter(({ l }) => l.equipo === e)) : [filas]
  const faltan = CONFIG.equipos.jugadores - sala.lugares.length
  const falta = enEquipos ? (faltan > 0 ? (faltan === 1 ? 'Falta uno. Podés sumar un bot.' : `Faltan ${faltan}. Podés sumar bots.`) : grupos.some((g) => g.length !== 2) ? 'Tienen que quedar dos por equipo.' : null) : sala.lugares.length < CONFIG.jugadoresMin ? 'Falta alguien más.' : null
  return (
    <div className="espera">
      {creador ? <Invitacion sala={sala} /> : <h2>Sala {sala.codigo}</h2>}
      <div>
        <Modo equipos={enEquipos} sobran={sala.lugares.length > CONFIG.equipos.jugadores} alCambiar={(equipos) => enSala({ t: 'opciones', opciones: { equipos } })} />
        <h2>Quiénes juegan</h2>
        {grupos.map((grupo, g) => <Fragment key={g}>{enEquipos && <TituloEquipo cual={g} />}<ul className={`lugares sentados ${enEquipos && creador ? 'con-cambio' : ''}`}>
          {grupo.map(({ l, i }) => (
            <li key={l.casa} style={colores(l.casa)}>
              <span className="sello"><Emblema casa={l.casa} /></span>
              <span><strong>{l.nombre}</strong>{i === yo ? ' (vos)' : ''}<small>{l.control !== 'humano' ? decirBot(l) : !l.conectado ? 'Se desconectó, esperando…' : i === 0 ? 'Armó la sala' : 'Listo'}</small></span>
              {(creador || i === yo) && enEquipos && <button type="button" className="quitar cambia" aria-label={`Pasar a ${l.nombre} al equipo ${METALES[1 - l.equipo]}`} onClick={() => enSala({ t: 'cambiar_equipo', lugar: i })}><Icono de="cambiar" /></button>}
              {creador && i > 0 && <button type="button" className="quitar" aria-label={`Sacar a ${l.nombre}`} onClick={() => enSala({ t: 'sacar', lugar: i })}><Icono de="cerrar" /></button>}
            </li>
          ))}
          {enEquipos && grupo.length < 2 && <li className="vacio">Lugar libre</li>}
        </ul></Fragment>)}
        {creador && hayLugar && (
          <div className="sumar-bots">
            <button type="button" className="boton callado sumar" onClick={() => enSala({ t: 'sumar_bot', nivel: 'tranquilo' })}><Icono de="mas" />Bot tranquilo</button>
            <button type="button" className="boton callado sumar" onClick={() => enSala({ t: 'sumar_bot', nivel: 'picante' })}><Icono de="mas" />Bot picante</button>
          </div>
        )}
        {creador && sala.lugares.every((l, i) => i === 0 || l.control !== 'humano') && (
          <div className="misma-compu">
            <button type="button" className="boton" onClick={() => alMismo(sala)}>Jugar en este mismo dispositivo</button>
            <p className="aclaracion">Ponen los nombres acá y se lo van pasando en cada turno. Para jugar cada uno en el suyo, que entren con el QR o el link.</p>
          </div>
        )}
        {creador ? <Reglas opciones={sala.opciones} alCambiar={(opciones) => enSala({ t: 'opciones', opciones })} />
          : <p className="aclaracion">{enEquipos ? `2 contra 2: gana el equipo que junte ${CONFIG.equipos.dominio} países. ` : ''}{con.length ? `Opciones: ${new Intl.ListFormat('es').format(con).toLowerCase()}.` : 'Se juega con las reglas de siempre, sin agregados.'} {sala.opciones.tiempo ? `Hay ${tiempoDe(sala.opciones)}.` : 'Sin límite de tiempo.'}</p>}
        {(error || !conectado) && <p className="problema" role="alert">{conectado ? error : 'Sin conexión. Volviendo a la sala…'}</p>}
        <div className="arrancar">
          {!creador && <p role="status">Esperando a que {sala.lugares[0]!.nombre} empiece.</p>}
          {creador && falta && <p role="status">{falta}</p>}
          <button type="button" className="boton callado" onClick={dejarSala}>{creador ? 'Cerrar la sala' : 'Salir'}</button>
          {creador && <button type="button" className="boton principal" disabled={falta !== null || !conectado} onClick={() => { despertarSonido(); void acostar(); enSala({ t: 'empezar' }) }}>Empezar</button>}
        </div>
      </div>
    </div>
  )
}

function Invitacion({ sala }: { sala: SalaVista }): ReactNode {
  const link = linkDe(sala)
  const qr = useMemo(() => renderSVG(link, { border: 2, ecc: 'M', blackColor: '#3d2a1b', whiteColor: '#fbf4e0' }), [link])
  const [copiado, setCopiado] = useState<boolean | null>(null)
  return (
    <section className="invitacion" aria-label="Para invitar">
      <h1><img src={logo} alt="Tropel" /></h1>
      <p>Código de la sala</p>
      <strong className="codigo" aria-label={[...sala.codigo].join(' ')}>{sala.codigo}</strong>
      <div className="qr" role="img" aria-label="QR para entrar a la sala" dangerouslySetInnerHTML={{ __html: qr }} />
      <p className="link">{link}</p>
      <button type="button" className="boton" onClick={() => void copiar(link).then(setCopiado)}>{copiado ? 'Copiado' : 'Copiar el link'}</button>
      {copiado === false && <p role="status">No pude copiarlo: mantené apretado el link y copialo.</p>}
    </section>
  )
}
/** Fuera de https los navegadores no dejan usar el portapapeles nuevo, y en la red de la casa se juega por http. */
async function copiar(texto: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texto); return true } catch { /* se prueba de la otra forma */ }
  const t = document.createElement('textarea')
  t.value = texto
  t.style.position = 'fixed'
  t.style.opacity = '0'
  document.body.append(t)
  t.select()
  try { return document.execCommand('copy') } catch { return false } finally { t.remove() }
}
