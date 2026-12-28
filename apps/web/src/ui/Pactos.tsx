import { comoJuega, nombreCorto, CONFIG, hayPactos, motivoNoProponer, motivoNoResponder, motivoNoRomper, otraParte, pactoDe, pactoEntre, propuestaDe, propuestasPara, rondasDePacto, type Vista } from '@vendaval/engine'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { CASAS } from '../casas.tsx'
import { jugar, turnoDe, usarJuego } from '../juego.ts'
import { decirBot } from '../nombres.ts'

const rondas = (n: number): string => (n === 1 ? '1 ronda' : `${n} rondas`)

/** Quién es un bot y cómo juega. */
function Caracter({ vista: v, de }: { vista: Vista; de: number }): ReactNode {
  const j = v.jugadores[de]!
  return j.estilo && <div className="caracter-bot"><p><strong>{j.nombre}</strong> <span>{decirBot(j)}</span></p><p>{comoJuega(j.estilo, { ...v.opciones, pactos: hayPactos(v) })}</p></div>
}

/** Lo que se puede tratar con un jugador, y cómo juega si es un bot. Se abre tocando su escudo y cuelga de su placa. */
export function Trato({ vista: v, con, x, alCerrar }: { vista: Vista; con: number; x: number; alCerrar: () => void }): ReactNode {
  const caja = useRef<HTMLElement>(null), animando = usarJuego((j) => j.animando || j.enviando)
  const [seguro, setSeguro] = useState(false)
  useEffect(() => {
    // Se cierra con cualquier toque afuera, sin comérselo. Los escudos se ocupan solos.
    const afuera = (ev: Event): void => { const t = ev.target as Element; if (!caja.current?.contains(t) && !t.closest('.tocar-escudo')) alCerrar() }
    const tecla = (ev: KeyboardEvent): void => { if (ev.key === 'Escape') alCerrar() }
    document.addEventListener('pointerdown', afuera, true)
    document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('pointerdown', afuera, true); document.removeEventListener('keydown', tecla) }
  }, [alCerrar])
  const yo = v.yo, puedo = yo !== null && turnoDe(v) === yo, n = (id: number): string => nombreCorto(v.jugadores[id]!.nombre)
  const suyo = pactoDe(v, con), nuestro = yo === null || yo === con ? null : pactoEntre(v, yo, con)
  const mio = yo === con ? suyo : nuestro
  const hacer = (a: Parameters<typeof jugar>[0]): void => { alCerrar(); void jugar(a) }
  const contenido = (): ReactNode => {
    if (mio) {
      const otro = n(otraParte(mio, yo!)), no = motivoNoRomper(v, yo!)
      if (mio.estado === 'roto') return <p>Se rompió el pacto con <strong>{otro}</strong>. Van a poder atacarse cuando termine este turno.</p>
      return (
        <>
          <p><strong>Tenés un pacto con {otro}.</strong> {rondasDePacto(v, mio) === 1 ? 'Queda' : 'Quedan'} {rondas(rondasDePacto(v, mio))} sin atacarse ni dispararse.</p>
          {!puedo ? <p className="aclaracion">Lo podés romper en tu turno.</p> : seguro
            ? <><p>Se enteran todos, y recién vas a poder atacar en tu próximo turno.</p><div className="botones"><button type="button" className="boton principal" disabled={animando} onClick={() => hacer({ tipo: 'romper_pacto', jugador: yo! })}>Romperlo</button><button type="button" className="boton" onClick={alCerrar}>Dejarlo</button></div></>
            : no ? <p className="aclaracion">{no}</p> : <div className="botones"><button type="button" className="boton" onClick={() => setSeguro(true)}>Romper el pacto</button></div>}
        </>
      )
    }
    if (con === yo) {
      const dicha = propuestaDe(v, yo)
      return <p>{dicha ? <>Le propusiste un pacto a <strong>{n(dicha.a)}</strong>. Contesta en su turno.</> : <><strong>No tenés ningún pacto.</strong> Para proponer uno, tocá el escudo de otro jugador en tu turno.</>}</p>
    }
    if (suyo) return <p><strong>{n(suyo.de)} y {n(suyo.a)} tienen un pacto</strong>{suyo.estado === 'roto' ? ', pero se acaba de romper.' : `. Les ${rondasDePacto(v, suyo) === 1 ? 'queda' : 'quedan'} ${rondas(rondasDePacto(v, suyo))}.`}</p>
    if (!puedo) return <p><strong>{n(con)} no tiene ningún pacto.</strong> En tu turno le podés proponer uno.</p>
    if (motivoNoResponder(v, yo, con) === null) return <Respuesta v={v} de={con} alCerrar={alCerrar} />
    const no = motivoNoProponer(v, yo, con)
    return no ? <p>{no}</p> : (
      <>
        <p><strong>Pacto con {n(con)}:</strong> {rondas(CONFIG.pactos.rondas)} sin atacarse ni dispararse. Lo ven todos.</p>
        <div className="botones"><button type="button" className="boton principal" disabled={animando} onClick={() => hacer({ tipo: 'proponer_pacto', jugador: yo, rival: con })}>Proponer</button></div>
      </>
    )
  }
  return <section ref={caja} className="papel explica trato" style={{ '--x': `${x}px` } as CSSProperties} aria-label={hayPactos(v) ? `Pactos: ${n(con)}` : n(con)}><Caracter vista={v} de={con} />{hayPactos(v) && contenido()}</section>
}

function Respuesta({ v, de, alCerrar }: { v: Vista; de: number; alCerrar?: () => void }): ReactNode {
  const ocupado = usarJuego((j) => j.enviando), yo = v.yo!
  const responder = (acepta: boolean): void => { alCerrar?.(); void jugar({ tipo: 'responder_pacto', jugador: yo, rival: de, acepta }) }
  return (
    <>
      <p><strong>{nombreCorto(v.jugadores[de]!.nombre)} te propone un pacto:</strong> {rondas(CONFIG.pactos.rondas)} sin atacarse.</p>
      <div className="botones"><button type="button" className="boton principal" disabled={ocupado} onClick={() => responder(true)}>Aceptar</button><button type="button" className="boton" disabled={ocupado} onClick={() => responder(false)}>Rechazar</button></div>
    </>
  )
}

/** Al empezar el turno propio, lo que hay para contestar. No frena la jugada: si nadie contesta, la propuesta vence. */
export function Propuesta({ vista: v }: { vista: Vista }): ReactNode {
  const animando = usarJuego((j) => j.animando), yo = v.yo
  const de = yo === null || turnoDe(v) !== yo || animando ? undefined : propuestasPara(v, yo).find((p) => motivoNoResponder(v, yo, p.de) === null)?.de
  return <div className="ausentes trata" role="status">{de !== undefined && <div className="papel" key={de}><Respuesta v={v} de={de} /></div>}</div>
}

interface Tramo { clave: string; a: number; b: number; y: number; casas: [string, string]; roto: boolean; nudo: number }
/** Una soga trenzada con los dos colores cuelga de escudo a escudo mientras dura el pacto. Al romperse quedan las dos puntas. */
export function Lazos({ vista: v, lista }: { vista: Vista; lista: RefObject<HTMLOListElement | null> }): ReactNode {
  const [tramos, setTramos] = useState<Tramo[]>([])
  const firmes = hayPactos(v) ? v.pactos.filter((p) => p.estado !== 'propuesto') : []
  const clave = firmes.map((p) => `${p.de}${p.a}${p.estado}`).join()
  useLayoutEffect(() => {
    const ol = lista.current
    if (!ol || !clave) { setTramos([]); return }
    const medir = (): void => setTramos(firmes.map((p, i) => {
      const li = (id: number): HTMLElement => ol.children[v.orden.indexOf(id)] as HTMLElement
      const medio = (e: HTMLElement): number => e.offsetLeft + 4 + Number.parseFloat(getComputedStyle(e.querySelector('.escudo')!).width) / 2
      const [a, b] = [li(p.de), li(p.a)].sort((m, n) => m.offsetLeft - n.offsetLeft) as [HTMLElement, HTMLElement]
      const casas = (a === li(p.de) ? [p.de, p.a] : [p.a, p.de]).map((id) => CASAS[v.jugadores[id]!.casa].color) as [string, string]
      return { clave: `${p.de}-${p.a}`, a: medio(a), b: medio(b), y: a.offsetTop + a.offsetHeight, casas, roto: p.estado === 'roto', nudo: 9 + i * 5 }
    }))
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(ol)
    return () => ro.disconnect()
  }, [clave, lista, v.orden])
  return (
    <svg className="lazos" aria-hidden="true">
      {tramos.map((t) => {
        const m = (t.a + t.b) / 2, hondo = t.y + t.nudo * 2, fondo = t.y + t.nudo + 1
        const soga = (d: string, clase = ''): ReactNode => <g className={clase}><path d={d} className="borde" /><path d={d} stroke={t.casas[0]} /><path d={d} stroke={t.casas[1]} strokeDasharray="5 5" /></g>
        return t.roto
          ? <g key={`${t.clave}r`}>{soga(`M${t.a} ${t.y}q3 8 1 ${t.nudo + 9}`, 'punta')}{soga(`M${t.b} ${t.y}q-3 8 -1 ${t.nudo + 9}`, 'punta otra')}</g>
          : <g key={t.clave} className="firme">{soga(`M${t.a} ${t.y}Q${m} ${hondo} ${t.b} ${t.y}`)}<circle cx={m} cy={fondo - 1} r="5" fill={t.casas[0]} /><path d={`M${m - 3} ${fondo - 3}l6 4M${m + 3} ${fondo - 3}l-6 4`} className="cruce" /></g>
      })}
    </svg>
  )
}
