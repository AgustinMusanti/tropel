import type { Opciones } from './tipos.ts'

/** Todos los números del juego. Se balancean con `npm run simular` (ver docs/balance.md). */
export const CONFIG = {
  jugadoresMin: 2,
  jugadoresMax: 6,
  /** Modo tranquilo: viento, tácticas y comandante se prenden en "Opciones de partida". */
  opciones: { repartoAlAzar: false, defensaFerrea: false, partidaCorta: false, viento: false, tacticas: false, comandante: false } as Opciones,

  preparacion: {
    2: { territorios: 12, neutrales: 12, tropasExtra: 14 },
    3: { territorios: 10, neutrales: 6, tropasExtra: 12 },
    4: { territorios: 8, neutrales: 4, tropasExtra: 10 },
    5: { territorios: 6, neutrales: 6, tropasExtra: 9 },
    6: { territorios: 5, neutrales: 6, tropasExtra: 8 },
  } as Record<number, { territorios: number; neutrales: number; tropasExtra: number }>,
  tropasNeutrales: 4,
  /** Tropas extra acumuladas por cada puesto detrás del primero, según cantidad de jugadores. */
  compensacionPorPuesto: { 2: 3, 3: 3, 4: 1, 5: 1, 6: 1 } as Record<number, number>,

  refuerzoMinimo: 3,
  refuerzoDivisor: 3,

  dadosAtaque: 3,
  dadosDefensa: 2,
  dadosDefensaFerrea: 3,
  bonoPopa: 1,
  bonoComandante: 1,
  dadosMuralla: 1,
  turnosSinComandante: 2,

  vientos: { calma: 3, sudestada: 3, pampero: 3, popa: 2, vendaval: 1 },

  /** Con esta cantidad no se levantan más, y al empezar el turno hay que canjear. */
  manoMaxima: 5,
  cartasPorTurno: 1,
  /** Tropas que da una carta en su país, una sola vez. */
  bonoPais: 3,
  canje: { iguales: 6, distintas: 8, incremento: 2, tope: 20 },
  tropasLeva: 3,
  bajasSabotaje: 2,

  dominio: { 2: 28, 3: 24, 4: 20, 5: 18, 6: 18 } as Record<number, number>,
  rondasPartidaCorta: 10,

  /** Metas de los objetivos secretos para [2, 3, 4, 5, 6] jugadores. Qué pide cada uno está en objetivos.ts. */
  objetivos: {
    ruta_de_la_seda: [27, 20, 16, 13, 12],
    gira_europea: [26, 19, 14, 13, 12],
    vuelta_al_pacifico: [25, 20, 15, 11, 10],
    tango_y_safari: [27, 23, 19, 16, 15],
    alaska_a_ushuaia: [27, 23, 19, 17, 16],
    orillas_del_atlantico: [26, 19, 15, 13, 12],
    orillas_del_atlantico_entre: [10, 9, 8, 7, 7],
    mesa_mediterranea: [25, 20, 16, 14, 14],
    mesa_mediterranea_entre: [11, 10, 9, 9, 9],
    capitan_de_puerto: [11, 11, 10, 9, 9],
    pasaporte_por_continente: [2, 2, 1, 1, 1],
    pasaporte_completo: [26, 18, 15, 11, 10],
    muelle_propio: [19, 16, 14, 13, 13],
    nadie_desprevenido: [24, 18, 13, 11, 11],
    pocos_pero_firmes: [9, 11, 10, 8, 9],
  },
}
