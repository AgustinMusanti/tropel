import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { CASAS, DefsEmblemas } from './casas.tsx'
import { DefsSimbolos } from './iconos.tsx'
import { faltaPasar, posibles, turnoDe, usarJuego, vistaDe } from './juego.ts'
import { Mapa } from './mapa/Mapa.tsx'
import { relatar } from './relato.ts'
import { PanelAccion } from './ui/Accion.tsx'
import { Cartas } from './ui/Cartas.tsx'
import { Final } from './ui/Final.tsx'
import { Franja } from './ui/Franja.tsx'
import { Inicio } from './ui/Inicio.tsx'
import { Secretos } from './ui/Mano.tsx'
import { Opciones } from './ui/Opciones.tsx'
import { Traspaso } from './ui/Traspaso.tsx'
import { PanelViento } from './ui/Viento.tsx'

export function App({ barra }: { barra?: ReactNode }): ReactNode {
  const pantalla = usarJuego((j) => j.pantalla)
  return (
    <>
      <svg width="0" height="0" aria-hidden="true" className="defs"><defs><DefsEmblemas /><DefsSimbolos /></defs></svg>
      {pantalla === 'inicio' ? <Inicio /> : <Partida barra={barra} />}
    </>
  )
}

function Partida({ barra }: { barra?: ReactNode }): ReactNode {
  const estado = usarJuego((j) => j.estado), mesa = usarJuego((j) => j.mesa), eventos = usarJuego((j) => j.eventos), marcas = usarJuego((j) => j.marcas)
  const desde = usarJuego((j) => j.desde), hacia = usarJuego((j) => j.hacia), modo = usarJuego((j) => j.modo)
  const animando = usarJuego((j) => j.animando), presente = usarJuego((j) => j.presente)
  const [ventana, setVentana] = useState<'opciones' | 'cartas' | null>(null)
  const vista = useMemo(() => vistaDe(estado, mesa, presente), [estado, mesa, presente])
  const objetivos = useMemo(() => (animando ? [] : posibles(vista, desde, modo)), [vista, desde, modo, animando])
  // El registro cuenta el final recién cuando se terminó de ver.
  const [contado, setContado] = useState('')
  const ultimo = useMemo(() => relatar(eventos, vista).at(-1) ?? '', [eventos, estado])
  if (!animando && contado !== ultimo) setContado(ultimo)
  const casa = CASAS[vista.jugadores[turnoDe(vista)]!.casa]
  const pasar = !barra && !animando && faltaPasar(estado, presente), fin = !barra && !animando && estado.fase === 'fin'
  return (
    <main className={`mesa ${barra ? 'es-demo' : ''}`} data-jugadores={vista.jugadores.length} data-viento={vista.opciones.viento} style={{ '--casa': casa.color, '--sobre': casa.sobre } as CSSProperties}>
      <h1 className="solo-lector">Vendaval</h1>
      <Mapa vista={vista} desde={animando ? null : desde} hacia={animando ? null : hacia} objetivos={objetivos} />
      <Franja vista={vista} registro={contado} alAbrirOpciones={() => setVentana('opciones')} />
      {vista.opciones.viento && <PanelViento viento={vista.viento} pronostico={vista.pronostico} ronda={vista.ronda} />}
      {barra ?? <div className="pie">
        {!pasar && !fin && <Secretos vista={vista} alUsarCartas={() => setVentana('cartas')} />}
        {!pasar && !fin && <PanelAccion vista={vista} desde={desde} hacia={hacia} modo={modo} />}
      </div>}
      {pasar && <Traspaso vista={vista} novedades={eventos.slice(marcas[turnoDe(vista)] ?? 0)} />}
      {fin && <Final vista={vista} />}
      {ventana === 'opciones' && <Opciones alCerrar={() => setVentana(null)} />}
      {ventana === 'cartas' && !pasar && vista.yo === turnoDe(vista) && <Cartas vista={vista} alCerrar={() => setVentana(null)} />}
    </main>
  )
}
