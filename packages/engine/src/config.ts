import type { Estilo, Opciones } from './tipos.ts'

/** Cómo decide un bot según su dificultad. `umbral`: con qué probabilidad se anima a atacar; `reserva`: cada cuánto refuerza la frontera más floja en vez de preparar un ataque. */
const NIVELES = {
  tranquilo: { umbral: 0.76, pesoObjetivo: 14, maxConquistas: 3, ruido: 1.6, reserva: 0.5 },
  picante: { umbral: 0.6, pesoObjetivo: 34, maxConquistas: 99, ruido: 0.25, reserva: 0 },
}
/** Lo que el estilo le agrega. Con estos valores, nada: así juega quien reemplaza a una persona. */
const PAREJO = {
  /** Se suman a los de la dificultad. */
  umbral: 0, reserva: 0,
  /** Cuánto más le interesa un país de otro jugador que uno neutral, y cuánto uno con pocas tropas. */
  rivales: 0, flojos: 0,
  /** Qué parte de las tropas avanza al conquistar, sobre lo habitual. */
  avance: 1,
  /** Tropas en contra que justifican un castillo, y vecinos a tiro que justifican una catapulta. */
  castillo: 7, catapulta: 3,
  /** Probabilidad de aceptar y de proponer un pacto, y de romperlo si quien firmó quedó flojo. */
  acepta: 0.75, propone: 0.35, rompe: 0,
  /** Tropas en contra del compañero que lo hacen ir en su ayuda antes que reagrupar lo propio. */
  apoyo: 3,
}
const ESTILO: Record<Estilo, typeof PAREJO> = {
  agresivo: { ...PAREJO, umbral: -0.12, rivales: 1, avance: 1.4, castillo: 14, catapulta: 2, acepta: 0.15, propone: 0.05 },
  defensivo: { ...PAREJO, umbral: 0.08, reserva: 0.25, avance: 0.7, castillo: 4, catapulta: 4, propone: 0.3 },
  oportunista: { ...PAREJO, flojos: 2, acepta: 0.7, propone: 0.3, rompe: 0.5 },
  diplomatico: { ...PAREJO, rivales: -2, acepta: 0.95, propone: 0.9, apoyo: -99 },
}

/** Todos los números del juego. Se balancean con `npm run simular` (ver docs/balance.md). */
export const CONFIG = {
  jugadoresMin: 2,
  jugadoresMax: 6,
  /** Modo tranquilo: tácticas y comandante se prenden en "Opciones de partida". */
  opciones: { repartoAlAzar: false, defensaFerrea: false, partidaCorta: false, terreno: true, obras: true, equipos: false, pactos: true, tacticas: false, comandante: false, tiempo: 150 } as Opciones,
  /** Segundos por turno que se pueden elegir; 0, sin límite. */
  tiempos: [0, 90, 150, 240],
  /** En el reparto el reloj es por país elegido. */
  segundosEleccion: 20,

  preparacion: {
    2: { territorios: 12, neutrales: 13, tropasExtra: 10 },
    3: { territorios: 10, neutrales: 7, tropasExtra: 8 },
    4: { territorios: 8, neutrales: 5, tropasExtra: 7 },
    5: { territorios: 6, neutrales: 7, tropasExtra: 5 },
    6: { territorios: 5, neutrales: 7, tropasExtra: 5 },
  } as Record<number, { territorios: number; neutrales: number; tropasExtra: number }>,
  tropasNeutrales: 6,
  /** Tropas extra acumuladas por cada puesto detrás del primero, según cantidad de jugadores. */
  compensacionPorPuesto: { 2: 5, 3: 3, 4: 2, 5: 2, 6: 1 } as Record<number, number>,

  refuerzoMinimo: 3,
  refuerzoDivisor: 4,

  dadosAtaque: 3,
  dadosDefensa: 2,
  dadosDefensaFerrea: 3,
  bonoComandante: 1,
  dadosMuralla: 1,
  turnosSinComandante: 2,

  terreno: {
    /** Despejado sale una de cada tantas rondas; el resto se reparte parejo. */
    despejadoCada: 4,
    bonoNieve: 1,
    frios: ['canada', 'groenlandia', 'suecia', 'polonia', 'rusia', 'kamchatka'],
    desiertos: ['argelia', 'egipto', 'arabia_saudita', 'iran', 'australia'],
    /** Dados del atacante con barro, arena o mar bravo. */
    dadosFrenado: 2,
    tropasCosecha: 2,
  },

  /** Se construyen en refuerzos, con tropas del país: siempre queda 1. Con costo 4, a los bots les convenía no construir (`simular -- --duelo`). */
  obras: {
    /** `alcance`: en países, por tierra o por mar. */
    catapulta: { costo: 3, porJugador: 2, alcance: 2, bajas: 2 },
    /** Suma `dados` a la defensa, sin pasar de `tope`. */
    castillo: { costo: 3, porJugador: 2, dados: 1, tope: 3 },
  },

  /** Con esta cantidad no se levantan más, y al empezar el turno hay que canjear. */
  manoMaxima: 5,
  cartasPorTurno: 1,
  /** Tropas que da una carta en su país, una sola vez. */
  bonoPais: 3,
  canje: { iguales: 6, distintas: 8, incremento: 2, tope: 20 },
  tropasLeva: 3,
  bajasSabotaje: 2,

  dominio: { 2: 30, 3: 24, 4: 22, 5: 20, 6: 19 } as Record<number, number>,
  rondasPartidaCorta: 10,

  /** 2 contra 2: se juega con la preparación de cuatro. `dominio`: países entre los dos. */
  equipos: { jugadores: 4, dominio: 30 },
  /** `rondas`: cuánto dura firmado. Una propuesta sin respuesta vence cuando le vuelve a tocar a quien la hizo. */
  pactos: { jugadoresMin: 4, rondas: 2 },

  bots: { niveles: NIVELES, estilos: ESTILO, parejo: PAREJO },

  /** Metas de los objetivos secretos para [2, 3, 4, 5, 6] jugadores. Qué pide cada uno está en objetivos.ts.
   * Las cantidades de países quedan siempre 4 o más por debajo de Dominio: si no, el objetivo no serviría para nada. */
  objetivos: {
    ruta_de_la_seda: [25, 18, 17, 15, 13],
    gira_europea: [26, 19, 17, 15, 14],
    vuelta_al_pacifico: [26, 20, 18, 16, 15],
    tango_y_safari: [26, 19, 17, 14, 13],
    alaska_a_ushuaia: [26, 19, 17, 14, 14],
    orillas_del_atlantico: [25, 18, 16, 16, 15],
    orillas_del_atlantico_entre: [10, 9, 8, 7, 7],
    mesa_mediterranea: [26, 20, 18, 15, 15],
    mesa_mediterranea_entre: [12, 11, 10, 10, 9],
    capitan_de_puerto: [13, 12, 11, 10, 9],
    pasaporte_por_continente: [2, 2, 1, 1, 1],
    pasaporte_completo: [25, 16, 15, 12, 10],
    muelle_propio: [19, 17, 16, 14, 14],
    nadie_desprevenido: [25, 17, 16, 14, 13],
    pocos_pero_firmes: [8, 11, 11, 9, 10],
  },
}
