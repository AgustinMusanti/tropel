/** Con quién se juega cuando no hay una persona: un nombre de la historia y una manera de jugar. */
import type { Estilo } from './tipos.ts'

export const ESTILOS: readonly Estilo[] = ['agresivo', 'defensivo', 'oportunista', 'diplomatico']
/** Cómo se ve jugar a cada estilo. Los números que lo hacen cierto están en `CONFIG.bots`. Lo que depende de una opción va aparte: apagada, no se nombra. */
export const INFO_ESTILO: Record<Estilo, { nombre: string; texto: string; pactos?: string; obras?: string; equipos?: string }> = {
  agresivo: { nombre: 'Agresivo', texto: 'Ataca seguido, aunque arriesgue.', pactos: 'Casi nunca acepta un pacto.' },
  defensivo: { nombre: 'Defensivo', texto: 'Cuida sus fronteras y ataca cuando está seguro.', obras: 'Levanta más castillos.' },
  oportunista: { nombre: 'Oportunista', texto: 'Busca los países con pocas tropas y remata a quien está por caer.', pactos: 'Rompe un pacto si le conviene.' },
  diplomatico: { nombre: 'Diplomático', texto: 'Prefiere atacar a los neutrales.', pactos: 'Ofrece pactos y casi siempre los acepta.', equipos: 'Ayuda más a su compañero.' },
}
export function comoJuega(estilo: Estilo, hay: { pactos: boolean; obras: boolean; equipos: boolean }): string {
  const i = INFO_ESTILO[estilo]
  return [i.texto, hay.obras && i.obras, hay.pactos && i.pactos, hay.equipos && i.equipos].filter(Boolean).join(' ')
}

/** `corto`: como entra en una placa. */
export interface Personaje { nombre: string; corto: string; estilo: Estilo }
export const PERSONAJES: readonly Personaje[] = [
  { nombre: 'Alejandro Magno', corto: 'Alejandro', estilo: 'agresivo' },
  { nombre: 'Napoleón', corto: 'Napoleón', estilo: 'agresivo' },
  { nombre: 'Gengis Kan', corto: 'Gengis Kan', estilo: 'agresivo' },
  { nombre: 'Atila', corto: 'Atila', estilo: 'agresivo' },
  { nombre: 'Leónidas', corto: 'Leónidas', estilo: 'defensivo' },
  { nombre: 'Juana de Arco', corto: 'J. de Arco', estilo: 'defensivo' },
  { nombre: 'Boudica', corto: 'Boudica', estilo: 'defensivo' },
  { nombre: 'Güemes', corto: 'Güemes', estilo: 'defensivo' },
  { nombre: 'Julio César', corto: 'Julio César', estilo: 'oportunista' },
  { nombre: 'Aníbal', corto: 'Aníbal', estilo: 'oportunista' },
  { nombre: 'Sun Tzu', corto: 'Sun Tzu', estilo: 'oportunista' },
  { nombre: 'Juana Azurduy', corto: 'J. Azurduy', estilo: 'oportunista' },
  { nombre: 'Saladino', corto: 'Saladino', estilo: 'diplomatico' },
  { nombre: 'Ricardo Corazón de León', corto: 'Ricardo', estilo: 'diplomatico' },
  { nombre: 'Cleopatra', corto: 'Cleopatra', estilo: 'diplomatico' },
  { nombre: 'San Martín', corto: 'San Martín', estilo: 'diplomatico' },
]
export const nombreCorto = (nombre: string): string => PERSONAJES.find((p) => p.nombre === nombre)?.corto ?? nombre

/** Uno al azar que no esté en la mesa, ni con el nombre entero ni con el corto. Siempre queda alguno: son más que los lugares. */
export function sortearPersonaje(usados: readonly string[], rnd: () => number): Personaje {
  const en = new Set(usados.map((n) => n.trim().toLowerCase()))
  const libres = PERSONAJES.filter((p) => !en.has(p.nombre.toLowerCase()) && !en.has(p.corto.toLowerCase()))
  return libres[Math.floor(rnd() * libres.length)]!
}
