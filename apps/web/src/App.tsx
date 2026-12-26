import { objetivosDeAtaque, type Casa } from '@vendaval/engine'
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { CASAS, DefsEmblemas } from './casas.tsx'
import { escenaDeMuestra } from './demo.ts'
import { Mapa } from './mapa/Mapa.tsx'
import { relatar } from './relato.ts'
import { PanelAccion } from './ui/Accion.tsx'
import { PanelCasas } from './ui/Casas.tsx'
import { Secretos } from './ui/Mano.tsx'
import { PanelViento } from './ui/Viento.tsx'

export function App(): ReactNode {
  const escena = useMemo(escenaDeMuestra, [])
  const { vista } = escena
  const [desde, setDesde] = useState<string | null>(escena.desde)
  const [hacia, setHacia] = useState<string | null>(escena.hacia)
  const activo = vista.orden[vista.puesto]!
  const objetivos = useMemo(() => (desde ? objetivosDeAtaque(vista, activo, desde) : []), [vista, activo, desde])
  const registro = useMemo(() => relatar(escena.eventos, vista).slice(-4).reverse(), [escena, vista])

  const tocar = (id: string): void => {
    if (objetivos.includes(id)) return setHacia(id)
    setHacia(null)
    setDesde(id !== desde && vista.territorios[id]!.dueno === activo && vista.territorios[id]!.tropas > 1 ? id : null)
  }
  const casa: Casa = vista.jugadores[activo]!.casa
  return (
    <main className="mesa" data-fase={vista.fase} data-jugadores={vista.jugadores.length} style={{ '--casa': CASAS[casa].color, '--sobre': CASAS[casa].sobre } as CSSProperties}>
      <svg width="0" height="0" aria-hidden="true" className="defs"><defs><DefsEmblemas /></defs></svg>
      <h1 className="solo-lector">Vendaval</h1>
      <Mapa vista={vista} desde={desde} hacia={hacia} objetivos={objetivos} alTocar={tocar} />
      <PanelCasas vista={vista} />
      <PanelViento viento={vista.viento} pronostico={vista.pronostico} ronda={vista.ronda} />
      <PanelAccion vista={vista} desde={desde} hacia={hacia} />
      <Secretos vista={vista} />
      <section className="papel registro" aria-label="Registro de partida"><ol>{registro.map((l, i) => <li key={i}>{l}</li>)}</ol></section>
    </main>
  )
}
