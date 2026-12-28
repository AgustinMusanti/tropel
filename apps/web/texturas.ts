/**
 * Dibuja las texturas del tablero: roble, hierro forjado y acero. No hay fotos ni recursos ajenos: todo sale de estas cuentas.
 *   npm run texturas -w @vendaval/web           (una sola: `-- viga`)
 * Cada material es un mapa de alturas con su color. Una única luz, desde arriba a la izquierda, da los brillos y las sombras.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const SALIDA = new URL('./src/tablero/texturas/', import.meta.url)
type RGB = readonly [number, number, number]
interface Punto { h: number; c: RGB; metal: number; a: number; sombra: number }
const { abs, exp, floor, hypot, max, min, sin, sqrt } = Math

// ---------- Ruido ----------
function azar(x: number, y: number, s: number): number {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 40503)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
function ruido(x: number, y: number, s: number): number {
  const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  return (azar(i, j, s) * (1 - a) + azar(i + 1, j, s) * a) * (1 - b) + (azar(i, j + 1, s) * (1 - a) + azar(i + 1, j + 1, s) * a) * b
}
const nube = (x: number, y: number, s: number): number => ruido(x, y, s) * 0.55 + ruido(x * 2.1, y * 2.1, s + 1) * 0.29 + ruido(x * 4.3, y * 4.3, s + 2) * 0.16
const paso = (a: number, b: number, x: number): number => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mezcla = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const por = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k]

// ---------- Luz ----------
const norma = (x: number, y: number, z: number): RGB => { const l = hypot(x, y, z); return [x / l, y / l, z / l] }
const LUZ = norma(-0.6, -0.78, 0.8), MEDIO = norma(LUZ[0], LUZ[1], LUZ[2] + 1)
const SS = 2
interface Imagen { w: number; h: number; px: Uint8ClampedArray }
function rendir(ancho: number, alto: number, D: number, f: (x: number, y: number) => Punto): Imagen {
  const w = Math.round(ancho * D), h = Math.round(alto * D), W = w * SS, H = h * SS, e = 1 / (D * SS)
  const p = new Array<Punto>(W * H)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) p[j * W + i] = f((i + 0.5) * e, (j + 0.5) * e)
  const px = new Uint8ClampedArray(w * h * 4)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let r = 0, g = 0, b = 0, a = 0
    for (let v = 0; v < SS; v++) for (let u = 0; u < SS; u++) {
      const x = i * SS + u, y = j * SS + v, q = p[y * W + x]!
      const dx = (p[y * W + min(W - 1, x + 1)]!.h - p[y * W + max(0, x - 1)]!.h) / (2 * e), dy = (p[min(H - 1, y + 1) * W + x]!.h - p[max(0, y - 1) * W + x]!.h) / (2 * e)
      const n = norma(-dx, -dy, 1), l = max(0, n[0] * LUZ[0] + n[1] * LUZ[1] + n[2] * LUZ[2]), s = max(0, n[0] * MEDIO[0] + n[1] * MEDIO[1] + n[2] * MEDIO[2])
      const luz = (q.metal ? 0.22 + 1.2 * l : 0.38 + 0.98 * l) * (1 - q.sombra), brillo = (q.metal * (190 * s ** 34 + 46 * s ** 7) + (1 - q.metal) * 20 * s ** 10) * (1 - q.sombra)
      r += (q.c[0] * luz + brillo) * q.a; g += (q.c[1] * luz + brillo * 0.97) * q.a; b += (q.c[2] * luz + brillo * 0.9) * q.a; a += q.a
    }
    px.set(a ? [r / a, g / a, b / a, (a / SS / SS) * 255] : [0, 0, 0, 0], (j * w + i) * 4)
  }
  return { w, h, px }
}

// ---------- Roble ----------
interface Tabla { x0: number; x1: number; y0: number; y1: number; s: number; tono: number; nudos: { x: number; y: number; r: number }[] }
/** Hiladas de tablas con las juntas corridas. La última junta coincide con el borde: la imagen se puede seguir. */
function tablado(ancho: number, hiladas: readonly number[], largo: number, s: number, nudosCada: number): Tabla[] {
  const t: Tabla[] = []
  let y = 0
  hiladas.forEach((alto, k) => {
    const n = Math.max(1, Math.round(ancho / largo)), corre = (azar(k, 1, s) * 0.8 + 0.1) * (ancho / n)
    const cortes = Array.from({ length: n }, (_, i) => corre + (i * ancho) / n + (azar(i, k, s + 5) - 0.5) * largo * 0.3)
    for (let i = 0; i <= n; i++) {
      const x0 = i ? cortes[i - 1]! : -1e4, x1 = i < n ? cortes[i]! : 1e4, q = s * 7 + k * 13 + (i % n) * 3
      const nudos = Array.from({ length: Math.round((min(ancho, x1) - max(0, x0)) / nudosCada) }, (_, m) => ({
        x: max(0, x0) + 25 + azar(m, q, 71) * (min(ancho, x1) - max(0, x0) - 50), y: y + alto * (0.28 + 0.44 * azar(m, q, 72)), r: min(alto * 0.2, 8.5) * (0.6 + 0.5 * azar(m, q, 73)),
      }))
      t.push({ x0, x1, y0: y, y1: y + alto, s: q, tono: azar(k, i % n, s + 9), nudos })
    }
    y += alto
  })
  return t
}
interface Roble { hondo: RGB; medio: RGB; claro: RGB }
const ROBLE: Roble = { hondo: [42, 22, 10], medio: [104, 62, 31], claro: [152, 100, 55] }
const ROBLE_OSCURO: Roble = { hondo: [30, 17, 9], medio: [76, 47, 26], claro: [112, 74, 43] }
function madera(x: number, y: number, tablas: readonly Tabla[], R: Roble, bisel = 3): Punto {
  const t = tablas.find((q) => x >= q.x0 && x < q.x1 && y >= q.y0 && y < q.y1) ?? tablas.at(-1)!, s = t.s
  // La veta rodea los nudos: cerca de cada uno, las líneas se abren.
  let v = y - t.y0, nudo = 0, anillos = 0, halo = 0
  for (const k of t.nudos) {
    const dx = (x - k.x) / (k.r * 3.4), dy = (y - k.y) / (k.r * 1.5), cerca = exp(-(dx * dx + dy * dy))
    v -= (y - k.y) * cerca * 0.93
    halo = max(halo, cerca)
    const d = hypot((x - k.x) / 1.35, y - k.y) / k.r + (ruido(x * 0.4, y * 0.4, s) - 0.5) * 0.3
    if (d < 1) { nudo = max(nudo, paso(1, 0.72, d)); anillos = sin(d * 17) }
  }
  v += (nube(x * 0.0065, y * 0.022, s) - 0.5) * 17 + (ruido(x * 0.03, y * 0.12, s + 3) - 0.5) * 2.4 + (x * (azar(s, 2, 4) - 0.5)) / 90
  const u = v / (4.2 + 3 * ruido(v * 0.09, 3, s)), g = u - floor(u), tarde = paso(0.35, 0.9, g) * paso(1, 0.93, g) * (0.55 + 0.45 * ruido(x * 0.01, floor(u), s + 6))
  const fibra = ruido(x * 0.045, y * 2.1, s + 11), hebra = ruido(x * 0.16, y * 3.6, s + 12), poro = paso(0.74, 0.92, ruido(x * 0.085, y * 2.9, s + 13))
  let tono = 0.6 - tarde * 0.5 + (fibra - 0.5) * 0.34 + (hebra - 0.5) * 0.2 + (nube(x * 0.008, y * 0.05, s + 14) - 0.5) * 0.7 + (t.tono - 0.5) * 0.34 - poro * 0.32 - halo * 0.16
  let h = -tarde * 0.42 - poro * 0.5 + (fibra - 0.5) * 0.5
  if (nudo) { tono = tono * (1 - nudo) + (0.16 + anillos * 0.13 + (hebra - 0.5) * 0.12) * nudo; h += nudo * (0.35 + anillos * 0.22) }
  // Una grieta larga en algunas tablas.
  if (azar(s, 8, 2) > 0.45) {
    const yg = t.y0 + (t.y1 - t.y0) * (0.25 + 0.5 * azar(s, 9, 2)) + (ruido(x * 0.03, 1, s) - 0.5) * 5, xg = (max(0, t.x0) + 40 + azar(s, 10, 2) * 180), largo = 90 + 120 * azar(s, 11, 2)
    const fina = (1 - paso(0.25, 0.9, abs(y - yg))) * paso(0, 25, x - xg) * paso(largo, largo - 40, x - xg)
    tono -= fina * 0.75; h -= fina * 1.1
  }
  // Cantos comidos por el uso: bajan, se astillan y dejan ver madera clara.
  const come = (ruido(x * 0.035, y * 0.035, s + 20) - 0.35) * 2.6, astilla = paso(0.66, 0.8, ruido(x * 0.11, y * 0.2, s + 21)) * 2.4
  const canto = min(y - t.y0, t.y1 - y, x - t.x0, t.x1 - x), e = canto - max(0, come) * 0.35 - astilla * 0.5
  h -= bisel * exp(-max(0, e) / 1.7)
  tono += 0.36 * paso(0.8, 2.2, e) * paso(5.5, 2.6, e) * (0.35 + ruido(x * 0.06, y * 0.06, s + 22))
  const junta = 1 - paso(0.35, 1.35, e)
  let c = tono < 0.5 ? mezcla(R.hondo, R.medio, max(0, tono) * 2) : mezcla(R.medio, R.claro, min(1, tono * 2 - 1))
  c = mezcla(c, [9, 5, 3], junta * 0.94)
  return { h, c, metal: 0, a: 1, sombra: 0 }
}

// ---------- Hierro y acero ----------
interface Metal { base: RGB; claro: RGB; mancha: RGB; golpe: number; hondo: number }
const FORJADO: Metal = { base: [40, 40, 42], claro: [84, 83, 83], mancha: [66, 44, 31], golpe: 13, hondo: 1.25 }
/** La superficie martillada: hoyos redondos y blandos que se pisan entre sí. El metal queda liso; lo que lo delata es cómo resbala el brillo. */
function martillado(x: number, y: number, M: Metal, s: number): { h: number; c: RGB } {
  const G = M.golpe, i = floor(x / G), j = floor(y / G)
  let h = 0
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) for (let k = 0; k < 2; k++) {
    const m = i + a, n = j + b, r = G * (0.42 + 0.3 * azar(m, n, s + 40 + k)), dx = x - (m + azar(m, n, s + k * 9)) * G, dy = y - (n + azar(m, n, s + 1 + k * 9)) * G, q = (dx * dx + dy * dy) / (r * r)
    if (q < 7) h -= exp(-q) * M.hondo * (0.35 + 0.65 * azar(m, n, s + 60 + k))
  }
  const piel = nube(x * 0.3, y * 0.3, s + 4), pulido = nube((x + y) * 0.016, (x - y) * 0.03, s + 6), oxido = paso(0.6, 0.8, nube(x * 0.04, y * 0.04, s + 7)) * 0.38
  const c = mezcla(mezcla(M.base, M.claro, min(1, max(0, (pulido - 0.3) * 1.5 + (piel - 0.5) * 0.35 + h * 0.12))), M.mancha, oxido)
  return { h: h + (piel - 0.5) * 0.16, c }
}
type Forma = (x: number, y: number) => number
/** Distancia al borde: adentro es negativa. */
const caja = (x0: number, y0: number, x1: number, y1: number, r = 2): Forma => (x, y) => {
  const dx = abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, dy = abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r
  return min(max(dx, dy), 0) + hypot(max(dx, 0), max(dy, 0)) - r
}
const union = (...f: Forma[]): Forma => (x, y) => min(...f.map((g) => g(x, y)))
/** Un brazo de fleje, hacia la derecha, terminado en punta de forja. */
const brazo = (x1: number, yc: number, m: number): Forma => (x, y) => { const v = abs(y - yc); return max(v - m, (v - m + (x - x1 + m * 1.25) * 0.8) * 0.78, x - x1 + 1.5, -x - 40) }
const girado = (f: Forma): Forma => (x, y) => f(y, x)
type Remache = readonly [number, number, number]
/** Una pieza de hierro clavada encima de lo que haya: espesor, canto vencido, remaches y la sombra que tira abajo a la derecha. */
function pieza(x: number, y: number, forma: Forma, remaches: readonly Remache[], M: Metal, s: number, debajo: Punto | null, grueso = 3.2, lejos = 1): Punto {
  const mella = (ruido(x * 0.09, y * 0.09, s + 30) - 0.5) * 1.5, d = forma(x, y) + mella
  if (d > 0) {
    // Sombra del fleje sobre la madera: pegada arriba, suelta abajo.
    const ds = min(forma(x - 1.5 * lejos, y - 2 * lejos), forma(x - 3.2 * lejos, y - 4.4 * lejos)), osc = 0.74 * paso(3.4 * lejos, -2, ds) + 0.32 * exp(-max(0, d) / 1.2)
    return debajo ? { ...debajo, sombra: 1 - (1 - debajo.sombra) * (1 - min(0.86, osc)) } : { h: 0, c: [8, 4, 2], metal: 0, a: min(0.8, osc), sombra: 1 }
  }
  const m = martillado(x, y, M, s), canto = paso(0, 3.4, -d)
  let h = m.h * canto + grueso * canto ** 0.6, c = mezcla(por(m.c, 1.35), m.c, paso(0.5, 3.6, -d)), sombra = 0
  for (const [rx, ry, r] of remaches) {
    const q = hypot(x - rx, y - ry) / r
    if (q < 1) { h = grueso + r * 0.95 * sqrt(1 - q * q * 0.97) + (nube(x * 0.5, y * 0.5, s) - 0.5) * 0.35; c = mezcla(M.base, M.claro, 0.45 + 0.3 * ruido(x * 0.4, y * 0.4, s)) }
    else {
      sombra = max(sombra, 0.72 * paso(1.25, 0.72, hypot(x - rx - r * 0.42, y - ry - r * 0.55) / r), 0.6 * paso(1.22, 1, q))
    }
  }
  return { h, c, metal: 0.62, a: 1, sombra }
}

// ---------- Las piezas ----------
const LARGO = 1600, VIGA = 72, LADO = 30, LADO_LARGO = 1100
type Dibujo = { D: number; w: number; h: number; q: number; f: (x: number, y: number) => Punto }
const viga = tablado(LARGO, [38, 34], 560, 3, 190), lado = tablado(LADO_LARGO, [LADO], 430, 21, 170)
const fondo = tablado(1000, [104, 118, 96, 122, 110], 640, 87, 230)
const cada = (desde: number, salto: number, hasta: number): number[] => Array.from({ length: floor((hasta - desde) / salto) + 1 }, (_, i) => desde + i * salto)

const esquina = (x1: 0 | 1, y1: 0 | 1): Dibujo => {
  const W = 136, H = y1 ? 128 : 180, alto = y1 ? LADO : VIGA, ancho = LADO + 3
  const cartela: Forma = (x, y) => max((x + y - ancho - alto - 24) * 0.707, x - 59, y - alto - 26, -x - 40, -y - 40)
  const forma = union(caja(-40, -40, 60, alto + (y1 ? 3 : 0), 1), brazo(126, alto / 2, y1 ? 15 : 22), caja(-40, -40, ancho, alto + 40, 1), girado(brazo(y1 ? 118 : 170, 15, 16)), cartela)
  const r: Remache[] = y1 ? [[15, 15, 6.4], [48, 15, 5], [80, 15, 5], [109, 15, 3.8], [16, 48, 5], [16, 76, 5], [16, 102, 3.8]]
    : [[16, 58, 6.6], [47, 60, 5.2], [47, 12, 5.2], [14, 14, 5.2], [88, 26, 4.4], [88, 46, 4.4], [111, 36, 4], [16, 94, 5.2], [16, 126, 5.2], [16, 153, 4]]
  const fx = (x: number): number => (x1 ? W - x : x), fy = (y: number): number => (y1 ? H - y : y)
  return { D: 1.5, w: W, h: H, q: 0.82, f: (x, y) => pieza(x, y, (a, b) => forma(fx(a), fy(b)), r.map(([a, b, c]) => [fx(a), fy(b), c]), FORJADO, 11 + x1 * 3 + y1 * 5, null) }
}
/** Celular: una cantonera de hierro que abraza el marco fino. */
const cantonera = (x1: 0 | 1, y1: 0 | 1): Dibujo => {
  const L = 46, forma = union(caja(-9, -9, L - 4, 10, 2), caja(-9, -9, 10, L - 4, 2), (x, y) => max((x + y - 27) * 0.707, x - 19, y - 19, -x - 9, -y - 9))
  const f = (v: number, e: number): number => (e ? L - v : v)
  return { D: 2.5, w: L, h: L, q: 0.85, f: (x, y) => pieza(x, y, (a, b) => forma(f(a, x1), f(b, y1)), ([[6.5, 6.5, 3.6], [23, 5.2, 2.6], [36, 5.2, 2.3], [5.2, 23, 2.6], [5.2, 36, 2.3]] as const).map(([a, b, c]) => [f(a, x1), f(b, y1), c]), { ...FORJADO, golpe: 7, hondo: 0.55 }, 31 + x1 + y1 * 2, null, 1.8, 0.6) }
}
/** Fleje que cruza un tablón. `dentro` dice de qué lado abraza el canto que da al mapa: abajo o arriba. */
const fleje = (alto: number, ancho: number, dentro: 'abajo' | 'arriba' = 'abajo'): Dibujo => {
  const x0 = 4, x1 = ancho - 10, k = dentro === 'arriba' ? 3 : 0, r: Remache[] = alto > 50 ? [[20, 15, 5.4], [x1 - 16, 15, 5.4], [20, 57, 5.4], [x1 - 16, 57, 5.4]] : [[x0 + 11, 15 + k, 5], [x1 - 11, 15 + k, 5]]
  return { D: 1.5, w: ancho, h: alto + 9, q: 0.82, f: (x, y) => pieza(x, y, k ? caja(x0, 0.5, x1, alto + 30, 2) : caja(x0, -9, x1, alto + 3, 2), r, FORJADO, 17, null) }
}

/** Placa de acero cepillado: rayas finas a lo largo, bisel, rayones y un remache en cada punta. */
const PLACA = 42, PLACA_W = 260
function placa(tipo: 'comun' | 'activa' | 'oxidada'): Dibujo {
  const base: RGB = tipo === 'comun' ? [52, 55, 59] : tipo === 'activa' ? [136, 140, 144] : [82, 48, 30], alta: RGB = tipo === 'comun' ? [84, 88, 93] : tipo === 'activa' ? [180, 184, 186] : [116, 68, 38]
  const borde = caja(1, 1, PLACA_W - 1, PLACA - 1.5, 3), rem: Remache[] = [[6.3, 6.5, 2.6], [6.3, PLACA - 7, 2.6], [PLACA_W - 6.3, 6.5, 2.6], [PLACA_W - 6.3, PLACA - 7, 2.6]]
  return { D: 2, w: PLACA_W, h: PLACA, q: 0.8, f: (x, y) => {
    const d = borde(x, y) + (ruido(x * 0.2, y * 0.2, 5) - 0.5) * 0.7
    if (d > 0) return { h: 0, c: [6, 4, 3], metal: 0, a: 0.75 * paso(1.6, 0, d), sombra: 1 }
    const raya = ruido(x * 0.02, y * 4.6, 9) * 0.6 + ruido(x * 0.07, y * 9, 10) * 0.4, onda = nube(x * 0.03, y * 0.05, 12)
    let c = mezcla(base, alta, min(1, max(0, 0.1 + raya * 0.75 + (onda - 0.5) * 0.6))), h = 2.6 * paso(0, 3.2, -d) + (raya - 0.5) * 0.16, metal = 0.5
    // Rayones: finos, cruzados, con un labio de metal limpio.
    for (let k = 0; k < 5; k++) {
      const a = azar(k, 1, 77) * PLACA_W, b = 7 + azar(k, 2, 77) * 28, m = (azar(k, 3, 77) - 0.5) * 1.6, l = 8 + 22 * azar(k, 4, 77), q = abs(y - b - (x - a) * m), en = paso(0, 5, x - a) * paso(l, l - 9, x - a)
      h -= 0.3 * en * paso(0.7, 0.1, q); c = mezcla(c, por(alta, 1.2), 0.4 * en * paso(0.6, 0, abs(q - 0.5)))
    }
    if (tipo === 'oxidada') {
      const o = nube(x * 0.05, y * 0.08, 40), cos = paso(0.3, 0.7, o), pica = nube(x * 0.35, y * 0.35, 41)
      c = mezcla(mezcla([58, 50, 45], c, 0.75), mezcla([70, 32, 18], [134, 70, 34], pica * 1.1), cos * 0.9); h += cos * (pica - 0.4) * 1.5; metal = 0.5 * (1 - cos * 0.9)
    }
    let sombra = 0
    for (const [rx, ry, r] of rem) {
      const q = hypot(x - rx, y - ry) / r
      if (q < 1) { h = 2.6 + r * 0.9 * sqrt(1 - q * q * 0.97); c = tipo === 'oxidada' ? [104, 60, 36] : [92, 94, 96] } else sombra = max(sombra, 0.6 * paso(1.3, 0.75, hypot(x - rx - 0.9, y - ry - 1.2) / r), 0.5 * paso(1.3, 1, q))
    }
    return { h, c, metal, a: 1, sombra }
  } }
}
/** El borde al rojo: más caliente en el canto, con manchas donde ya se enfrió. */
const fragua: Dibujo = { D: 2, w: PLACA_W, h: PLACA, q: 0.8, f: (x, y) => {
  const d = -caja(1, 1, PLACA_W - 1, PLACA - 1.5, 3)(x, y), n = nube(x * 0.07, y * 0.12, 90)
  const calor = d < 0 ? 0 : exp(-d / (1.9 + 1.5 * n)) * (0.72 + 0.6 * n), c = calor > 0.62 ? mezcla([255, 142, 38], [255, 226, 150], min(1, (calor - 0.62) / 0.4)) : mezcla([150, 18, 4], [255, 142, 38], calor / 0.62)
  return { h: 0, c: por(c, 0.92), metal: 0, a: min(1, calor * 1.7), sombra: 0 }
} }
/** Canto de hierro con un remache por esquina. El medio queda vacío: ahí va el pergamino o el esmalte. */
function canto(w: number, h: number, ancho: number, rem: number, M: Metal, s: number): Dibujo {
  const fuera = caja(0.4, 0.4, w - 0.4, h - 0.4, 3.5), dentro = caja(ancho, ancho, w - ancho, h - ancho, 2), k = rem * 1.75
  const orejas = union(...[[0, 0], [w, 0], [0, h], [w, h]].map(([a, b]) => (x: number, y: number) => hypot(x - a!, y - b!) - k * 1.75))
  const forma: Forma = (x, y) => max(fuera(x, y), min(-dentro(x, y), orejas(x, y)))
  const r: Remache[] = [[k, k, rem], [w - k, k, rem], [k, h - k, rem], [w - k, h - k, rem]], N = { ...M, golpe: 6, hondo: 0.4 }
  return { D: 2, w, h, q: 0.86, f: (x, y) => (fuera(x, y) > 0 ? { h: 0, c: [0, 0, 0], metal: 0, a: 0, sombra: 0 } : pieza(x, y, (a, b) => forma(a, b) - 0.3, r, N, s, null, 1.7, 0.45)) }
}
/** Chapa lisa para los botones secundarios: laminada y pulida. La luz le resbala de arriba abajo; casi no tiene grano. */
const lisa: Dibujo = { D: 2, w: 200, h: 48, q: 0.88, f: (x, y) => {
  const d = caja(0.8, 0.8, 199.2, 47, 4)(x, y)
  if (d > 0) return { h: 0, c: [6, 5, 4], metal: 0, a: 0.7 * paso(1, 0, d), sombra: 1 }
  const n = nube(x * 0.045, y * 0.06, 8), raya = ruido(x * 0.012, y * 6, 6), reflejo = exp(-(((y - 11 - (n - 0.5) * 9) / 9) ** 2))
  return { h: 2.8 * paso(0, 3.4, -d) + (n - 0.5) * 0.5, c: mezcla([49, 52, 56], [104, 108, 112], min(1, max(0, 0.12 + reflejo * 0.42 + (n - 0.5) * 0.5 + (raya - 0.5) * 0.16))), metal: 0.5, a: 1, sombra: 0 }
} }

const DIBUJOS: Record<string, Dibujo> = {
  viga: { D: 1.5, w: LARGO, h: VIGA, q: 0.62, f: (x, y) => madera(x, y, viga, ROBLE) },
  lado: { D: 1.5, w: LADO_LARGO, h: LADO, q: 0.66, f: (x, y) => madera(x, y, lado, ROBLE, 4) },
  fondo: { D: 1.25, w: 1000, h: 550, q: 0.5, f: (x, y) => { const p = madera(x, y, fondo, ROBLE_OSCURO); return { ...p, c: por(p.c, 0.72) } } },
  'esquina-00': esquina(0, 0), 'esquina-10': esquina(1, 0), 'esquina-01': esquina(0, 1), 'esquina-11': esquina(1, 1),
  'cantonera-00': cantonera(0, 0), 'cantonera-10': cantonera(1, 0), 'cantonera-01': cantonera(0, 1), 'cantonera-11': cantonera(1, 1),
  'fleje-viga': fleje(VIGA, 74), 'fleje-lado': fleje(LADO, 66), 'fleje-base': fleje(LADO, 66, 'arriba'),
  placa: placa('comun'), 'placa-activa': placa('activa'), 'placa-oxidada': placa('oxidada'), fragua,
  'borde-panel': canto(320, 200, 4.6, 3.3, FORJADO, 51), 'borde-boton': canto(180, 48, 4, 2.1, FORJADO, 52), 'chapa-lisa': lisa,
}

const pide = process.argv.slice(2), cuales = Object.entries(DIBUJOS).filter(([n]) => !pide.length || pide.some((p) => n.startsWith(p)))
await mkdir(SALIDA, { recursive: true })
const navegador = await chromium.launch({ channel: 'chrome' }), pagina = await navegador.newPage()
const pesos: Record<string, number> = {}
for (const [n, d] of cuales) {
  const { w, h, px } = rendir(d.w, d.h, d.D, d.f)
  const webp = await pagina.evaluate(async ({ w, h, b64, q }) => {
    const c = new OffscreenCanvas(w, h), datos = Uint8ClampedArray.from(atob(b64), (x) => x.charCodeAt(0))
    c.getContext('2d')!.putImageData(new ImageData(datos, w, h), 0, 0)
    const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: q })).arrayBuffer())
    let s = ''
    for (const x of b) s += String.fromCharCode(x)
    return btoa(s)
  }, { w, h, b64: Buffer.from(px.buffer).toString('base64'), q: d.q })
  const bytes = Buffer.from(webp, 'base64')
  await writeFile(new URL(`${n}.webp`, SALIDA), bytes)
  pesos[n] = bytes.length
}
await navegador.close()
const kb = (n: number): string => (n / 1024).toFixed(1)
console.log(Object.entries(pesos).map(([n, v]) => `${n} ${kb(v)}`).join(' · '), `\ntotal ${kb(Object.values(pesos).reduce((a, b) => a + b, 0))} KB`)
