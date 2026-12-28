/**
 * Los ornamentos del tablero: madera, guarda vegetal, filete de los pergaminos y lacre.
 * Son SVG dibujados acá, propios del juego. Se pasan a CSS como variables: el navegador los pinta una vez y no se vuelven a tocar.
 */
export const ORO = '#b8954d', ORO_CLARO = '#e2c886', ORO_HONDO = '#6d5327'
const VERDIN = '#7f9670', GRANZA = '#a8503c', CAMPO = '#1c2621', SOMBRA = '#130d08'

const svg = (ancho: number, alto: number, dentro: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}">${dentro}</svg>`)}")`

/** Vetas que coinciden en los bordes: cada una es una suma de ondas enteras. */
function madera(): string {
  const W = 720, H = 192, TABLA = 96
  let k = 11
  const azar = (): number => (k = (k * 16807) % 2147483647) / 2147483647
  let vetas = ''
  for (let t = 0; t < H / TABLA; t++) {
    vetas += `<rect y="${t * TABLA}" width="${W}" height="${TABLA}" fill="${t % 2 ? '#2c1b11' : '#30200f'}" fill-opacity=".55"/>`
    const f1 = azar() * 6.28, f2 = azar() * 6.28
    for (let y = 4; y < TABLA - 2; y += 3 + azar() * 4) {
      const alto = 1.5 + azar() * 1.5, d = Array.from({ length: 25 }, (_, i) => {
        const a = (i / 24) * 6.2832
        return `${((i / 24) * W).toFixed(0)} ${(t * TABLA + y + alto * Math.sin(a + f1 + y / 30) + alto * 0.6 * Math.sin(3 * a + f2)).toFixed(1)}`
      }).join('L')
      vetas += `<path d="M${d}" stroke="${azar() < 0.35 ? '#5c3b22' : '#150c06'}" stroke-opacity="${(0.18 + azar() * 0.3).toFixed(2)}" stroke-width="${(0.6 + azar() * 1.5).toFixed(1)}"/>`
    }
    vetas += `<path d="M0 ${(t + 1) * TABLA - 0.5}H${W}" stroke="#0d0703" stroke-width="1.6"/><path d="M0 ${t * TABLA + 1}H${W}" stroke="#6b4629" stroke-opacity=".35"/>`
  }
  return svg(W, H, `<rect width="${W}" height="${H}" fill="#2e1d12"/><g fill="none">${vetas}</g>`)
}

/** Dos tallos que se trenzan: en cada ojo crece una hoja de tres puntas y afuera, un brote con fruto. El oro del filete está saltado de a ratos. */
const LARGO = 92, GRUESO = 22
function trenza(): string {
  const arriba = 'M0 11C15-.8 31-.8 46 11S77 22.800 92 11', abajo = 'M0 11C15 22.800 31 22.800 46 11S77-.8 92 11'
  const tallo = (d: string): string => `<path d="${d}" stroke="${SOMBRA}" stroke-width="5.200"/><path d="${d}" stroke="${ORO}" stroke-width="2.900"/><path d="${d}" stroke="${ORO_CLARO}" stroke-width=".9" stroke-opacity=".8" transform="translate(0 -.6)"/>`
  const hoja = (giro: number, largo: number): string => `<path d="M0 0C${largo * 0.25}-3 ${largo * 0.7}-2.900 ${largo} 0 ${largo * 0.7} 2.900 ${largo * 0.25} 3 0 0z" transform="rotate(${giro})"/>`
  const trebol = (x: number, sube: 1 | -1): string => `<g transform="translate(${x} ${11 + sube * 1.5}) scale(1 ${sube})"><path d="M-9 3.500C-6 4 -3 3 0 0" fill="none" stroke="${VERDIN}" stroke-width="1.300"/><g fill="${VERDIN}" stroke="${SOMBRA}" stroke-width=".6">${hoja(-78, 6)}${hoja(62, 5)}${hoja(-10, 9.5)}</g></g>`
  const brote = (x: number, sube: 1 | -1, lado: 1 | -1): string => `<g transform="translate(${x} 11) scale(${lado} ${sube})"><path d="M-7-4C-5-7.500-1-8 2-6.500" fill="none" stroke="${VERDIN}" stroke-width="1.200"/><g fill="${VERDIN}" stroke="${SOMBRA}" stroke-width=".6" transform="translate(-3.500 -7)">${hoja(158, 5)}</g><circle cx="3.200" cy="-6" r="2" fill="${GRANZA}" stroke="${SOMBRA}" stroke-width=".6"/></g>`
  return `<rect width="${LARGO}" height="${GRUESO}" fill="${CAMPO}"/>`
    + brote(46, 1, 1) + brote(46, -1, -1) + brote(0, 1, -1) + brote(92, 1, -1) + brote(0, -1, 1) + brote(92, -1, 1)
    // El segundo tallo pasa por encima en el borde y por debajo en el medio.
    + `<g fill="none">${tallo(arriba)}${tallo(abajo)}<svg x="37" width="18" height="${GRUESO}" viewBox="37 0 18 ${GRUESO}">${tallo(arriba)}</svg></g>`
    + trebol(23, 1) + trebol(69, -1)
    + `<g fill="none" stroke="${ORO}" stroke-width="1.400"><path d="M0 .7H92M0 21.300H92" stroke="${ORO_HONDO}"/><path d="M0 .7H92" stroke-dasharray="31 2 14 5 27 1 12 0"/><path d="M0 21.300H92" stroke-dasharray="12 4 38 1.500 21 3 12.500 0"/></g>`
}

/** Bordes de los pergaminos, en nueve partes: canto de tinta, filete de oro viejo que se quiebra en las esquinas y una gota en cada una. */
function filete(): string {
  const esquina = `<path d="M16 5H11.500C11 8.800 8.800 11 5 11.500V16" stroke="#a07c3e" stroke-width="1"/><path d="M5.400 5.400c2.200-.2 3.400.9 3.200 3.200-2.200.2-3.400-.9-3.200-3.200z" fill="#9c2f22" stroke="none"/>`
  return svg(48, 48, `<g fill="none"><rect x=".75" y=".75" width="46.500" height="46.500" rx="3.600" stroke="#6b513a" stroke-width="1.500"/>${[0, 90, 180, 270].map((g) => `<g transform="rotate(${g} 24 24)">${esquina}<path d="M16 5H32" stroke="#a07c3e"/></g>`).join('')}</g>`)
}

/** Lacre derretido y apretado con un sello: borde irregular, brillo arriba y un anillo hundido. También en nueve partes. */
function lacre(): string {
  const gota = 'M11 3C17 1 23 4 32 3S50 1 56 4C63 7 62 14 61 22S63 38 61 46C60 55 60 61 52 61 44 63 38 60 32 61S16 63 9 60C2 57 3 50 4 42S1 26 3 18C4 10 3 6 11 3z'
  return svg(64, 64, `<linearGradient id="g" x2="0" y2="1"><stop stop-color="#b03a2b"/><stop offset=".45" stop-color="#9c2f22"/><stop offset="1" stop-color="#86261b"/></linearGradient>`
    + `<path d="${gota}" fill="#5f170f" transform="translate(0 1.500)"/><path d="${gota}" fill="url(#g)" stroke="#6d1c13" stroke-width="1"/>`
    + `<path d="M6.500 20C6.500 11 7 7.500 13 6.200 19 4.800 24 7 32 6S49 4.500 54 7" fill="none" stroke="#e08a76" stroke-opacity=".75" stroke-width="1.300" stroke-linecap="round"/>`
    + `<rect x="9.500" y="9.500" width="45" height="45" rx="7" fill="none" stroke="#711d14" stroke-width="1.300"/><rect x="10.500" y="10.600" width="45" height="45" rx="7" fill="none" stroke="#cf6a57" stroke-opacity=".45" stroke-width=".9"/>`)
}

export function vestir(raiz: HTMLElement): void {
  const t = trenza()
  const poner = { madera: madera(), 'guarda-h': svg(LARGO, GRUESO, t), 'guarda-v': svg(GRUESO, LARGO, `<g transform="matrix(0 1 1 0 0 0)">${t}</g>`), filete: filete(), 'sello-lacre': lacre() }
  for (const [n, v] of Object.entries(poner)) raiz.style.setProperty(`--${n}`, v)
}
