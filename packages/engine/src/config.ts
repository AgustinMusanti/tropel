/** Todos los números del juego. Se balancean con `npm run simular` (ver docs/balance.md). */
export const CONFIG = {
  jugadoresMin: 2,
  jugadoresMax: 6,

  preparacion: {
    2: { territorios: 12, neutrales: 12, tropasExtra: 14 },
    3: { territorios: 12, neutrales: 0, tropasExtra: 12 },
    4: { territorios: 9, neutrales: 0, tropasExtra: 10 },
    5: { territorios: 7, neutrales: 1, tropasExtra: 9 },
    6: { territorios: 6, neutrales: 0, tropasExtra: 8 },
  } as Record<number, { territorios: number; neutrales: number; tropasExtra: number }>,
  tropasNeutrales: 4,
  /** Tropas extra acumuladas por cada puesto detrás del primero, según cantidad de jugadores. */
  compensacionPorPuesto: { 2: 5, 3: 4, 4: 2, 5: 2, 6: 2 } as Record<number, number>,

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

  manoMaxima: 5,
  canje: { iguales: 6, distintas: 8, incremento: 2, tope: 20 },
  tropasLeva: 3,
  bajasSabotaje: 2,

  dominio: { 2: 28, 3: 24, 4: 20, 5: 18, 6: 18 } as Record<number, number>,
  rondasPartidaCorta: 10,

  /** Metas de los objetivos secretos para [2, 3, 4, 5, 6] jugadores. Qué pide cada uno está en objetivos.ts. */
  objetivos: {
    sal_y_bruma: [27, 22, 19, 17, 17],
    costa_del_poniente: [26, 21, 16, 13, 13],
    humo_en_el_agua: [27, 21, 15, 14, 13],
    hierro_y_marea: [25, 20, 15, 13, 12],
    vidrio_soplado: [26, 22, 18, 16, 16],
    hierro_y_marea_entre: [11, 10, 9, 8, 8],
    techo_del_viento: [27, 22, 18, 17, 17],
    nudos_marineros: [10, 8, 7, 6, 6],
    guardia_alta: [25, 20, 15, 12, 12],
    puno_cerrado: [11, 11, 9, 8, 8],
    un_pie_por_region: [2, 2, 1, 1, 1],
    un_pie_en_cada_isla: [26, 18, 14, 10, 9],
    llave_de_los_muelles: [18, 16, 13, 12, 12],
    fragua_rutas: [6, 4, 3, 2, 3],
    fragua_propia: [25, 20, 16, 12, 12],
  },
}
