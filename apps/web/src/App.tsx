import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { CASAS, DefsEmblemas } from './casas.tsx'
import { BarraDemo } from './DemoCombate.tsx'
import { DefsSimbolos } from './iconos.tsx'
import { posibles, usarJuego, vistaDe } from './juego.ts'
import { Mapa } from './mapa/Mapa.tsx'
import { relatar } from './relato.ts'
import { PanelAccion } from './ui/Accion.tsx'
import { Franja } from './ui/Franja.tsx'
import { Secretos } from './ui/Mano.tsx'
import { Opciones } from './ui/Opciones.tsx'
import { PanelViento } from './ui/Viento.tsx'

export function App({ demo = false }: { demo?: boolean }): ReactNode {
  const estado = usarJuego((j) => j.estado), mesa = usarJuego((j) => j.mesa), eventos = usarJuego((j) => j.eventos)
  const desde = usarJuego((j) => j.desde), hacia = usarJuego((j) => j.hacia), animando = usarJuego((j) => j.animando)
  const [opciones, setOpciones] = useState(false)
  const vista = useMemo(() => vistaDe(estado, mesa), [estado, mesa])
  const objetivos = useMemo(() => (animando ? [] : posibles(vista, desde)), [vista, desde, animando])
  // El registro cuenta el final recién cuando se terminó de ver.
  const [contado, setContado] = useState('')
  const ultimo = useMemo(() => relatar(eventos, vista).at(-1) ?? '', [eventos, estado])
  if (!animando && contado !== ultimo) setContado(ultimo)
  const casa = CASAS[vista.jugadores[vista.orden[vista.puesto]!]!.casa]
  return (
    <main className={`mesa ${demo ? 'es-demo' : ''}`} data-jugadores={vista.jugadores.length} data-viento={vista.opciones.viento} style={{ '--casa': casa.color, '--sobre': casa.sobre } as CSSProperties}>
      <svg width="0" height="0" aria-hidden="true" className="defs"><defs><DefsEmblemas /><DefsSimbolos /></defs></svg>
      <h1 className="solo-lector">Vendaval</h1>
      <Mapa vista={vista} desde={animando ? null : desde} hacia={animando ? null : hacia} objetivos={objetivos} />
      <Franja vista={vista} registro={contado} alAbrirOpciones={() => setOpciones(true)} />
      {vista.opciones.viento && <PanelViento viento={vista.viento} pronostico={vista.pronostico} ronda={vista.ronda} />}
      {demo ? <BarraDemo /> : (
        <div className="pie"><Secretos vista={vista} /><PanelAccion vista={vista} estado={estado} desde={desde} hacia={hacia} /></div>
      )}
      <Opciones abierto={opciones} alCerrar={() => setOpciones(false)} />
    </main>
  )
}
