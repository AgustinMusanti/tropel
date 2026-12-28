/** La partida local se guarda sola en este dispositivo, después de cada jugada. */
import { estadoAlDia, eventosAlDia, IDS, seActualiza, VERSION, type Casa, type Control, type Estado, type Estilo, type Evento, type Opciones } from '@vendaval/engine'

export interface Guardada { v: 1; estado: Estado; eventos: Evento[]; marcas: number[]; vieron?: number[]; reloj?: { clave: string; resta: number } }
export interface Mesa { jugadores: { nombre: string; casa: Casa; control: Control; equipo?: number; estilo?: Estilo | null }[]; opciones: Opciones }
const PARTIDA = 'vendaval.partida', MESA = 'vendaval.mesa'

function leer(clave: string): unknown {
  try { return JSON.parse(localStorage.getItem(clave) ?? 'null') } catch { return null }
}
function escribir(clave: string, valor: unknown): boolean {
  try { localStorage.setItem(clave, JSON.stringify(valor)); return true } catch { return false }
}
/** Falso si el navegador no deja guardar (sin espacio o modo privado). */
export const guardarPartida = (g: Guardada): boolean => escribir(PARTIDA, g)
export const borrarPartida = (): void => { try { localStorage.removeItem(PARTIDA) } catch { /* no había nada que borrar */ } }

/** Quedó una partida de cuando el juego tenía otro mapa u otras reglas: no se puede seguir, y hay que decirlo. */
export function hayPartidaVieja(): boolean {
  const e = (leer(PARTIDA) as Partial<Guardada> | null)?.estado as { version?: unknown; fase?: unknown } | undefined
  return typeof e?.version === 'number' && e.version < VERSION && !seActualiza(e.version) && e.fase !== 'fin'
}
/** Una partida de otra versión o dañada se ignora: mejor empezar de nuevo que romperse a mitad de turno. */
export function partidaGuardada(): Guardada | null {
  const g = leer(PARTIDA) as Partial<Guardada> | null
  const e = g?.estado
  const sirve = g?.v === 1 && !!e && seActualiza(e.version) && e.fase !== 'fin' && Array.isArray(g.eventos) && Array.isArray(e.jugadores)
    && e.jugadores.length >= 2 && Array.isArray(e.mazo) && !!e.turno && !!e.territorios && IDS.every((id) => Number.isInteger(e.territorios[id]?.tropas))
  const r = g?.reloj, reloj = typeof r?.clave === 'string' && typeof r.resta === 'number' ? { reloj: { clave: r.clave, resta: r.resta } } : {}
  return sirve ? { ...reloj, v: 1, estado: estadoAlDia(e), eventos: eventosAlDia(g.eventos!), marcas: Array.isArray(g.marcas) ? g.marcas : [], vieron: Array.isArray(g.vieron) ? g.vieron : [] } : null
}
export const guardarMesa = (m: Mesa): void => { escribir(MESA, m) }
export function mesaGuardada(): Mesa | null {
  const m = leer(MESA) as Mesa | null
  return m && Array.isArray(m.jugadores) && m.jugadores.length >= 2 && m.jugadores.length <= 6 && !!m.opciones ? m : null
}
