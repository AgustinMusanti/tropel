import { conexion, MAPA, NEUTRAL, rutaAbierta, territorio, type RutaMapa, type Vista } from '@vendaval/engine'
import { memo, useRef, type CSSProperties, type ReactNode } from 'react'
import { CASAS, DefsTramas, PAPEL } from '../casas.tsx'
import { Icono } from '../iconos.tsx'
import { texturaAguada } from './aguada.ts'
import { RELIEVE } from './relieve.datos.ts'
import { usarEncuadre } from './usarEncuadre.ts'

/** Dónde va el nombre de cada región: siempre en el mar, como en una carta. */
const ROTULOS: Record<string, [number, number]> = {
  bruma: [432, 482], cardal: [405, 676], ferral: [545, 62], marejada: [835, 590], vidrial: [1432, 594], corona: [896, 92],
}

const Mar = memo(function Mar(): ReactNode {
  return (
    <g>
      {[...RELIEVE.isobatas].reverse().map((d, i) => <path key={i} d={d} className={`isobata isobata-${i}`} />)}
    </g>
  )
})

function Marco(): ReactNode {
  // Borde graduado de carta: tramos alternados, como la escala de latitud.
  const T = 50, { ancho, alto } = MAPA
  return (
    <g className="marco" fill="none">
      <rect x="-34" y="-34" width={ancho + 68} height={alto + 68} />
      <rect x="-22" y="-22" width={ancho + 44} height={alto + 44} />
      <g className="escala" strokeDasharray={`${T} ${T}`}>
        <path d={`M0 -28H${ancho}M0 ${alto + 28}H${ancho}`} /><path d={`M-28 0V${alto}M${ancho + 28} 0V${alto}`} />
      </g>
    </g>
  )
}

function Ruta({ r, abierta, popa, elegida }: { r: RutaMapa; abierta: boolean; popa: boolean; elegida: boolean }): ReactNode {
  const [x, y] = r.medio
  return (
    <g className={`ruta ${abierta ? 'abierta' : 'cerrada'} ${popa ? 'popa' : ''} ${elegida ? 'elegida' : ''}`}>
      <path d={r.path} className="ruta-lecho" />
      <path d={r.path} className="ruta-trazo" />
      <g transform={`translate(${x} ${y})`} className="ruta-sello">
        <circle r="13" />
        {abierta
          ? <path d="M0 -8V8M-4 -4.500 0 -8.500 4 -4.500M-4 4.500 0 8.500 4 4.500" transform={r.eje === 'EO' ? 'rotate(90)' : undefined} />
          : <path d="M-5 -5 5 5M5 -5-5 5" />}
      </g>
    </g>
  )
}

export interface PropsMapa {
  vista: Vista
  desde: string | null
  hacia: string | null
  objetivos: readonly string[]
  alTocar: (id: string) => void
}

export function Mapa({ vista, desde, hacia, objetivos, alTocar }: PropsMapa): ReactNode {
  const marco = useRef<HTMLDivElement>(null)
  const foco = desde && hacia ? [territorio(desde).ficha, territorio(hacia).ficha] as const : null
  const { enc, todo, zoom, fueToque } = usarEncuadre(marco, foco)
  // Las fichas crecen al alejarse para que el número se lea siempre.
  const ficha = Math.min(1.75, Math.max(0.8, 0.86 / enc.k))
  const activo = vista.orden[vista.puesto]!
  const comandantes = new Map(vista.jugadores.flatMap((j) => (j.comandante.territorio ? [[j.comandante.territorio, j]] : [])))
  const rutaElegida = desde && hacia ? conexion(vista, activo, desde, hacia) : null

  const papel = (id: string): string => {
    if (!desde) return ''
    if (id === desde) return 'origen'
    if (id === hacia) return 'destino'
    return objetivos.includes(id) ? 'posible' : 'ajeno'
  }
  const color = (id: string): string => {
    const d = vista.territorios[id]!.dueno
    return d === NEUTRAL ? PAPEL : CASAS[vista.jugadores[d]!.casa].color
  }

  return (
    <div className="mapa" ref={marco} data-viento={vista.viento}>
      <div className="oleaje" aria-hidden="true" />
      <svg
        className="carta" width={MAPA.ancho} height={MAPA.alto} viewBox={`0 0 ${MAPA.ancho} ${MAPA.alto}`}
        style={{ transform: `translate(${enc.x}px, ${enc.y}px) scale(${enc.k})`, '--ficha': ficha } as CSSProperties}
        role="group" aria-label="Mapa del archipiélago"
      >
        <defs>
          <g className="tramas"><DefsTramas /></g>
          <pattern id="aguada" width="340" height="340" patternUnits="userSpaceOnUse"><image href={texturaAguada()} width="340" height="340" /></pattern>
          {MAPA.territorios.map((t) => <clipPath key={t.id} id={`recorte-${t.id}`}><path d={t.path} /></clipPath>)}
        </defs>
        <Mar />
        <Marco />
        {MAPA.regiones.map((r) => {
          const [x, y] = ROTULOS[r.id]!
          return (
            <text key={r.id} x={x} y={y} className="rotulo-region">
              {r.nombre}<tspan className="rotulo-bono" x={x} dy="25">{`+${r.bono} tropas`}</tspan>
            </text>
          )
        })}
        {MAPA.rutas.map((r) => (
          <Ruta
            key={r.id} r={r} abierta={rutaAbierta(vista, r, activo)} popa={vista.viento === 'popa'}
            elegida={rutaElegida?.via === 'mar' && rutaElegida.ruta.id === r.id}
          />
        ))}

        {MAPA.costas.map((c) => <path key={c.masa} d={c.path} className="orilla" />)}
        {MAPA.territorios.map((t) => {
          const s = vista.territorios[t.id]!
          const casa = s.dueno === NEUTRAL ? null : vista.jugadores[s.dueno]!.casa
          return (
            <g
              key={t.id} className={`territorio ${papel(t.id)}`} role="button" tabIndex={0}
              aria-label={`${t.nombre}, ${casa ? vista.jugadores[s.dueno]!.nombre : 'Clanes Libres'}, ${s.tropas} tropas`}
              onClick={() => fueToque() && alTocar(t.id)}
              onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alTocar(t.id) } }}
            >
              <path d={t.path} fill={color(t.id)} />
              {casa && <path d={t.path} fill={`url(#trama-${casa})`} className="trama" />}
              {/* Tinta que se junta contra el borde, como en una aguada. */}
              <path d={t.path} className="charco" stroke={casa ? CASAS[casa].color : '#b9b08a'} clipPath={`url(#recorte-${t.id})`} />
            </g>
          )
        })}
        {MAPA.costas.map((c) => <path key={c.masa} d={c.path} fill="url(#aguada)" className="aguada" />)}
        <g className="cotas">{RELIEVE.cotas.map((d, i) => <path key={i} d={d} />)}</g>
        <g className="fronteras">
          {MAPA.fronteras.map((f) => <path key={f.entre.join()} d={f.path} className={f.regional ? 'regional' : undefined} />)}
          {MAPA.costas.map((c) => <path key={c.masa} d={c.path} className="costa" />)}
        </g>
        {desde && MAPA.territorios.filter((t) => ['origen', 'destino', 'posible'].includes(papel(t.id))).map((t) => (
          <path key={t.id} d={t.path} className={`realce ${papel(t.id)}`} />
        ))}

        {desde && hacia && <Flecha a={territorio(desde).ficha} b={territorio(hacia).ficha} />}
        {MAPA.territorios.map((t) => {
          const s = vista.territorios[t.id]!
          const duenio = s.dueno === NEUTRAL ? null : vista.jugadores[s.dueno]!
          const cmd = comandantes.get(t.id)
          const c = duenio ? CASAS[duenio.casa] : { color: '#f6f4e6', sobre: '#10282f' }
          return (
            <g key={t.id} transform={`translate(${t.ficha[0]} ${t.ficha[1]})`} className={`puesto ${papel(t.id)}`}>
              <g className="ficha" style={{ color: c.sobre }}>
                {cmd && (
                  <g className="estandarte" style={{ color: CASAS[cmd.casa].color }}>
                    <path d="M0 -17V-50" className="asta" /><path d="M0 -50 27 -41.500 0 -33z" fill="currentColor" />
                  </g>
                )}
                <rect x={duenio ? -31 : -20} y="-19" width={duenio ? 62 : 40} height="38" rx="19" fill={c.color} />
                {duenio && <use href={`#emblema-${duenio.casa}`} x="-25" y="-12" width="24" height="24" />}
                <text x={duenio ? 13 : 0} y="8.500">{s.tropas}</text>
                <text y="39" className="nombre">{t.nombre}</text>
              </g>
            </g>
          )
        })}
      </svg>
      <div className="lupa">
        <button type="button" onClick={() => zoom(1.35)} aria-label="Acercar"><Icono de="mas" /></button>
        <button type="button" onClick={() => zoom(1 / 1.35)} aria-label="Alejar"><Icono de="menos" /></button>
        <button type="button" onClick={todo} aria-label="Ver todo el mapa"><Icono de="encuadrar" /></button>
      </div>
    </div>
  )
}

/** Pincelada de tinta: fina donde sale, cargada donde llega. */
function Flecha({ a, b }: { a: [number, number]; b: [number, number] }): ReactNode {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy)
  const u = [dx / l, dy / l] as const, n = [-u[1], u[0]] as const
  // El nombre va debajo de la ficha: del lado de abajo hay que dejar más aire.
  const [sale, llega] = u[1] > 0.3 ? [56, 34] : u[1] < -0.3 ? [30, 60] : [44, 46]
  const en = (t: number, o: number): string => {
    // Curva suave: comba proporcional al largo.
    const comba = Math.sin(Math.PI * Math.min(1, t)) * Math.min(26, l * 0.13)
    const p = sale + (l - sale - llega) * t
    return `${(a[0] + u[0] * p + n[0] * (comba + o)).toFixed(1)} ${(a[1] + u[1] * p + n[1] * (comba + o)).toFixed(1)}`
  }
  // La punta mide siempre lo mismo, sea corto o largo el recorrido.
  const largo = l - sale - llega
  const cuello = 1 - Math.min(0.5, 26 / largo), ala = cuello - 5 / largo
  const cuerpo = `M${en(0, -1.5)}Q${en(cuello / 2, -5)} ${en(cuello, -7)}L${en(ala, -18)}L${en(1, 0)}L${en(ala, 18)}L${en(cuello, 7)}Q${en(cuello / 2, 5)} ${en(0, 1.5)}Z`
  return <path d={cuerpo} className="flecha" />
}
