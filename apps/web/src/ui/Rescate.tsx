import { Component, type ReactNode } from 'react'
import logo from '../tablero/logo.svg'

/** Si algo falla al dibujar, React saca todo y queda la pantalla vacía. Acá se explica y se ofrece salida. */
export class Rescate extends Component<{ children: ReactNode }, { fallo: boolean }> {
  override state = { fallo: false }
  static getDerivedStateFromError(): { fallo: boolean } { return { fallo: true } }
  override render(): ReactNode {
    if (!this.state.fallo) return this.props.children
    return (
      <div className="marco">
        <main className="inicio">
          <div className="papel hoja-inicio">
            <h1><img src={logo} alt="Tropel" /></h1>
            <p className="problema" role="alert">Algo falló y no se puede mostrar la partida. Probá recargar. Si vuelve a pasar, andá al inicio y empezá otra.</p>
            <div className="arrancar">
              <button type="button" className="boton callado" onClick={() => location.assign('/')}>Ir al inicio</button>
              <button type="button" className="boton" onClick={() => location.reload()}>Recargar</button>
            </div>
          </div>
        </main>
      </div>
    )
  }
}
