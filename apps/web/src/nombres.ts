import { INFO_ESTILO, type Casa, type Control, type Estilo } from '@vendaval/engine'
export const NOMBRES = ['Agus', 'Nico', 'Lola', 'Fede', 'Juana', 'Tito']
export const ORDEN: Casa[] = ['brasa', 'petrel', 'anzuelo', 'junco', 'nacar', 'nudo']
/** Estilo y dificultad de un bot. "Bot tranquilo, agresivo" se contradiría: por eso la dificultad dice "nivel". */
export const decirBot = ({ control, estilo }: { control: Control; estilo?: Estilo | null }): string =>
  estilo ? `Bot ${INFO_ESTILO[estilo].nombre.toLowerCase()}, nivel ${control}` : `Bot ${control}`
