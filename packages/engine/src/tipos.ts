/** Condición del terreno: una por ronda, igual para todos. */
export type Terreno = 'despejado' | 'nieve' | 'barro' | 'arena' | 'mar_bravo' | 'cosecha'
/** Las que limitan los dados del atacante. */
export type Freno = 'barro' | 'arena' | 'mar_bravo'
export type Obra = 'catapulta' | 'castillo'
/** A qué le tira una catapulta. */
export type Blanco = 'tropas' | 'castillo'
export type Simbolo = 'faro' | 'ancla' | 'brujula'
export type Tactica =
  | 'niebla' | 'paso_secreto' | 'leva' | 'doble_marcha' | 'sabotaje' | 'espia' | 'moral_alta' | 'muralla'
export type Casa = 'petrel' | 'anzuelo' | 'nacar' | 'brasa' | 'junco' | 'nudo'
export type Control = 'humano' | 'tranquilo' | 'picante'
/** La manera de jugar de un bot; se suma a su dificultad. */
export type Estilo = 'agresivo' | 'defensivo' | 'oportunista' | 'diplomatico'
/** `eleccion`: se reparten los países de a uno. `ubicacion`: las tropas extra, en dos vueltas. `carta`: después de conquistar, se levanta una antes de pasar el turno. */
export type Fase = 'eleccion' | 'ubicacion' | 'refuerzos' | 'ataque' | 'reagrupar' | 'carta' | 'fin'

/** Dueño de un territorio: índice de jugador o `NEUTRAL` (neutral). */
export const NEUTRAL = -1
/** Formato de lo guardado. 2: reparto por elección y cartas de países. 3: 37 países, con Kamchatka. 4: condiciones del terreno en vez de viento. 5: catapultas y castillos. 6: equipos y pactos. Desde la 3 se actualiza (`version.ts`); antes, no se puede seguir. */
export const VERSION = 7

/** `usada`: ya dio sus tropas de país. Se borra cuando la carta vuelve al mazo. */
export interface Carta { id: number; pais: string; simbolo: Simbolo; tactica: Tactica; usada: boolean }

export interface Territorio {
  dueno: number
  tropas: number
  niebla: boolean
  muralla: boolean
  catapulta: boolean
  castillo: boolean
}

export interface Comandante {
  /** null: cayó y todavía no volvió. */
  territorio: string | null
  /** Turnos propios que faltan para que vuelva. */
  vuelveEn: number
  /** Al volver (o en la ubicación inicial) se puede elegir dónde ponerlo. */
  reubicable: boolean
}

export interface JugadorBase {
  id: number
  nombre: string
  casa: Casa
  control: Control
  /** Público. Null en las personas, en quien las reemplaza y en los bots de partidas viejas. */
  estilo: Estilo | null
  /** 0 o 1 en 2 contra 2; null si juega por su cuenta. */
  equipo: number | null
  vivo: boolean
  comandante: Comandante
  porUbicar: number
  /** Tropas extra que recibe en la segunda vuelta de la ubicación inicial. */
  reserva: number
  /** Ya confirmó esta vuelta de la ubicación inicial. */
  listo: boolean
  deshacer: Inversa[]
}
/** `objetivo`: vacío en 2 contra 2, que se gana solo por Dominio conjunto. */
export interface Jugador extends JugadorBase { mano: Carta[]; objetivo: string }
export interface JugadorVisto extends JugadorBase {
  mano: Carta[] | null
  cantidadCartas: number
  objetivo: string | null
}

export type Inversa =
  | { tipo: 'ubicar'; territorio: string; cantidad: number }
  | { tipo: 'reagrupar'; desde: string; hacia: string; tropas: number; comandante: boolean }
  | { tipo: 'construir'; territorio: string; obra: Obra }

export type Pendiente =
  | { tipo: 'relanzar'; desde: string; hacia: string; dadosAtaque: number[]; dadosDefensa: number[] }
  | { tipo: 'ocupar'; desde: string; hacia: string; maximo: number }

/**
 * No agresión entre dos jugadores, a la vista de todos. `ronda`: en cuál se propuso o, si está firme, en cuál se firmó.
 * `roto`: ya se anunció, y deja de valer cuando termina el turno de quien lo rompió.
 */
export interface Pacto { de: number; a: number; estado: 'propuesto' | 'firme' | 'roto'; ronda: number }

export interface Combate { desde: string; hacia: string; asaltos: number; bajasAtaque: number; bajasDefensa: number }

export interface Turno {
  conquistas: number
  tacticaJugada: boolean
  reagrupesRestantes: number
  /** Este turno el jugador activo ignora Mar bravo. */
  pasoSecreto: boolean
  moralAlta: 'no' | 'lista' | 'en_uso'
  relanceUsado: boolean
  /** Países cuyas catapultas ya dispararon este turno. */
  disparos: string[]
  /** Ya le dio una carta a su compañero. */
  cartaDada: boolean
  combate: Combate | null
  pendiente: Pendiente | null
  /** Cartas levantadas al cerrar este turno. Privado del jugador activo. */
  levantadas: number[]
  /** Privado del jugador activo. */
  espia: { rival: number; mano: Carta[] } | null
}

export interface Opciones {
  /** Reparto rápido: los países salen sorteados en vez de elegirse. */
  repartoAlAzar: boolean
  defensaFerrea: boolean
  partidaCorta: boolean
  /** Condiciones del terreno. Prendidas de fábrica. */
  terreno: boolean
  /** Catapultas y castillos. Prendidos de fábrica. */
  obras: boolean
  /** 2 contra 2: dos equipos de dos, sin objetivos secretos. */
  equipos: boolean
  /** Pactos de no agresión. Prendidos de fábrica; valen todos contra todos, desde cuatro jugadores. */
  pactos: boolean
  /** Los dos sistemas opcionales. Apagados, no aparecen en pantalla. */
  tacticas: boolean
  comandante: boolean
  /** Segundos para cada turno entero; 0, sin límite. El motor no mira la hora: quien maneja el reloj manda `tiempo_agotado`. */
  tiempo: number
}
export type MotivoVictoria = 'dominio' | 'objetivo' | 'ultimo_en_pie' | 'puntos'
export interface Resultado { ganador: number; motivo: MotivoVictoria }

export interface Resumen {
  /** Territorios de cada jugador al cierre de cada ronda; la posición 0 es el reparto. */
  dominio: number[][]
  /** Asaltos recibidos por territorio. */
  disputas: Record<string, number>
  jugadores: { conquistas: number; mejorRacha: number; peorCombate: { perdidas: number; causadas: number; territorio: string } | null }[]
}

/** Lo que está a la vista sobre la mesa. Lo comparten el estado completo y la vista de cada jugador. */
export interface Tablero {
  version: typeof VERSION
  opciones: Opciones
  jugadores: JugadorBase[]
  territorios: Record<string, Territorio>
  orden: number[]
  puesto: number
  ronda: number
  fase: Fase
  /** Vuelta de la ubicación inicial: 1 o 2. */
  vuelta: number
  /** La última elección, que se puede deshacer hasta que elija el siguiente. */
  ultimaEleccion: { jugador: number; territorio: string } | null
  turno: Turno
  terreno: Terreno
  pronostico: Terreno
  canjes: number
  pactos: Pacto[]
  resultado: Resultado | null
  resumen: Resumen
}

export interface Estado extends Tablero {
  jugadores: Jugador[]
  /** Estado del generador de azar. Nunca sale del servidor. */
  azar: number
  mazo: Carta[]
  descarte: Carta[]
}

export interface Vista extends Tablero {
  /** Quién mira; null para un espectador. */
  yo: number | null
  jugadores: JugadorVisto[]
  cartasEnMazo: number
}

export type Accion =
  | { tipo: 'elegir_pais'; jugador: number; territorio: string }
  | { tipo: 'ubicar'; jugador: number; territorio: string; cantidad: number }
  | { tipo: 'ubicar_comandante'; jugador: number; territorio: string }
  | { tipo: 'repartir_por_mi'; jugador: number }
  | { tipo: 'confirmar_ubicacion'; jugador: number }
  | { tipo: 'canjear'; jugador: number; cartas: number[] }
  | { tipo: 'jugar_tactica'; jugador: number; carta: number; territorio?: string; rival?: number }
  | { tipo: 'construir'; jugador: number; territorio: string; obra: Obra }
  | { tipo: 'disparar'; jugador: number; desde: string; hacia: string; blanco: Blanco }
  | { tipo: 'terminar_refuerzos'; jugador: number }
  | {
      tipo: 'atacar'; jugador: number; desde: string; hacia: string; modo: 'asalto' | 'a_fondo'
      /** A fondo: frenar cuando en el origen queden estas tropas. */
      hastaQuedar?: number
      /** A fondo: gastar el relance del comandante apenas convenga. */
      usarComandante?: boolean
    }
  | { tipo: 'relanzar'; jugador: number; usar: boolean }
  | { tipo: 'ocupar'; jugador: number; tropas: number; comandante: boolean }
  | { tipo: 'terminar_ataque'; jugador: number }
  | { tipo: 'reagrupar'; jugador: number; desde: string; hacia: string; tropas: number; comandante: boolean }
  | { tipo: 'terminar_turno'; jugador: number }
  | { tipo: 'levantar_carta'; jugador: number }
  /** Suma tropas en el país de la carta, que sigue en la mano. */
  | { tipo: 'usar_bono'; jugador: number; carta: number }
  /** Al compañero, una por turno. No se deshace. */
  | { tipo: 'dar_carta'; jugador: number; carta: number }
  | { tipo: 'proponer_pacto'; jugador: number; rival: number }
  | { tipo: 'responder_pacto'; jugador: number; rival: number; acepta: boolean }
  | { tipo: 'romper_pacto'; jugador: number }
  | { tipo: 'deshacer'; jugador: number }
  /** La manda quien maneja el reloj, nunca una persona: resuelve solo lo que quedó por hacer y pasa el turno. */
  | { tipo: 'tiempo_agotado'; jugador: number }

export type Evento =
  | { tipo: 'partida_iniciada'; orden: number[] }
  /** `van` de `cupo`: cuántos lleva ese jugador. */
  | { tipo: 'pais_elegido'; jugador: number; territorio: string; van: number; cupo: number }
  | { tipo: 'eleccion_deshecha'; jugador: number; territorio: string }
  | { tipo: 'neutrales_ubicados'; territorios: string[]; tropas: number }
  | { tipo: 'vuelta_iniciada'; vuelta: number }
  | { tipo: 'tropas_ubicadas'; jugador: number; territorio: string; cantidad: number; motivo: 'refuerzo' | 'reparto' }
  | { tipo: 'comandante_ubicado'; jugador: number; territorio: string; regreso: boolean }
  | { tipo: 'ubicacion_confirmada'; jugador: number }
  | { tipo: 'terreno_cambio'; ronda: number; terreno: Terreno; pronostico: Terreno }
  | { tipo: 'turno_iniciado'; jugador: number; ronda: number; base: number; bonos: { region: string; tropas: number }[]; cosecha: number }
  | { tipo: 'fase_cambio'; jugador: number; fase: Fase }
  | { tipo: 'canje_realizado'; jugador: number; cartas: Carta[]; tropas: number }
  | {
      tipo: 'tactica_jugada'; jugador: number; tactica: Tactica
      territorio?: string; rival?: number; tropas?: number
    }
  | { tipo: 'mano_revelada'; jugador: number; rival: number; mano: Carta[] }
  | { tipo: 'relance_ofrecido'; jugador: number; desde: string; hacia: string; dadosAtaque: number[]; dadosDefensa: number[] }
  | {
      tipo: 'dados_tirados'; desde: string; hacia: string; atacante: number; defensor: number; ruta: string | null
      /** Ordenados de mayor a menor, con bonos ya sumados. */
      dadosAtaque: number[]; dadosDefensa: number[]
      bajasAtaque: number; bajasDefensa: number
      nieve: boolean
      /** El terreno le sacó un dado al atacante. */
      freno: Freno | null
      castillo: boolean; comandanteDefiende: boolean; moralAlta: boolean; relanzado: boolean
      modo: 'asalto' | 'a_fondo'; asalto: number
    }
  | { tipo: 'territorio_conquistado'; desde: string; hacia: string; jugador: number; anterior: number; ruta: string | null; castillo: boolean; catapulta: 'tomada' | 'destruida' | null }
  | { tipo: 'obra_construida'; jugador: number; territorio: string; obra: Obra; costo: number }
  /** `tropas`: las que quitó; 0 si le tiró al castillo. */
  | { tipo: 'catapulta_disparada'; jugador: number; desde: string; hacia: string; defensor: number; blanco: Blanco; tropas: number }
  | { tipo: 'comandante_cae'; jugador: number; territorio: string; por: number }
  | { tipo: 'region_completada'; jugador: number; region: string }
  | { tipo: 'jugador_eliminado'; jugador: number; por: number; cartas: number }
  | { tipo: 'tropas_movidas'; jugador: number; desde: string; hacia: string; tropas: number; comandante: boolean; motivo: 'ocupar' | 'reagrupar'; /** El compañero que se las queda. */ para?: number }
  | { tipo: 'carta_levantada'; jugador: number; carta: Carta | null }
  | { tipo: 'carta_dada'; jugador: number; para: number; carta: Carta | null }
  | { tipo: 'pacto_propuesto'; jugador: number; rival: number }
  | { tipo: 'pacto_firmado'; jugador: number; rival: number; rondas: number }
  | { tipo: 'pacto_rechazado'; jugador: number; rival: number }
  | { tipo: 'pacto_roto'; jugador: number; rival: number }
  /** `cumplido`: pasaron sus rondas. `sin_respuesta`: era una propuesta. `quedan_dos`: ya no hay con quién pactar. */
  | { tipo: 'pacto_terminado'; jugador: number; rival: number; motivo: 'cumplido' | 'sin_respuesta' | 'quedan_dos' }
  | { tipo: 'bono_pais_usado'; jugador: number; carta: Carta; territorio: string; tropas: number }
  | { tipo: 'tiempo_agotado'; jugador: number }
  | { tipo: 'deshecho'; jugador: number; inversa: Inversa }
  | { tipo: 'partida_terminada'; ganador: number; motivo: MotivoVictoria; objetivo: string | null }
