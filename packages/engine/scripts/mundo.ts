/**
 * Qué país va con qué territorio, dónde va cada ficha y por dónde pasa cada ruta. Este archivo se edita a mano;
 * después de tocarlo: `npm run mapa`.
 * Los nombres en inglés son los de Natural Earth (paquete world-atlas). Las coordenadas son [longitud, latitud].
 */
import { readFileSync } from 'node:fs'
import type { Eje } from '../src/tipos.ts'

export type LonLat = [number, number]
export interface DefTerritorio {
  id: string
  nombre: string
  paises: string[]
  /** Dónde va la ficha. Sin esto, en el punto más ancho del territorio. */
  ficha?: LonLat
  /** La ficha no entra en tierra: va en el mar, con una línea guía hasta este punto. */
  guia?: LonLat
}
export interface DefContinente { id: string; nombre: string; bono: number; rotulo: LonLat; territorios: DefTerritorio[] }

export const CONTINENTES: DefContinente[] = [
  {
    id: 'america_norte', nombre: 'América del Norte', bono: 3, rotulo: [-140, 33],
    territorios: [
      { id: 'canada', nombre: 'Canadá', paises: ['Canada', 'St. Pierre and Miquelon'], ficha: [-107, 57] },
      { id: 'estados_unidos', nombre: 'Estados Unidos', paises: ['United States of America'], ficha: [-100, 40] },
      { id: 'mexico', nombre: 'México', paises: ['Mexico', 'Guatemala', 'Belize', 'Honduras', 'El Salvador', 'Nicaragua', 'Costa Rica', 'Panama'], ficha: [-103, 24.5] },
      {
        id: 'cuba', nombre: 'Cuba', ficha: [-66, 25.5], guia: [-77, 21],
        paises: ['Cuba', 'Haiti', 'Dominican Rep.', 'Jamaica', 'Bahamas', 'Puerto Rico', 'Trinidad and Tobago', 'Cayman Is.', 'Turks and Caicos Is.',
          'U.S. Virgin Is.', 'British Virgin Is.', 'Anguilla', 'St-Martin', 'Sint Maarten', 'St-Barthélemy', 'St. Kitts and Nevis', 'Antigua and Barb.',
          'Montserrat', 'Dominica', 'Saint Lucia', 'St. Vin. and Gren.', 'Barbados', 'Grenada', 'Aruba', 'Curaçao', 'Bermuda'],
      },
      { id: 'groenlandia', nombre: 'Groenlandia', paises: ['Greenland'], ficha: [-42, 71] },
    ],
  },
  {
    id: 'america_sur', nombre: 'América del Sur', bono: 4, rotulo: [-104, -20.8],
    territorios: [
      { id: 'argentina', nombre: 'Argentina', paises: ['Argentina', 'Uruguay', 'Falkland Is.'], ficha: [-65, -36] },
      { id: 'chile', nombre: 'Chile', paises: ['Chile'], ficha: [-83, -36], guia: [-71.5, -36] },
      { id: 'bolivia', nombre: 'Bolivia', paises: ['Bolivia', 'Paraguay'], ficha: [-63.5, -18.5] },
      { id: 'peru', nombre: 'Perú', paises: ['Peru'], ficha: [-76, -9] },
      { id: 'brasil', nombre: 'Brasil', paises: ['Brazil', 'Guyana', 'Suriname'], ficha: [-49, -9] },
      { id: 'colombia', nombre: 'Colombia', paises: ['Colombia', 'Venezuela', 'Ecuador'], ficha: [-70, 5] },
    ],
  },
  {
    id: 'europa', nombre: 'Europa', bono: 6, rotulo: [-19, 47],
    territorios: [
      { id: 'reino_unido', nombre: 'Reino Unido', paises: ['United Kingdom', 'Ireland', 'Isle of Man', 'Jersey', 'Guernsey'], ficha: [-13.5, 56.5], guia: [-4, 56.5] },
      { id: 'espana', nombre: 'España', paises: ['Spain', 'Portugal'], ficha: [-4, 40.8] },
      { id: 'francia', nombre: 'Francia', paises: ['France', 'Monaco', 'Andorra'], ficha: [2.5, 47] },
      { id: 'alemania', nombre: 'Alemania', paises: ['Germany', 'Netherlands', 'Belgium', 'Luxembourg', 'Denmark', 'Switzerland', 'Liechtenstein', 'Austria', 'Czechia'], ficha: [10.5, 51] },
      { id: 'italia', nombre: 'Italia', paises: ['Italy', 'San Marino', 'Vatican', 'Malta'], ficha: [12, 43] },
      { id: 'suecia', nombre: 'Suecia', paises: ['Sweden', 'Norway', 'Finland', 'Åland'], ficha: [15.5, 63] },
      { id: 'polonia', nombre: 'Polonia', paises: ['Poland', 'Lithuania', 'Latvia', 'Estonia', 'Belarus', 'Ukraine', 'Moldova', 'Slovakia'], ficha: [25, 52] },
      {
        id: 'grecia', nombre: 'Grecia', ficha: [21.5, 44.5],
        paises: ['Greece', 'Albania', 'Macedonia', 'Kosovo', 'Montenegro', 'Serbia', 'Bosnia and Herz.', 'Croatia', 'Slovenia', 'Hungary', 'Romania', 'Bulgaria'],
      },
    ],
  },
  {
    id: 'africa', nombre: 'África', bono: 3, rotulo: [-14, -14],
    territorios: [
      { id: 'argelia', nombre: 'Argelia', paises: ['Algeria', 'Morocco', 'W. Sahara', 'Tunisia', 'Mauritania', 'Mali', 'Niger'], ficha: [2, 26] },
      { id: 'egipto', nombre: 'Egipto', paises: ['Egypt', 'Libya', 'Sudan', 'S. Sudan', 'Chad', 'Eritrea', 'Djibouti', 'Ethiopia', 'Somalia', 'Somaliland'], ficha: [27, 20] },
      {
        id: 'nigeria', nombre: 'Nigeria', ficha: [6, 9.5],
        paises: ['Nigeria', 'Cameroon', 'Benin', 'Togo', 'Ghana', 'Burkina Faso', "Côte d'Ivoire", 'Liberia', 'Sierra Leone', 'Guinea', 'Guinea-Bissau', 'Senegal', 'Gambia'],
      },
      {
        id: 'rd_congo', nombre: 'RD del Congo', ficha: [24, -2],
        paises: ['Dem. Rep. Congo', 'Congo', 'Gabon', 'Eq. Guinea', 'Central African Rep.', 'Uganda', 'Kenya', 'Tanzania', 'Rwanda', 'Burundi'],
      },
      {
        id: 'sudafrica', nombre: 'Sudáfrica', ficha: [23, -24],
        paises: ['South Africa', 'Lesotho', 'eSwatini', 'Namibia', 'Botswana', 'Zimbabwe', 'Zambia', 'Malawi', 'Mozambique', 'Angola', 'Madagascar'],
      },
    ],
  },
  {
    id: 'asia', nombre: 'Asia', bono: 6, rotulo: [152, 27],
    territorios: [
      { id: 'rusia', nombre: 'Rusia', paises: ['Russia', 'Kazakhstan', 'Uzbekistan', 'Kyrgyzstan', 'Tajikistan'], ficha: [94, 60] },
      { id: 'kamchatka', nombre: 'Kamchatka', paises: [] },
      { id: 'turquia', nombre: 'Turquía', paises: ['Turkey', 'Syria', 'Cyprus', 'N. Cyprus', 'Georgia', 'Armenia', 'Azerbaijan'], ficha: [35, 38.8] },
      {
        id: 'arabia_saudita', nombre: 'Arabia Saudita', ficha: [45, 24],
        paises: ['Saudi Arabia', 'Yemen', 'Oman', 'United Arab Emirates', 'Qatar', 'Bahrain', 'Kuwait', 'Iraq', 'Jordan', 'Israel', 'Palestine', 'Lebanon'],
      },
      { id: 'iran', nombre: 'Irán', paises: ['Iran', 'Afghanistan', 'Turkmenistan'], ficha: [57, 34] },
      { id: 'india', nombre: 'India', paises: ['India', 'Pakistan', 'Nepal', 'Bhutan', 'Bangladesh', 'Sri Lanka', 'Siachen Glacier'], ficha: [78, 22.5] },
      { id: 'china', nombre: 'China', paises: ['China', 'Mongolia', 'North Korea', 'South Korea', 'Taiwan', 'Hong Kong', 'Macao'], ficha: [103, 37] },
      { id: 'vietnam', nombre: 'Vietnam', paises: ['Vietnam', 'Laos', 'Cambodia', 'Thailand', 'Myanmar', 'Singapore'], ficha: [101.5, 17] },
      { id: 'japon', nombre: 'Japón', paises: ['Japan'], ficha: [150, 37.5], guia: [140.6, 37.5] },
    ],
  },
  {
    id: 'oceania', nombre: 'Oceanía', bono: 2, rotulo: [98, -27],
    territorios: [
      { id: 'indonesia', nombre: 'Indonesia', paises: ['Indonesia', 'Malaysia', 'Brunei', 'Philippines', 'Timor-Leste'], ficha: [114, 0] },
      { id: 'papua', nombre: 'Papúa Nueva Guinea', paises: ['Papua New Guinea'], ficha: [155, 1], guia: [145, -5.5] },
      { id: 'australia', nombre: 'Australia', paises: ['Australia'], ficha: [134, -25] },
      { id: 'nueva_zelanda', nombre: 'Nueva Zelanda', paises: ['New Zealand'], ficha: [163.5, -45], guia: [170.5, -43.5] },
    ],
  },
]

/** Tierra que se dibuja pero no se juega. Lo que no figura en ningún lado no se dibuja. */
export const FONDO = ['Iceland', 'New Caledonia', 'Fiji', 'Vanuatu', 'Solomon Is.']

/**
 * Pedazos que van con otro territorio que el resto de su país: ultramar y zonas separadas por tierra.
 * `caja` es [oeste, sur, este, norte]; se aplica a los polígonos cuyo centro cae adentro. `a: null` no se dibuja.
 */
export const RECORTES: { pais: string; caja: [number, number, number, number]; a: string | null }[] = [
  { pais: 'France', caja: [-56, 0, -50, 8], a: 'brasil' },
  { pais: 'France', caja: [-64, 12, -58, 19], a: 'cuba' },
  { pais: 'France', caja: [40, -25, 60, -10], a: null },
  { pais: 'Netherlands', caja: [-72, 10, -60, 20], a: 'cuba' },
  { pais: 'Norway', caja: [-15, 70.5, -5, 72], a: null },
  { pais: 'Norway', caja: [5, 76, 40, 82], a: 'fondo' },
  { pais: 'Spain', caja: [-20, 26, -12, 31], a: null },
  { pais: 'Portugal', caja: [-35, 30, -12, 42], a: null },
  { pais: 'Chile', caja: [-120, -35, -77, -20], a: null },
  { pais: 'Ecuador', caja: [-95, -3, -85, 3], a: null },
  { pais: 'United States of America', caja: [-168, 15, -150, 25], a: null },
  // Aleutianas: cruzan el borde del mapa.
  { pais: 'United States of America', caja: [-168, 48, -163, 58], a: null },
  { pais: 'United States of America', caja: [168, 45, 200, 66], a: null },
  { pais: 'Malaysia', caja: [98, 0, 105, 8], a: 'vietnam' },
  { pais: 'Russia', caja: [18, 53, 24, 57], a: 'polonia' },
  { pais: 'Russia', caja: [32, 43, 37, 47], a: 'polonia' },
  // Wrangel, Ayon, Karaguinski y las Comandante.
  { pais: 'Russia', caja: [162, 54, 192, 72], a: 'kamchatka' },
  { pais: 'South Africa', caja: [30, -50, 45, -44], a: null },
  { pais: 'Australia', caja: [150, -60, 165, -50], a: null },
  { pais: 'New Zealand', caja: [160, -60, 200, -47.8], a: null },
]

/**
 * Un país partido en dos por un límite interno. `linea` va de costa a costa (sus puntas se llevan al punto de costa
 * más cercano) y separa la parte que contiene a `en`, que pasa a ser otro territorio. Las islas se reparten con RECORTES.
 * La de Kamchatka es el borde de Chukotka y Magadán con Yakutia y Jabárovsk (Natural Earth, admin-1 1:50m).
 */
export const CORTES: { pais: string; linea: LonLat[]; en: LonLat; a: string }[] = [
  { pais: 'Russia', linea: JSON.parse(readFileSync(new URL('limite-kamchatka.json', import.meta.url), 'utf8')) as LonLat[], en: [160, 56], a: 'kamchatka' },
]

/** `cruza`: del primero se sale por el borde izquierdo del mapa, a esa latitud, y se entra al segundo por el derecho. */
export interface DefRuta { entre: [string, string]; eje: Eje; puntos: LonLat[]; cruza?: number }
/** Rutas marítimas: de costa a costa. Si hay un punto en el medio, la línea pasa por ahí. */
export const RUTAS: DefRuta[] = [
  { entre: ['canada', 'groenlandia'], eje: 'NS', puntos: [[-63, 67], [-53.5, 68]] },
  { entre: ['groenlandia', 'reino_unido'], eje: 'NS', puntos: [[-41, 62.5], [-25, 58.5], [-6, 58.2]] },
  { entre: ['estados_unidos', 'cuba'], eje: 'NS', puntos: [[-80.8, 26], [-80.3, 23]] },
  { entre: ['reino_unido', 'francia'], eje: 'NS', puntos: [[-1.3, 50.8], [-1, 49.4]] },
  { entre: ['suecia', 'alemania'], eje: 'NS', puntos: [[13.8, 55.5], [13.3, 54.5]] },
  { entre: ['espana', 'argelia'], eje: 'NS', puntos: [[-2.3, 36.9], [-2.2, 35.2]] },
  { entre: ['grecia', 'egipto'], eje: 'NS', puntos: [[22.5, 36.7], [23.5, 32.7]] },
  { entre: ['kamchatka', 'japon'], eje: 'NS', puntos: [[156.6, 51.2], [145.2, 43.6]] },
  { entre: ['vietnam', 'indonesia'], eje: 'NS', puntos: [[106.5, 9.8], [109.3, 1.8]] },
  { entre: ['indonesia', 'australia'], eje: 'NS', puntos: [[124.5, -9.8], [128, -14.6]] },
  { entre: ['estados_unidos', 'kamchatka'], eje: 'EO', cruza: 67, puntos: [[-166.5, 64.5], [-171, 64.6]] },
  { entre: ['chile', 'nueva_zelanda'], eje: 'EO', cruza: -29.2, puntos: [[-71.9, -29.2], [175.9, -37.2]] },
  { entre: ['brasil', 'nigeria'], eje: 'EO', puntos: [[-35.5, -5.5], [-21, 1], [-8, 4.4]] },
  { entre: ['mexico', 'cuba'], eje: 'EO', puntos: [[-87, 21], [-84.6, 21.9]] },
  { entre: ['reino_unido', 'suecia'], eje: 'EO', puntos: [[-2, 57.5], [6, 58.5]] },
  { entre: ['china', 'japon'], eje: 'EO', puntos: [[129.4, 36], [132.5, 35.3]] },
  { entre: ['india', 'indonesia'], eje: 'EO', puntos: [[81.5, 7.5], [89, 4.5], [95.5, 5]] },
  { entre: ['australia', 'nueva_zelanda'], eje: 'EO', puntos: [[150.2, -36.5], [161, -39], [172.6, -41]] },
]
