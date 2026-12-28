export type Signo = 'monte' | 'duna' | 'pino'
/** El relieve a pluma: signo, lugar en el mapa y escala. Pocos, y lejos de fichas, nombres y fronteras: lo mide `capturas.ts`. En el celular va uno de cada dos. */
export const RELIEVE: readonly (readonly [Signo, number, number, number?])[] = [
  ['monte', 262, 196], ['monte', 276, 212, 0.8], ['monte', 250, 268], ['monte', 262, 292, 0.8], ['monte', 256, 318], ['monte', 276, 348, 0.8],
  ['monte', 456, 640, 0.75], ['monte', 518, 712, 0.75], ['monte', 518, 820, 0.75], ['monte', 530, 798, 0.75], ['monte', 516, 928, 0.75], ['monte', 516, 964, 0.65],
  ['monte', 1376, 344], ['monte', 1360, 330, 0.8], ['monte', 1392, 358, 0.8], ['monte', 1410, 372],
  ['duna', 822, 442], ['duna', 850, 430, 0.8], ['duna', 942, 512], ['duna', 832, 500, 0.8], ['duna', 972, 478], ['duna', 1000, 532, 0.8], ['duna', 1110, 548], ['duna', 1086, 562, 0.8], ['duna', 1206, 458, 0.8], ['duna', 1152, 424, 0.8],
  ['pino', 426, 212], ['pino', 438, 219, 0.8], ['pino', 474, 250],
  ['pino', 1206, 146], ['pino', 1218, 153, 0.8], ['pino', 1290, 208], ['pino', 1486, 142], ['pino', 1498, 150, 0.8], ['pino', 1562, 166],
]
