import { CONFIG, cuantosTiene, type Tablero } from '@vendaval/engine'
import type { Nivel } from './musica.ts'

/** Desde cuántos países de llegar a Dominio se pone tensa. */
const CERCA = 3
/**
 * Qué música va con lo que está pasando. Mira solo lo que ve todo el mundo: la fase y los países de cada uno.
 * De un objetivo secreto no puede saber nada, así que tampoco lo puede delatar.
 */
export function nivelDe(t: Pick<Tablero, 'fase' | 'territorios' | 'jugadores'>): Nivel | null {
  if (t.fase === 'fin') return null
  const meta = CONFIG.dominio[t.jugadores.length]!
  if (t.jugadores.some((j) => cuantosTiene(t as Tablero, j.id) >= meta - CERCA)) return 'tension'
  return t.fase === 'ataque' ? 'ataque' : 'calma'
}
