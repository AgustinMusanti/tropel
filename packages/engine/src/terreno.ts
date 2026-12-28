import { siguiente, type ConAzar } from './azar.ts'
import { CONFIG } from './config.ts'
import type { Terreno } from './tipos.ts'

const { terreno: T } = CONFIG
export const TERRENOS: readonly Terreno[] = ['despejado', 'nieve', 'barro', 'arena', 'mar_bravo', 'cosecha']
/** `corto`: para la placa. `texto`: lo que se lee al tocar la placa. `breve`: cómo lo cuenta el combate. */
export const INFO_TERRENO: Record<Terreno, { nombre: string; corto: string; texto: string; breve: string }> = {
  despejado: { nombre: 'Despejado', corto: 'Despejado', texto: 'Despejado: no cambia nada.', breve: '' },
  nieve: { nombre: 'Nieve', corto: 'Nieve', texto: `Nieve: +${T.bonoNieve} a la defensa en ${T.frios.length} países fríos.`, breve: `+${T.bonoNieve} por nieve` },
  barro: { nombre: 'Barro', corto: 'Barro', texto: `Barro: ${T.dadosFrenado} dados como máximo por tierra.`, breve: `${T.dadosFrenado} dados por barro` },
  arena: { nombre: 'Tormenta de arena', corto: 'Arena', texto: `Tormenta de arena: máximo ${T.dadosFrenado} dados contra ${T.desiertos.length} desiertos.`, breve: `${T.dadosFrenado} dados por arena` },
  mar_bravo: { nombre: 'Mar bravo', corto: 'Mar bravo', texto: `Mar bravo: ${T.dadosFrenado} dados como máximo por mar.`, breve: `${T.dadosFrenado} dados por mar bravo` },
  cosecha: { nombre: 'Buena cosecha', corto: 'Cosecha', texto: `Buena cosecha: cada jugador recibe ${T.tropasCosecha} tropas más.`, breve: '' },
}

/** Nunca repite la anterior. Como a Despejado no le puede seguir otro, sale un poco más seguido después de las demás: así queda en una de cada `despejadoCada` rondas.
 * La primera ronda no trae cosecha: con esas tropas, más partidas se ganaban antes de que jugaran todos. */
export function sortearTerreno(e: ConAzar, anterior: Terreno | null): Terreno {
  const cada = T.despejadoCada, p = anterior === null ? 1 / cada : anterior === 'despejado' ? 0 : 1 / (cada - 1)
  const x = siguiente(e)
  if (x < p) return 'despejado'
  const resto = TERRENOS.filter((t) => t !== 'despejado' && t !== anterior && !(anterior === null && t === 'cosecha'))
  return resto[Math.min(resto.length - 1, Math.floor(((x - p) / (1 - p)) * resto.length))]!
}
