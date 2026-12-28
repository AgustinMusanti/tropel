import { nombreCorto, equipoDe, MAPA, NEUTRAL, nombre, quienesGanaron, type Vista } from '@vendaval/engine'
import { memo, useEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { Escenario } from '../animacion/escenario.ts'
import { CASAS, PAPEL, TINTA } from '../casas.tsx'
import { Icono } from '../iconos.tsx'
import { aplicarAMesa, apurar, bajaEnMesa, conectarEscenario, mostrarTirada, seVeLaCarta, tocar, turnoDe, usarJuego } from '../juego.ts'
import { puntoEn } from '../pantalla.ts'
import { Camara } from './camara.ts'
import { Clima } from './Clima.tsx'
import { pintarHoja } from './hoja.ts'
import { Lamina, paisEn } from './lamina.ts'

const OCEANOS: [string, number, number, number?][] = [
  ['Océano Pacífico', 178, 560], ['Océano Atlántico', 672, 540], ['Océano Índico', 1290, 800], ['Océano Pacífico', 1808, 505], ['Océano Ártico', 1330, 46], ['Océano Austral', 1180, 985],
]

const Rotulos = memo(function Rotulos(): ReactNode {
  return (
    <div className="rotulos" aria-hidden="true">
      <span className="norte" style={{ left: 212, top: 841 }}>N</span>
      {OCEANOS.map(([n, x, y], i) => <span key={i} className="oceano" style={{ left: x, top: y }}>{n.replace(' ', '\n')}</span>)}
      {MAPA.regiones.map((r) => (
        <span key={r.id} className="region" style={{ left: r.rotulo[0], top: r.rotulo[1] }}>{r.nombre.replace(' del ', '\ndel ')}<small>+{r.bono} por turno</small></span>
      ))}
    </div>
  )
})
/** En los bordes del mapa, hacia dónde siguen las rutas que dan la vuelta. */
function Bordes({ vivas }: { vivas: readonly string[] }): ReactNode {
  return (
    <div className="rotulos bordes" aria-hidden="true">
      {MAPA.rutas.flatMap((r) => (r.borde === undefined ? [] : [r.entre[1], r.entre[0]].map((id, i) => (
        <span key={r.id + id} className={`${i ? 'derecho' : 'izquierdo'} ${vivas.includes(r.id) ? 'viva' : ''}`} style={{ left: i ? MAPA.ancho - 58 : 24, top: r.borde! - 5 }}>a {nombre(id)}</span>
      ))))}
    </div>
  )
}
const Ficha = memo(function Ficha({ i, tropas, casa, jugador, equipo, comandante, papel, marca, catapulta, castillo }: {
  i: number; tropas: number; casa: string | null; jugador: string; equipo: number | null; comandante: string | null; papel: string; marca: 'niebla' | 'muralla' | null; catapulta: boolean; castillo: boolean
}): ReactNode {
  const t = MAPA.territorios[i]!
  const c = casa ? CASAS[casa as keyof typeof CASAS] : { color: PAPEL, sobre: TINTA }
  return (
    <button
      type="button" className={`ficha ${casa ? '' : 'neutral'} ${tropas ? '' : 'libre'} ${papel}`} style={{ left: t.ficha[0], top: t.ficha[1], '--casa': c.color, '--sobre': c.sobre } as CSSProperties}
      data-equipo={equipo ?? undefined} aria-label={!tropas ? `${t.nombre}, libre` : `${t.nombre}, ${jugador}, ${tropas} ${tropas === 1 ? 'tropa' : 'tropas'}${[marca, castillo && 'castillo', catapulta && 'catapulta'].filter(Boolean).map((x) => `, con ${x}`).join('')}`} onClick={(ev) => { ev.stopPropagation(); tocarSiFueToque(t.id) }}
    >
      <span className="aro-ficha" />
      {castillo && <svg className="torres" viewBox="0 0 60 40" aria-hidden="true"><path d="M3 38V5h4v4h4V5h4v4h4V5h3v11h5v-4h6v4h5V5h3v4h4V5h4v4h4V5h4v33z" /><path className="luz" d="M12.500 14.500v5M47.500 14.500v5" /></svg>}
      <span className="chapa" id={`ficha-${t.id}`}>
        {casa && <svg viewBox="0 0 24 24" aria-hidden="true"><use href={`#emblema-${casa}`} /></svg>}
        {tropas > 0 ? <b>{tropas}</b> : <Icono de="mas" />}
      </span>
      {comandante && <svg className="insignia" viewBox="0 0 24 24" style={{ color: comandante }} aria-hidden="true"><path d="M6 23V2l14 5-14 6" /></svg>}
      {marca && <span className="marca"><Icono de={marca} /></span>}
      {catapulta && <span className="artilleria"><Icono de="catapulta" /></span>}
      <span className="nombre">{t.nombre}</span>
    </button>
  )
})

const pintarUnaVez = (c: HTMLCanvasElement | null): void => { if (c) pintarHoja(c) }

let camara: Camara | null = null
const tocarSiFueToque = (id: string): void => { if (camara?.fueToque() !== false) tocar(id) }

/** Tocar la tierra vale igual que tocar la ficha. */
function tocarTierra(ev: MouseEvent<HTMLElement>): void {
  if (!camara || (ev.target as Element).closest('.lupa')) return
  const { x, y, k } = camara.encuadre, p = puntoEn(ev.currentTarget, ev), id = paisEn((p.x - x) / k, (p.y - y) / k)
  if (id) tocarSiFueToque(id)
}

export function Mapa({ vista, desde, hacia, objetivos, plegado, alPlegar }: { vista: Vista; desde: string | null; hacia: string | null; objetivos: readonly string[]; plegado: boolean; alPlegar: () => void }): ReactNode {
  const marco = useRef<HTMLDivElement>(null), capa = useRef<HTMLDivElement>(null), escena = useRef<HTMLDivElement>(null), papelMapa = useRef<HTMLDivElement>(null), lamina = useRef<Lamina | null>(null)
  const animando = usarJuego((j) => j.animando)

  useEffect(() => {
    const c = new Camara(marco.current!, capa.current!)
    camara = c
    conectarEscenario(new Escenario({
      camara: c, capa: escena.current!, aplicar: aplicarAMesa, baja: bajaEnMesa,
      deJugador: (j) => { const { mesa } = usarJuego.getState(); return MAPA.territorios.filter((t) => mesa[t.id]!.dueno === j).map((t) => t.id) },
      equipoDe: (j) => equipoDe(usarJuego.getState().estado, j), seVeLaCarta, mostrarTirada, nombreDe: (j) => nombreCorto(usarJuego.getState().estado.jugadores[j]?.nombre ?? 'Los neutrales'),
      casaDe: (j) => usarJuego.getState().estado.jugadores[j]?.casa ?? null,
    }))
    const acomodar = (): void => {
      const { desde: d, hacia: h, estado } = usarJuego.getState()
      // En el reparto todavía no hay nada propio: se arranca por el medio del mapa.
      if (estado.fase === 'eleccion') return c.inicial([MAPA.territorios.find((t) => t.id === 'italia')!.ficha])
      const foco = [d, h].flatMap((id) => (id ? [MAPA.territorios.find((t) => t.id === id)!.ficha] : []))
      c.inicial(foco.length ? foco : MAPA.territorios.filter((t) => usarJuego.getState().mesa[t.id]!.dueno === turnoDe(usarJuego.getState().estado)).slice(0, 1).map((t) => t.ficha))
    }
    acomodar()
    const ro = new ResizeObserver(acomodar)
    ro.observe(marco.current!)
    return () => { ro.disconnect(); c.cerrar(); conectarEscenario(null); camara = null }
  }, [])

  const antes = useRef(plegado)
  useEffect(() => { if (antes.current !== plegado) { antes.current = plegado; camara?.reacomodar(260) } }, [plegado])

  useEffect(() => {
    lamina.current ??= new Lamina(papelMapa.current!)
    lamina.current.poner(Object.fromEntries(MAPA.territorios.map(({ id }) => {
      const d = vista.territorios[id]!.dueno
      return [id, d === NEUTRAL ? null : CASAS[vista.jugadores[d]!.casa].color]
    })))
  }, [vista.territorios])

  const eligiendo = desde !== null || objetivos.length > 0
  const papel = (id: string): string => (!eligiendo ? '' : id === desde ? 'origen' : id === hacia ? 'destino' : objetivos.includes(id) ? 'posible' : 'ajeno')
  const vivas = MAPA.rutas.filter((r) => desde && r.entre.includes(desde) && r.entre.some((id) => id === hacia || objetivos.includes(id))).map((r) => r.id)
  const comandantes = new Map(vista.jugadores.flatMap((j) => (j.comandante.territorio ? [[j.comandante.territorio, CASAS[j.casa].color] as const] : [])))
  return (
    <div className="mapa" ref={marco} data-reparto={vista.fase === 'eleccion'} data-eligiendo={eligiendo && !animando} onPointerDownCapture={() => { if (animando) apurar() }} onClick={tocarTierra}>
      <div className="capa" ref={capa} style={{ width: MAPA.ancho, height: MAPA.alto }}>
        <div className="mar"><canvas ref={pintarUnaVez} /><div className="oleaje" /></div>
        <div className="lamina" ref={papelMapa} />
        <Clima terreno={vista.terreno} />
        <svg className="rutas" width={MAPA.ancho} height={MAPA.alto} viewBox={`0 0 ${MAPA.ancho} ${MAPA.alto}`} aria-hidden="true">
          {MAPA.rutas.map((r) => <path key={r.id} d={r.path} />)}
        </svg>
        {eligiendo && (
          <svg className="realces" width={MAPA.ancho} height={MAPA.alto} viewBox={`0 0 ${MAPA.ancho} ${MAPA.alto}`} aria-hidden="true">
            {MAPA.rutas.map((r) => desde && hacia && r.entre.includes(desde) && r.entre.includes(hacia) && <path key={r.id} d={r.path} className="ruta-elegida" />)}
            {MAPA.territorios.filter((t) => papel(t.id) !== 'ajeno').map((t) => <path key={t.id} d={t.path} className={`realce ${papel(t.id)}`} />)}
          </svg>
        )}
        {vista.fase === 'fin' && !animando && (
          <svg className="tinte fijo" width={MAPA.ancho} height={MAPA.alto} viewBox={`0 0 ${MAPA.ancho} ${MAPA.alto}`} aria-hidden="true" >
            {MAPA.territorios.filter((t) => quienesGanaron(vista).includes(vista.territorios[t.id]!.dueno)).map((t) => <path key={t.id} d={t.path} style={{ '--casa': CASAS[vista.jugadores[vista.territorios[t.id]!.dueno]!.casa].color } as CSSProperties} />)}
          </svg>
        )}
        <Rotulos />
        <Bordes vivas={vivas} />
        <Barquitos />
        <div className="fichas" role="group" aria-label="Países">
          {MAPA.territorios.map((t, i) => {
            const s = vista.territorios[t.id]!, j = s.dueno === NEUTRAL ? null : vista.jugadores[s.dueno]!
            return <Ficha key={t.id} i={i} tropas={s.tropas} casa={j?.casa ?? null} jugador={j?.nombre ?? 'neutral'} equipo={j?.equipo ?? null} comandante={comandantes.get(t.id) ?? null} papel={papel(t.id)} marca={s.niebla ? 'niebla' : s.muralla ? 'muralla' : null} catapulta={s.catapulta} castillo={s.castillo} />
          })}
        </div>
        <div className="escena" ref={escena} aria-hidden="true" />
      </div>
      <div className="lupa">
        <button type="button" onClick={() => camara?.zoom(1.4)} aria-label="Acercar"><Icono de="mas" /></button>
        <button type="button" onClick={() => camara?.zoom(1 / 1.4)} aria-label="Alejar"><Icono de="menos" /></button>
        <button type="button" onClick={() => camara?.todo(320)} aria-label="Ver todo el mapa"><Icono de="encuadrar" /></button>
        <button type="button" className="plegar" onClick={alPlegar} aria-expanded={!plegado} aria-label={plegado ? 'Mostrar el panel' : 'Plegar el panel'}><Icono de={plegado ? 'desplegar' : 'plegar'} /></button>
      </div>
    </div>
  )
}

/** Dos veleros que cruzan muy despacio las zonas vacías del mar. */
const Barquitos = memo(function Barquitos(): ReactNode {
  return [[250, 650, 'uno'], [1240, 905, 'dos']].map(([x, y, n]) => (
    <div key={n} className={`barquito ${n}`} style={{ left: x, top: y }} aria-hidden="true">
      <svg viewBox="0 0 60 50" width="60" height="50"><path d="M30 4v31M32 7c11 6 14 14 13 26-5-2-9-2-13-2zM28 11c-7 6-10 12-10 20 4-1 7-1 10-1z" /><path d="M8 36c14 4 30 4 44 0-2 6-5 9-10 10H18C13 45 10 42 8 36z" className="casco-chico" /></svg>
    </div>
  ))
})
