import { nombreCorto,
  catapultasListas, companeroDe, CONFIG, condicionesDe, debeCanjear, IDS, INFO_OBRA, motivoNoBono, motivoNoConstruir, motivoNoDisparar, OBRAS, obrasDe, cuantosTiene, cupoDe, INFO_TACTICA, nombre, nombreDueno, NEUTRAL, pronosticoAtaque, sonCompaneros, valorCanje, type Blanco, type Fase, type Obra, type Vista,
} from '@vendaval/engine'
import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { caraDado } from '../animacion/figuras.ts'
import type { Tirada as TTirada } from '../animacion/escenario.ts'
import { CASAS, Emblema, PAPEL, TINTA } from '../casas.tsx'
import { Icono } from '../iconos.tsx'
import { apuntar, comparten, elegirModo, jugar, mejorTrio, saltear, turnoDe, usarJuego, type Modo } from '../juego.ts'
import { PESO_CASTILLO, resumenTirada } from '../relato.ts'
import { pesoDelTerreno } from './Terreno.tsx'

const FASES: [Fase, string][] = [['refuerzos', 'Refuerzos'], ['ataque', 'Ataque'], ['reagrupar', 'Reagrupar'], ['carta', 'Carta']]
const cuantas = (n: number): string => `${n} ${n === 1 ? 'tropa' : 'tropas'}`

function Fases({ fase }: { fase: Fase }): ReactNode {
  if (fase === 'eleccion') return <p className="fases"><span className="actual">Reparto</span></p>
  if (fase === 'ubicacion') return <p className="fases"><span className="actual">Ubicación inicial</span></p>
  const i = FASES.findIndex(([f]) => f === fase)
  return (
    <ol className="fases" aria-label="Fases del turno">
      {FASES.filter(([f]) => f !== 'carta' || fase === 'carta').map(([f, n], k) => <li key={f} className={k === i ? 'actual' : k < i ? 'hecha' : ''} aria-current={k === i ? 'step' : undefined}>{n}</li>)}
    </ol>
  )
}
function Cantidad({ texto, valor, min, max, alCambiar }: { texto: string; valor: number; min: number; max: number; alCambiar: (n: number) => void }): ReactNode {
  return (
    <div className="cantidad">
      <span id="cantidad">{texto}</span>
      <button type="button" className="cuadrado" onClick={() => alCambiar(valor - 1)} disabled={valor <= min} aria-label="Una menos"><Icono de="menos" /></button>
      <output aria-labelledby="cantidad">{valor}</output>
      <button type="button" className="cuadrado" onClick={() => alCambiar(valor + 1)} disabled={valor >= max} aria-label="Una más"><Icono de="mas" /></button>
    </div>
  )
}

/** El único panel de jugada: dice qué toca hacer y tiene los botones para hacerlo. */
export function PanelAccion({ vista, desde, hacia, modo, alCanjear }: { vista: Vista; desde: string | null; hacia: string | null; modo: Modo | null; alCanjear: (trio: number[]) => void }): ReactNode {
  const animando = usarJuego((j) => j.animando), aviso = usarJuego((j) => j.aviso), tirada = usarJuego((j) => j.tirada)
  const quien = vista.jugadores[turnoDe(vista)]!, mio = vista.yo === quien.id, enLinea = usarJuego((j) => j.enLinea), enviando = usarJuego((j) => j.enviando)
  return (
    <section className="papel panel-accion" aria-label={mio ? 'Tu jugada' : `Juega ${quien.nombre}`} data-animando={animando || enviando} data-tirada={tirada !== null}>
      {tirada && <Tirada t={tirada} vista={vista} />}
      {enLinea && mio && vista.fase !== 'fin' && <span className="turno-mio">Te toca</span>}
      <Fases fase={vista.fase} />
      {vista.fase === 'eleccion' ? <Eleccion vista={vista} /> : mio
        ? <Contenido key={`${vista.fase}${desde}${hacia}${vista.turno.pendiente?.tipo}${modo?.tipo}`} vista={vista} desde={desde} hacia={hacia} modo={modo} alCanjear={alCanjear} />
        : <div className="jugada">{enLinea ? <p className="indicacion quien-juega" style={{ '--casa': CASAS[quien.casa].color, '--sobre': CASAS[quien.casa].sobre } as CSSProperties}><span className="sello"><Emblema casa={quien.casa} /></span><span>Está jugando <strong>{quien.nombre}</strong></span></p> : <p className="indicacion">Juega <strong>{quien.nombre}</strong>.</p>}<div className="botones">{(!enLinea || animando) && <button type="button" className="boton" disabled={!animando} onClick={saltear}>Saltear</button>}</div></div>}
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {animando && mio && vista.fase !== 'eleccion' && <button type="button" className="tapa" onClick={saltear}><span>Saltear</span></button>}
    </section>
  )
}

/** La última tirada, en chico: por si alguien se la perdió. */
function Tirada({ t, vista }: { t: TTirada; vista: Vista }): ReactNode {
  const fila = (xs: number[], jugador: number, otros: number[], defiende: boolean): ReactNode => {
    const j = vista.jugadores[jugador], c = j ? CASAS[j.casa] : { color: PAPEL, sobre: TINTA }
    const pierde = (i: number): boolean => otros[i] === undefined || (defiende ? otros[i]! > xs[i]! || (t.moralAlta && otros[i] === xs[i]) : xs[i]! < otros[i]! || (!t.moralAlta && otros[i] === xs[i]))
    return <span className="fila-dados" style={{ '--casa': c.color, '--sobre': c.sobre } as CSSProperties}>{xs.map((n, i) => <span key={i} className={`dado ${pierde(i) ? 'pierde' : ''}`} dangerouslySetInnerHTML={{ __html: caraDado(n) }} />)}</span>
  }
  return (
    <p className="tirada" aria-label={`Última tirada: ${t.dadosAtaque.join(', ')} contra ${t.dadosDefensa.join(', ')}. ${resumenTirada(t, (j) => nombreCorto(vista.jugadores[j]!.nombre))}.`}>
      {fila(t.dadosAtaque, t.atacante, t.dadosDefensa, false)}<span aria-hidden="true">contra</span>{fila(t.dadosDefensa, t.defensor, t.dadosAtaque, true)}
      <strong>{resumenTirada(t, (j) => nombreCorto(vista.jugadores[j]!.nombre))}</strong>
    </p>
  )
}

/** Reparto: el turno cambia a cada toque, así que quién elige tiene que saltar a la vista. */
function Eleccion({ vista: v }: { vista: Vista }): ReactNode {
  const j = v.jugadores[turnoDe(v)]!, u = v.ultimaEleccion, humano = j.control === 'humano', enLinea = usarJuego((x) => x.enLinea), yo = enLinea && v.yo === j.id
  return (
    <div className="jugada eleccion">
      <p className="indicacion" key={j.id}>
        <span className="sello"><Emblema casa={j.casa} /></span>
        <span><strong>{yo ? 'Elegí un país.' : nombreCorto(j.nombre)}</strong>{yo ? ' ' : humano && !enLinea ? ', elegí un país. ' : ' está eligiendo. '}<b>{Math.min(cuantosTiene(v, j.id) + 1, cupoDe(v))} de {cupoDe(v)}</b></span>
      </p>
      {u && (enLinea ? u.jugador === v.yo : v.jugadores[u.jugador]!.control === 'humano') && <div className="botones"><button type="button" className="boton" onClick={() => void jugar({ tipo: 'deshacer', jugador: u.jugador })}>Deshacer {nombre(u.territorio)}</button></div>}
    </div>
  )
}

function Contenido({ vista: v, desde, hacia, modo, alCanjear }: { vista: Vista; desde: string | null; hacia: string | null; modo: Modo | null; alCanjear: (trio: number[]) => void }): ReactNode {
  const yo = turnoDe(v), j = v.jugadores[yo]!, p = v.turno.pendiente
  const maximo = p?.tipo === 'ocupar' ? p.maximo : desde ? Math.max(1, v.territorios[desde]!.tropas - 1) : 1
  const alInicio = p?.tipo === 'ocupar' || v.fase === 'reagrupar' ? maximo : 1
  const [n, setN] = useState(alInicio)
  const [lleva, setLleva] = useState(true)
  useEffect(() => { setN((x) => Math.min(x, maximo)) }, [maximo])
  const boton = (texto: string, alTocar: () => void, clase = '', apagado = false): ReactNode => <button type="button" className={`boton ${clase}`} onClick={alTocar} disabled={apagado}>{texto}</button>
  const conComandante = desde !== null && j.comandante.territorio === desde
    ? <label className="lleva"><input type="checkbox" checked={lleva} onChange={(ev) => setLleva(ev.target.checked)} />Va el comandante</label> : null

  if (modo?.tipo === 'construir') {
    const puede = (o: Obra): boolean => IDS.some((id) => motivoNoConstruir(v, yo, id, o) === null), junta = Math.min(...OBRAS.map((o) => CONFIG.obras[o].costo)) + 1
    return (
      <div className="jugada">
        <p className="indicacion">{modo.obra
          ? <><strong>{INFO_OBRA[modo.obra].nombre}: {cuantas(CONFIG.obras[modo.obra].costo)}.</strong> Tocá el país tuyo donde va.</>
          : OBRAS.some(puede)
            ? <><strong>¿Qué construís?</strong> <span className="detalle">La catapulta dispara hasta a {CONFIG.obras.catapulta.alcance} países de distancia y quita {cuantas(CONFIG.obras.catapulta.bajas)}. El castillo suma {CONFIG.obras.castillo.dados} dado al defender.</span></>
            : <>Para construir, <strong>juntá {cuantas(junta)}</strong> en un país tuyo.</>}</p>
        <div className="botones">
          {!modo.obra && OBRAS.map((o) => <Fragment key={o}>{boton(`${INFO_OBRA[o].nombre}: ${cuantas(CONFIG.obras[o].costo)}`, () => elegirModo({ tipo: 'construir', obra: o }), '', !puede(o))}</Fragment>)}
          {boton('Cancelar', () => elegirModo(null), 'callado')}
        </div>
      </div>
    )
  }
  if (modo?.tipo === 'disparar') {
    const tiro = (blanco: Blanco): (() => void) => () => { if (desde && hacia) void jugar({ tipo: 'disparar', jugador: yo, desde, hacia, blanco }) }
    const da = (blanco: Blanco): boolean => desde !== null && hacia !== null && motivoNoDisparar(v, yo, desde, hacia, blanco) === null
    return (
      <div className="jugada">
        <p className="indicacion">{!desde ? <><strong>Catapulta.</strong> Tocá la que va a disparar.</> : !hacia ? <>¿A quién le tira <strong>{nombre(desde)}</strong>? <span className="detalle">Llega hasta {CONFIG.obras.catapulta.alcance} países de distancia.</span></> : <>De <strong>{nombre(desde)}</strong> a <strong>{nombre(hacia)}</strong>, que tiene {cuantas(v.territorios[hacia]!.tropas)}{v.territorios[hacia]!.castillo && ' y un castillo'}.</>}</p>
        <div className="botones">
          {da('tropas') && boton(`Quitar ${cuantas(Math.min(CONFIG.obras.catapulta.bajas, v.territorios[hacia!]!.tropas - 1))}`, tiro('tropas'), 'principal')}
          {da('castillo') && boton('Destruir el castillo', tiro('castillo'), da('tropas') ? '' : 'principal')}
          {boton('Cancelar', () => elegirModo(null), 'callado')}
        </div>
      </div>
    )
  }
  if (modo) {
    return (
      <div className="jugada">
        <p className="indicacion">{modo.tipo === 'comandante' ? <><strong>Comandante.</strong> Tocá el país tuyo donde lo querés.</> : <><strong>{INFO_TACTICA[modo.tactica].nombre}.</strong> {modo.tactica === 'sabotaje' ? 'Tocá un país enemigo vecino.' : 'Tocá un país tuyo.'}</>}</p>
        <div className="botones">{boton('Cancelar', () => elegirModo(null))}</div>
      </div>
    )
  }
  if (p?.tipo === 'relanzar') {
    return (
      <div className="jugada"><p className="indicacion">Salió <strong>{p.dadosAtaque.join(', ')}</strong> contra <strong>{p.dadosDefensa.join(', ')}</strong>. Tu comandante puede volver a tirar el {Math.min(...p.dadosAtaque)}.</p>
        <div className="botones">{boton('Tirar de nuevo', () => void jugar({ tipo: 'relanzar', jugador: yo, usar: true }), 'principal')}{boton('Dejarlo así', () => void jugar({ tipo: 'relanzar', jugador: yo, usar: false }))}</div></div>
    )
  }
  if (p?.tipo === 'ocupar') {
    return (
      <div className="jugada"><p className="indicacion"><strong>¡{nombre(p.hacia)} es tuyo!</strong> <span className="detalle">Elegí cuántas tropas entran.</span></p>
        <Cantidad texto="Entran" valor={n} min={1} max={p.maximo} alCambiar={setN} />
        {conComandante}
        <div className="botones">{boton('Mover', () => void jugar({ tipo: 'ocupar', jugador: yo, tropas: n, comandante: lleva }), 'principal')}</div></div>
    )
  }
  const mover = j.comandante.reubicable && boton('Mover comandante', () => elegirModo({ tipo: 'comandante' }), 'callado')
  const deshacer = j.deshacer.length > 0 && boton('Deshacer', () => void jugar({ tipo: 'deshacer', jugador: yo }), 'callado')
  if (v.fase === 'ubicacion') {
    return (
      <div className="jugada">
        <p className="indicacion">{j.porUbicar ? <><strong>{cuantas(j.porUbicar)} por ubicar.</strong> Tocá tus países: cada toque suma una.{j.reserva > 0 && ` En la segunda vuelta recibís ${j.reserva} más.`}</> : <>Listo, {j.nombre}. ¿Quedó como querías?</>}</p>
        <div className="botones">
          {j.porUbicar > 0 ? boton('Repartir por mí', () => void jugar({ tipo: 'repartir_por_mi', jugador: yo })) : boton('Confirmar', () => void jugar({ tipo: 'confirmar_ubicacion', jugador: yo }), 'principal')}
          {deshacer}{mover}
        </div>
      </div>
    )
  }
  if (v.fase === 'refuerzos') {
    const cosecha = v.terreno === 'cosecha' && !j.deshacer.length, trio = mejorTrio(v), valor = trio ? valorCanje(j.mano!.filter((c) => trio.includes(c.id)), v.canjes) : null, obligado = debeCanjear(v, j.cantidadCartas)
    return (
      <div className="jugada">
        <p className="indicacion">{obligado ? <><strong>Tenés {CONFIG.manoMaxima} cartas.</strong> Canjeá tres para empezar el turno.</> : j.porUbicar ? <><strong>{cuantas(j.porUbicar)} por ubicar.</strong> {cosecha && `${CONFIG.terreno.tropasCosecha} son de la buena cosecha. `}Tocá un país tuyo por cada una.</> : <>Listo, {j.nombre}. Ya podés atacar.</>}</p>
        <div className="botones">
          {!obligado && boton('Pasar al ataque', () => void jugar({ tipo: 'terminar_refuerzos', jugador: yo }), 'principal', j.porUbicar > 0)}
          {trio && boton(`Canjear por ${valor} tropas`, () => alCanjear(trio), obligado ? 'principal' : '')}
          {!obligado && v.opciones.obras && OBRAS.some((o) => obrasDe(v, yo, o).length < CONFIG.obras[o].porJugador) && boton('Construir', () => elegirModo({ tipo: 'construir', obra: null }))}
          {deshacer}{mover}
        </div>
      </div>
    )
  }
  if (v.fase === 'carta') {
    const nueva = j.mano!.find((c) => v.turno.levantadas.includes(c.id))
    if (!v.turno.levantadas.length) {
      return (
        <div className="jugada levantar">
          <p className="indicacion"><strong>Conquistaste: te toca una carta.</strong> <span className="detalle">Tocá el mazo.</span></p>
          <button type="button" className="mazo" aria-label="Levantar una carta" onClick={() => void jugar({ tipo: 'levantar_carta', jugador: yo })}><Rosa /></button>
        </div>
      )
    }
    // Si el dispositivo se comparte, el botón no puede delatar qué país salió: se usa desde "Usar cartas".
    const sostener = comparten(v)
    return (
      <div className="jugada">
        <p className="indicacion">{sostener ? <><strong>Carta nueva.</strong> <span className="detalle">Mirala manteniendo apretado. Si el país es tuyo, te da {CONFIG.bonoPais} tropas.</span></> : nueva ? <>Levantaste <strong>{nombre(nueva.pais)}</strong>.</> : 'Ya diste tu carta. Terminá el turno.'}</p>
        <div className="botones">
          {!sostener && nueva && motivoNoBono(v, yo, nueva) === null && boton(`+${CONFIG.bonoPais} en ${nombre(nueva.pais)}`, () => void jugar({ tipo: 'usar_bono', jugador: yo, carta: nueva.id }), 'principal')}
          {boton('Terminar turno', () => void jugar({ tipo: 'terminar_turno', jugador: yo }), !sostener && nueva && motivoNoBono(v, yo, nueva) === null ? '' : 'principal')}
        </div>
      </div>
    )
  }
  if (v.fase === 'reagrupar') {
    const socio = companeroDe(v, yo), ayuda = socio !== null && v.jugadores[socio]!.vivo ? nombreCorto(v.jugadores[socio]!.nombre) : null, regalo = hacia !== null && sonCompaneros(v, yo, v.territorios[hacia]!.dueno)
    return (
      <div className="jugada">
        {desde && hacia
          ? <><p className="indicacion">De <strong>{nombre(desde)}</strong> a <strong>{nombre(hacia)}</strong>{regalo && <>. <span className="detalle">Pasan a ser de {ayuda}.</span></>}</p><Cantidad texto="Van" valor={n} min={1} max={maximo} alCambiar={setN} />{!regalo && conComandante}</>
          : <p className="indicacion">{!v.turno.reagrupesRestantes ? 'Ya reagrupaste. Terminá tu turno.' : desde ? `¿A dónde van las tropas de ${nombre(desde)}?` : ayuda ? `Podés mover tropas entre países tuyos conectados, o pasárselas a un vecino de ${ayuda}.` : 'Podés mover tropas entre dos países tuyos conectados.'}</p>}
        <div className="botones">
          {desde && hacia && boton('Mover', () => void jugar({ tipo: 'reagrupar', jugador: yo, desde, hacia, tropas: n, comandante: lleva && !regalo }), 'principal')}
          {deshacer}
          {boton('Terminar turno', () => void jugar({ tipo: 'terminar_turno', jugador: yo }), desde && hacia ? 'callado' : 'principal')}
        </div>
      </div>
    )
  }
  const hay = desde !== null && hacia !== null && v.territorios[desde]!.dueno === yo && v.territorios[hacia]!.dueno !== yo && v.territorios[desde]!.tropas > 1
  return (
    <div className="jugada ataque">
      {hay
        ? <Ataque v={v} desde={desde} hacia={hacia} queda={Math.min(n, maximo)} maximo={maximo} alFrenar={setN} />
        : <p className="indicacion">{desde ? <>¿A quién atacás desde <strong>{nombre(desde)}</strong>?</> : `${j.nombre}, elegí un país tuyo con 2 tropas o más.`}</p>}
      <div className="botones">
        {hay && boton('A fondo', () => void jugar({ tipo: 'atacar', jugador: yo, desde, hacia, modo: 'a_fondo', hastaQuedar: Math.min(n, maximo), usarComandante: true }), 'principal')}
        {hay && boton('Un asalto', () => void jugar({ tipo: 'atacar', jugador: yo, desde, hacia, modo: 'asalto' }))}
        {v.opciones.obras && catapultasListas(v, yo).length > 0 && <button type="button" className="boton tiro" aria-label="Disparar catapulta" onClick={apuntar}><Icono de="catapulta" /><span>Disparar catapulta</span></button>}
        {boton('Terminar ataque', () => void jugar({ tipo: 'terminar_ataque', jugador: yo }), 'callado')}
      </div>
    </div>
  )
}

function Ataque({ v, desde, hacia, queda, maximo, alFrenar }: { v: Vista; desde: string; hacia: string; queda: number; maximo: number; alFrenar: (n: number) => void }): ReactNode {
  const p = pronosticoAtaque(v, desde, hacia, queda, true), c = condicionesDe(v, desde, hacia), d = v.territorios[hacia]!
  const clima = [pesoDelTerreno(c, v.territorios[desde]!.tropas), c.castillo && PESO_CASTILLO].filter(Boolean).join(' · ')
  const notas = [
    clima, c.comandanteDefiende && 'Lo defiende un comandante: +1 en el primer asalto.', c.muralla && 'Tiene muralla: tira un dado más.',
  ].filter((x): x is string => typeof x === 'string')
  const pct = p > 0.995 && p < 1 ? 99 : p < 0.005 && p > 0 ? 1 : Math.round(p * 100)
  return (
    <>
      <div className="duelo">
        <p className="bando"><strong>{nombre(desde)}</strong><span>{cuantas(v.territorios[desde]!.tropas)}</span></p>
        <Icono de="flecha" />
        <p className="bando"><strong>{nombre(hacia)}</strong><span>{cuantas(d.tropas)}{d.dueno === NEUTRAL ? (d.tropas === 1 ? ' neutral' : ' neutrales') : ` de ${nombreDueno(v, d.dueno)}`}</span></p>
      </div>
      <p className="chance" title={notas.join(' ') || undefined}><strong>{pct} %</strong><span>de conquistar<i className="cual"> {nombre(hacia)}</i>{clima && <em>{clima}</em>}</span></p>
      <Cantidad texto="Frenar si me quedan" valor={queda} min={1} max={maximo} alCambiar={alFrenar} />
      {notas.length > 0 && <p className="notas">{notas.join(' ')}</p>}
    </>
  )
}

/** El dorso de las cartas: la rosa de los vientos del atlas. */
const Rosa = (): ReactNode => <svg viewBox="0 0 40 56" aria-hidden="true"><use href="#dorso" /></svg>
