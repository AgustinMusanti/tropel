/**
 * El reloj del turno cuando se juega en este dispositivo. En una sala lo maneja el servidor, y acá solo se descuenta para mostrarlo.
 * El motor no sabe de horas: al llegar a cero recibe `tiempo_agotado`.
 */
import { claveDelReloj, segundosDe, type Tablero } from '@vendaval/engine'
import { sonar } from './animacion/sonido.ts'
import { faltaPasar, guardarReloj, jugar, leFaltaMirar, turnoDe, usarJuego, type Reloj } from './juego.ts'

/** Milisegundos que quedan ahora mismo. */
export const queda = (r: Reloj): number => Math.max(0, r.resta - (r.desde === null ? 0 : Math.max(0, performance.now() - r.desde)))
/** Desde cuántos segundos cambia de color y desde cuántos suena. En el reparto hay 20 por país: los avisos son proporcionales. */
export const avisos = (t: Tablero): { apura: number; suena: number } => (t.fase === 'eleccion' ? { apura: 10, suena: 5 } : { apura: 30, suena: 10 })

let alarma = 0
function alDia(): void {
  const j = usarJuego.getState(), { estado } = j
  if (j.enLinea || j.ensayo) return
  const segundos = j.pantalla === 'partida' ? segundosDe(estado) : 0, yo = turnoDe(estado)
  const humano = estado.jugadores[yo]!.control === 'humano'
  // Corre solo mientras alguien puede jugar: ni durante los dados, ni hasta tocar "Soy…", ni con la pantalla apagada.
  const corre = segundos > 0 && humano && !j.animando && !document.hidden && !faltaPasar(estado, j.presente) && leFaltaMirar(estado, j.vieron) === null
  const r = j.reloj, clave = claveDelReloj(estado)
  if (j.pantalla !== 'partida') { if (r?.desde != null) poner({ ...r, resta: queda(r), desde: null }); return }
  if (!segundos || !humano) { if (r) poner(null); return }
  if (r?.clave === clave && (r.desde !== null) === corre) return
  poner({ clave, jugador: yo, resta: r?.clave === clave ? queda(r) : segundos * 1000, desde: corre ? performance.now() : null })
}
function poner(reloj: Reloj | null): void {
  clearTimeout(alarma)
  usarJuego.setState({ reloj })
  if (reloj?.desde != null) alarma = window.setTimeout(() => void jugar({ tipo: 'tiempo_agotado', jugador: reloj.jugador }), reloj.resta)
}
/** El tic de los últimos segundos: uno por segundo, para todos los que miran. */
let ultimo = -1
function tic(): void {
  const { reloj: r, estado, pantalla, animando } = usarJuego.getState()
  if (!r || r.desde === null || pantalla !== 'partida' || animando || document.hidden) return
  const s = Math.ceil(queda(r) / 1000)
  if (s === ultimo) return
  ultimo = s
  if (s > 0 && s <= avisos(estado).suena) sonar('tic')
}
export function encenderReloj(): void {
  usarJuego.subscribe(alDia)
  document.addEventListener('visibilitychange', alDia)
  // Recargar no regala tiempo.
  addEventListener('pagehide', guardarReloj)
  setInterval(tic, 200)
}
