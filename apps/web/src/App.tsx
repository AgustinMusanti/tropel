import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { nivelDe } from './animacion/nivel.ts'
import { ambientar, cerrarMusica, musicar } from './animacion/sonido.ts'
import { CASAS, DefsEmblemas } from './casas.tsx'
import { DefsSimbolos } from './iconos.tsx'
import { usarPantalla } from './pantalla.ts'
import { DefsEscudo } from './tablero/Escudo.tsx'
import { Marco } from './tablero/Marco.tsx'
import { faltaPasar, leFaltaMirar, posibles, turnoDe, usarJuego, vistaDe } from './juego.ts'
import { Objetivo } from './ui/Objetivo.tsx'
import { Cumplido } from './ui/Metas.tsx'
import { Mapa } from './mapa/Mapa.tsx'
import { relatar } from './relato.ts'
import { PanelAccion } from './ui/Accion.tsx'
import { Cartas } from './ui/Cartas.tsx'
import { Final } from './ui/Final.tsx'
import { Ausentes, TeToca } from './ui/EnLinea.tsx'
import { Franja } from './ui/Franja.tsx'
import { Inicio } from './ui/Inicio.tsx'
import { Secretos } from './ui/Mano.tsx'
import { Propuesta } from './ui/Pactos.tsx'
import { Opciones } from './ui/Opciones.tsx'
import { SeAcabo } from './ui/Reloj.tsx'
import { SinSonido } from './ui/Sonido.tsx'
import { Traspaso } from './ui/Traspaso.tsx'

export function App({ barra }: { barra?: ReactNode }): ReactNode {
  const pantalla = usarJuego((j) => j.pantalla), vertical = usarPantalla((x) => x.vertical)
  // Se juega siempre acostado: si el celular quedó parado, se gira todo lo que está adentro.
  return (
    <div className="marco" data-girado={vertical && pantalla === 'partida'}>
      <svg width="0" height="0" aria-hidden="true" className="defs"><defs><DefsEmblemas /><DefsSimbolos /><DefsEscudo /></defs></svg>
      {pantalla === 'inicio' ? <Inicio /> : <Partida barra={barra} />}
    </div>
  )
}

function Partida({ barra }: { barra?: ReactNode }): ReactNode {
  const estado = usarJuego((j) => j.estado), mesa = usarJuego((j) => j.mesa), clima = usarJuego((j) => j.clima), eventos = usarJuego((j) => j.eventos), marcas = usarJuego((j) => j.marcas)
  const desde = usarJuego((j) => j.desde), hacia = usarJuego((j) => j.hacia), modo = usarJuego((j) => j.modo)
  const animando = usarJuego((j) => j.animando), enLinea = usarJuego((j) => j.enLinea), presente = usarJuego((j) => j.presente), vieron = usarJuego((j) => j.vieron)
  const [ventana, setVentana] = useState<'opciones' | 'cartas' | null>(null)
  // En el celular el panel se puede plegar para ver más mapa. Vuelve solo cuando hace falta decidir algo.
  const [plegado, setPlegado] = useState(false), pide = hacia !== null || modo !== null || estado.turno.pendiente !== null || estado.fase === 'carta'
  const tocaAca = vistaDe(estado, mesa, presente, clima).yo === turnoDe(estado)
  useEffect(() => { if (tocaAca) setPlegado(false) }, [tocaAca, pide, estado.fase])
  const [propuesta, setPropuesta] = useState<number[]>([])
  const vista = useMemo(() => vistaDe(estado, mesa, presente, clima), [estado, mesa, presente, clima])
  const objetivos = useMemo(() => (animando && estado.fase !== 'eleccion' ? [] : posibles(vista, desde, modo)), [vista, desde, modo, animando, estado.fase])
  // El registro cuenta el final recién cuando se terminó de ver.
  const [contado, setContado] = useState('')
  const ultimo = useMemo(() => relatar(eventos, vista).at(-1) ?? '', [eventos, estado])
  if (!animando && contado !== ultimo) setContado(ultimo)
  // El terreno se escucha apenas, de fondo, y cambia con la ronda.
  const sopla = vista.opciones.terreno && estado.fase !== 'fin' ? clima.terreno : null
  useEffect(() => { ambientar(sopla) }, [sopla])
  // La música va con lo que se está mostrando, así no se adelanta a los dados. En las páginas de prueba no hay.
  const musica = nivelDe(vista), ensayo = usarJuego((j) => j.ensayo)
  useEffect(() => { if (ensayo) return; if (musica) musicar(musica); else if (!animando) cerrarMusica() }, [musica, ensayo, animando])
  useEffect(() => () => { ambientar(null); musicar(null) }, [])
  const mira = barra ? null : leFaltaMirar(estado, vieron)
  const casa = CASAS[vista.jugadores[mira ?? turnoDe(vista)]!.casa]
  const pasar = !barra && !animando && faltaPasar(estado, presente), fin = !barra && !animando && estado.fase === 'fin'
  // Si el tiempo se terminó con las cartas abiertas, no pueden quedar a la vista de quien sigue.
  const deQuien = turnoDe(vista)
  useEffect(() => { setVentana((v) => (v === 'cartas' ? null : v)) }, [deQuien])
  return (
    <main className={`mesa ${barra ? 'es-demo' : ''} ${enLinea ? 'en-linea' : ''}`} data-jugadores={vista.jugadores.length} data-equipos={vista.opciones.equipos} data-terreno={vista.opciones.terreno} data-plegado={plegado} style={{ '--casa': casa.color, '--sobre': casa.sobre } as CSSProperties}>
      <h1 className="solo-lector">Vendaval</h1>
      <Mapa vista={vista} desde={animando ? null : desde} hacia={animando ? null : hacia} objetivos={objetivos} plegado={plegado} alPlegar={() => setPlegado(!plegado)} />
      <Marco />
      <Franja vista={vista} registro={contado} alAbrirOpciones={() => setVentana('opciones')} />
      {barra ?? <div className="pie">
        {!pasar && !fin && mira === null && <Secretos vista={vista} alUsarCartas={() => { setPropuesta([]); setVentana('cartas') }} />}
        {!pasar && !fin && mira === null && <PanelAccion vista={vista} desde={desde} hacia={hacia} modo={modo} alCanjear={(trio) => { setPropuesta(trio); setVentana('cartas') }} />}
      </div>}
      {!barra && !pasar && !fin && mira === null && <Cumplido vista={vista} />}
      {enLinea && <><TeToca vista={vista} /><Ausentes /></>}
      {!barra && !pasar && !fin && <Propuesta vista={vista} />}
      {mira !== null && 'azar' in estado && (presente === mira ? <Objetivo estado={estado} quien={mira} /> : <Traspaso vista={vista} quien={mira} novedades={[]} />)}
      {pasar && <Traspaso vista={vista} quien={turnoDe(vista)} novedades={eventos.slice(marcas[turnoDe(vista)] ?? 0)} />}
      {fin && <Final vista={vista} />}
      <SeAcabo />
      {!barra && <SinSonido />}
      {ventana === 'opciones' && <Opciones alCerrar={() => setVentana(null)} />}
      {ventana === 'cartas' && !pasar && vista.yo === turnoDe(vista) && <Cartas vista={vista} propuesta={propuesta} alCerrar={() => setVentana(null)} />}
    </main>
  )
}
