/**
 * Generador determinístico del archipiélago.
 *
 * 1. Malla fina de Voronoi, relajada con Lloyd.
 * 2. Cada celda va a mar o a un territorio, según semillas ubicadas a mano.
 * 3. Los bordes se arman como arcos ÚNICOS entre nudos: dos vecinos usan los mismos puntos,
 *    así que no puede haber huecos ni superposiciones.
 * 4. El ruido es un campo de desplazamiento que depende solo de la posición: conserva la topología.
 *
 * Uso: npm run mapa
 */
import { writeFileSync } from 'node:fs'
import { Delaunay } from 'd3-delaunay'

const SEMILLA = 7341
const ANCHO = 1500
const ALTO = 1100
const CELDAS = 5200
type P = [number, number]

function azar(semilla: number): () => number {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function ruidoDeValor(semilla: number): (x: number, y: number) => number {
  const h = (ix: number, iy: number): number => {
    let n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(semilla, 2147483647)
    n = Math.imul(n ^ (n >>> 13), 1274126177)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
  }
  const s = (t: number): number => t * t * (3 - 2 * t)
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y)
    const u = s(x - ix), v = s(y - iy)
    const a = h(ix, iy) * (1 - u) + h(ix + 1, iy) * u
    const b = h(ix, iy + 1) * (1 - u) + h(ix + 1, iy + 1) * u
    return (a * (1 - v) + b * v) * 2 - 1
  }
}

// ---------- Geografía escrita a mano ----------

const REGIONES = [
  { id: 'cardal', nombre: 'Cardal', bono: 2 },
  { id: 'bruma', nombre: 'Bruma', bono: 3 },
  { id: 'ferral', nombre: 'Ferral', bono: 4 },
  { id: 'marejada', nombre: 'Marejada', bono: 4 },
  { id: 'vidrial', nombre: 'Vidrial', bono: 5 },
  { id: 'corona', nombre: 'Corona', bono: 6 },
] as const

/** Regiones que comparten masa continental: entre ellas no se abre mar. */
const MASA: Record<string, string> = { ferral: 'continente', corona: 'continente' }

const SEMILLAS: [string, string, number, number][] = [
  ['Punta Mora', 'cardal', 145, 800], ['Salitral', 'cardal', 235, 690],
  ['Los Hornos', 'cardal', 275, 815], ['Caleta Honda', 'cardal', 225, 935],
  ['Velo Alto', 'bruma', 275, 145], ['Turbera', 'bruma', 160, 255],
  ['Ciénaga Gris', 'bruma', 285, 290], ['Sauceda', 'bruma', 390, 225], ['Puerto Niebla', 'bruma', 215, 420],
  ['Yunque', 'ferral', 715, 150], ['Escoria', 'ferral', 590, 215], ['Cobriza', 'ferral', 595, 350],
  ['Tres Fraguas', 'ferral', 725, 290], ['Minas Viejas', 'ferral', 710, 440], ['Paso Chispa', 'ferral', 850, 335],
  ['Rompiente', 'marejada', 640, 680], ['Isla Ronca', 'marejada', 525, 780], ['Las Boyas', 'marejada', 785, 735],
  ['Bajo Sereno', 'marejada', 660, 815], ['Cabo Terco', 'marejada', 590, 940], ['Dos Mareas', 'marejada', 780, 880],
  ['Espejada', 'vidrial', 1060, 745], ['Cuarzal', 'vidrial', 1195, 690], ['Filo Claro', 'vidrial', 1340, 745],
  ['Pozo Azul', 'vidrial', 1190, 825], ['Duna Blanca', 'vidrial', 1050, 895],
  ['Arenal Mayor', 'vidrial', 1185, 965], ['Reflejo', 'vidrial', 1335, 890],
  ['Atalaya', 'corona', 1085, 130], ['Pico Manso', 'corona', 1225, 165], ['Nido Alto', 'corona', 1360, 240],
  ['Umbral', 'corona', 985, 250], ['Roca Madre', 'corona', 1130, 285], ['La Cornisa', 'corona', 1290, 370],
  ['Quebrada Sur', 'corona', 1040, 420], ['Balcón', 'corona', 1180, 450],
]

/** Rutas marítimas, a mano. El eje dice qué viento las abre. */
const RUTAS: [string, string, 'NS' | 'EO', P?][] = [
  ['Puerto Niebla', 'Salitral', 'NS'],
  ['Turbera', 'Punta Mora', 'NS', [40, 560]], // bordea Puerto Niebla por el oeste
  ['Minas Viejas', 'Rompiente', 'NS'],
  ['Cobriza', 'Isla Ronca', 'NS'],
  ['Quebrada Sur', 'Espejada', 'NS'],
  ['Balcón', 'Cuarzal', 'NS'],
  ['La Cornisa', 'Filo Claro', 'NS'],
  ['Sauceda', 'Escoria', 'EO'],
  ['Puerto Niebla', 'Cobriza', 'EO'],
  ['Los Hornos', 'Isla Ronca', 'EO'],
  ['Caleta Honda', 'Cabo Terco', 'EO'],
  ['Las Boyas', 'Espejada', 'EO'],
  ['Dos Mareas', 'Duna Blanca', 'EO'],
]

const slug = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ /g, '_')

const terr = SEMILLAS.map(([nombre, region, x, y]) => ({ id: slug(nombre), nombre, region, x, y }))
const masaDe = (t: number): string => MASA[terr[t]!.region] ?? terr[t]!.region

// ---------- 1. Malla ----------

const rnd = azar(SEMILLA)
let pts: P[] = Array.from({ length: CELDAS }, () => [rnd() * ANCHO, rnd() * ALTO])
for (let k = 0; k < 6; k++) {
  const vor = Delaunay.from(pts).voronoi([0, 0, ANCHO, ALTO])
  pts = pts.map((p, i) => {
    const pol = vor.cellPolygon(i)
    if (!pol) return p
    let a = 0, cx = 0, cy = 0
    for (let j = 0; j < pol.length - 1; j++) {
      const [x0, y0] = pol[j]!, [x1, y1] = pol[j + 1]!
      const c = x0 * y1 - x1 * y0
      a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
    }
    return a === 0 ? p : [cx / (3 * a), cy / (3 * a)]
  })
}
const del = Delaunay.from(pts)
const vor = del.voronoi([0, 0, ANCHO, ALTO])

// ---------- 2. Etiquetas ----------

const n1 = ruidoDeValor(19), n2 = ruidoDeValor(23), n3 = ruidoDeValor(37), n4 = ruidoDeValor(53)
const dist = (a: P, x: number, y: number): number => Math.hypot(a[0] - x, a[1] - y)

const RADIO = 94
const ESTRECHO = 62
let etiqueta = pts.map((p) => {
  let mejor = -1, d1 = Infinity
  terr.forEach((t, i) => { const d = dist(p, t.x, t.y); if (d < d1) { d1 = d; mejor = i } })
  let d2 = Infinity
  terr.forEach((t, i) => { if (masaDe(i) !== masaDe(mejor)) d2 = Math.min(d2, dist(p, t.x, t.y)) })
  const costa = RADIO + 32 * n1(p[0] / 120, p[1] / 120) + 14 * n2(p[0] / 34, p[1] / 34)
  const borde = p[0] < 34 || p[1] < 34 || p[0] > ANCHO - 34 || p[1] > ALTO - 34
  return d1 < costa && d2 - d1 > ESTRECHO && !borde ? mejor : -1
})

const componente = (inicio: number, vale: (c: number) => boolean): Set<number> => {
  const visto = new Set([inicio]), cola = [inicio]
  while (cola.length) for (const v of del.neighbors(cola.pop()!)) if (!visto.has(v) && vale(v)) { visto.add(v); cola.push(v) }
  return visto
}
/** Devuelve los índices sueltos: los que no están en el componente más grande de su grupo. */
const sueltos = (celdas: number[], vale: (c: number) => boolean): number[] => {
  const resto = new Set(celdas)
  let mayor = new Set<number>()
  while (resto.size) {
    const c = componente(resto.values().next().value!, vale)
    c.forEach((x) => resto.delete(x))
    if (c.size > mayor.size) mayor = c
  }
  return celdas.filter((c) => !mayor.has(c))
}

// Relajación de los territorios dentro de la tierra de su región.
const tierra = etiqueta.map((e) => (e < 0 ? null : terr[e]!.region))
const centros: P[] = terr.map((t) => [t.x, t.y])
for (let k = 0; k < 5; k++) {
  const suma = terr.map(() => [0, 0, 0] as [number, number, number])
  etiqueta = pts.map((p, i) => {
    if (!tierra[i]) return -1
    let mejor = -1, dm = Infinity
    terr.forEach((t, j) => {
      if (t.region !== tierra[i]) return
      const d = dist(p, centros[j]![0], centros[j]![1]) + 11 * n3(p[0] / 40, p[1] / 40 + j * 9)
      if (d < dm) { dm = d; mejor = j }
    })
    const s = suma[mejor]!
    s[0] += p[0]; s[1] += p[1]; s[2]++
    return mejor
  })
  if (k < 4) suma.forEach((s, j) => { if (s[2]) centros[j] = [s[0] / s[2], s[1] / s[2]] })
}
// Sin exclaves ni lagunas internas.
for (let vuelta = 0; vuelta < 3; vuelta++) {
  terr.forEach((_, j) => {
    const celdas = etiqueta.flatMap((e, i) => (e === j ? [i] : []))
    for (const c of sueltos(celdas, (v) => etiqueta[v] === j)) {
      const otros = [...del.neighbors(c)].map((v) => etiqueta[v]!).filter((e) => e !== j)
      etiqueta[c] = otros.find((e) => e >= 0 && terr[e]!.region === terr[j]!.region) ?? -1
    }
  })
  const mar = etiqueta.flatMap((e, i) => (e < 0 ? [i] : []))
  for (const c of sueltos(mar, (v) => etiqueta[v]! < 0)) {
    etiqueta[c] = [...del.neighbors(c)].map((v) => etiqueta[v]!).find((e) => e >= 0) ?? -1
  }
}

// ---------- 3. Arcos ----------

const { halfedges, triangles } = del
const vert = (t: number): P => [vor.circumcenters[2 * t]!, vor.circumcenters[2 * t + 1]!]
interface Lado { a: number; b: number; x: number; y: number }
const lados: Lado[] = []
const porVert = new Map<number, number[]>()
for (let e = 0; e < halfedges.length; e++) {
  const o = halfedges[e]!
  if (o < e) continue
  const x = etiqueta[triangles[e]!]!, y = etiqueta[triangles[o]!]!
  if (x === y) continue
  const a = Math.floor(e / 3), b = Math.floor(o / 3)
  const k = lados.push({ a, b, x: Math.min(x, y), y: Math.max(x, y) }) - 1
  for (const v of [a, b]) porVert.set(v, [...(porVert.get(v) ?? []), k])
}

function chaikin(l: P[], cerrado: boolean): P[] {
  const s: P[] = []
  const n = l.length
  if (!cerrado) s.push(l[0]!)
  for (let i = 0; i < (cerrado ? n : n - 1); i++) {
    const p = l[i]!, q = l[(i + 1) % n]!
    if (cerrado || i > 0) s.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25])
    if (cerrado || i < n - 2) s.push([p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75])
  }
  if (!cerrado) s.push(l[n - 1]!)
  return s
}
/** Campo de desplazamiento: función pura de la posición, igual para los dos lados de un borde. */
const ondular = ([x, y]: P): P => {
  const r = (v: number): number => Math.round(v * 10) / 10
  return [
    r(x + 7 * n1(x / 30, y / 30) + 2.6 * n2(x / 8, y / 8)),
    r(y + 7 * n3(x / 30, y / 30) + 2.6 * n4(x / 8, y / 8)),
  ]
}

interface Arco { x: number; y: number; pts: P[]; cerrado: boolean }
const arcos: Arco[] = []
const usado = new Set<number>()
const esNudo = (v: number): boolean => porVert.get(v)!.length !== 2
const trazar = (k0: number, desde: number): void => {
  const cadena = [desde]
  let k = k0, v = desde
  for (;;) {
    usado.add(k)
    const l = lados[k]!
    v = l.a === v ? l.b : l.a
    cadena.push(v)
    if (esNudo(v)) break
    const sig = porVert.get(v)!.find((q) => !usado.has(q))
    if (sig === undefined) break
    k = sig
  }
  const cerrado = cadena[0] === cadena.at(-1) && !esNudo(cadena[0]!)
  let p = (cerrado ? cadena.slice(0, -1) : cadena).map(vert)
  p = chaikin(chaikin(p, cerrado), cerrado)
  if (cerrado) p.push(p[0]!)
  arcos.push({ x: lados[k0]!.x, y: lados[k0]!.y, pts: p.map(ondular), cerrado })
}
for (const [v, ks] of porVert) if (esNudo(v)) for (const k of ks) if (!usado.has(k)) trazar(k, v)
lados.forEach((l, k) => { if (!usado.has(k)) trazar(k, l.a) })

const clave = (p: P): string => p.join(',')
/** Une arcos en anillos cerrados; devuelve el más largo primero. */
function anillos(lista: Arco[]): P[][] {
  const resto = lista.map((a) => a.pts)
  const res: P[][] = []
  while (resto.length) {
    const an = [...resto.pop()!]
    while (clave(an[0]!) !== clave(an.at(-1)!)) {
      const fin = clave(an.at(-1)!)
      const i = resto.findIndex((r) => clave(r[0]!) === fin || clave(r.at(-1)!) === fin)
      if (i < 0) throw new Error('Anillo abierto')
      const r = resto.splice(i, 1)[0]!
      an.push(...(clave(r[0]!) === fin ? r : [...r].reverse()).slice(1))
    }
    res.push(an)
  }
  return res.sort((a, b) => b.length - a.length)
}
const linea = (p: P[]): string => 'M' + p.map((q) => q.join(' ')).join('L')
const anilloAPath = (p: P[]): string => linea(p.slice(0, -1)) + 'Z'

// ---------- 4. Salida ----------

const dentro = (pol: P[], x: number, y: number): boolean => {
  let d = false
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [xi, yi] = pol[i]!, [xj, yj] = pol[j]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d
  }
  return d
}
const distBorde = (pol: P[], x: number, y: number): number => Math.min(...pol.map((q) => dist(q, x, y)))
const area = (pol: P[]): number =>
  Math.abs(pol.reduce((s, [x, y], i) => { const [u, v] = pol[(i + 1) % pol.length]!; return s + x * v - u * y }, 0)) / 2
const largo = (p: P[]): number => p.slice(1).reduce((s, q, i) => s + dist(q, p[i]![0], p[i]![1]), 0)

const poligonos = terr.map((t, j) => {
  const an = anillos(arcos.filter((a) => a.x === j || a.y === j))
  if (an.length !== 1) throw new Error(`${t.nombre} tiene ${an.length} anillos`)
  return an[0]!
})
const fichas = poligonos.map((pol) => {
  const xs = pol.map((p) => p[0]), ys = pol.map((p) => p[1])
  let mejor: P = [0, 0], r = -1
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 4)
    for (let y = Math.min(...ys); y < Math.max(...ys); y += 4)
      if (dentro(pol, x, y)) { const d = distBorde(pol, x, y); if (d > r) { r = d; mejor = [Math.round(x), Math.round(y)] } }
  return { punto: mejor, radio: Math.round(r) }
})

const contacto = new Map<string, number>()
for (const a of arcos) if (a.x >= 0) contacto.set(`${a.x}-${a.y}`, (contacto.get(`${a.x}-${a.y}`) ?? 0) + largo(a.pts))
const vecinos: string[][] = terr.map(() => [])
for (const [k, l] of contacto) {
  if (l < 26) throw new Error(`Contacto ambiguo (${l.toFixed(0)}): ${k.split('-').map((i) => terr[+i]!.nombre)}`)
  const [i, j] = k.split('-').map(Number) as [number, number]
  vecinos[i]!.push(terr[j]!.id); vecinos[j]!.push(terr[i]!.id)
}

const idx = (nombre: string): number => {
  const i = terr.findIndex((t) => t.nombre === nombre)
  if (i < 0) throw new Error(`No existe ${nombre}`)
  return i
}
const costaDe = (j: number): P[] => arcos.filter((a) => a.x === -1 && a.y === j).flatMap((a) => a.pts)
const rutas = RUTAS.map(([a, b, eje, via], n) => {
  const A = costaDe(idx(a)), B = costaDe(idx(b))
  let m: [P, P] | null = null, dm = Infinity
  for (const p of A) for (const q of B) { const d = dist(p, q[0], q[1]); if (d < dm) { dm = d; m = [p, q] } }
  if (via) {
    const cerca = (c: P[]): P => c.reduce((u, v) => (dist(v, ...via) < dist(u, ...via) ? v : u))
    m = [cerca(A), cerca(B)]
    dm = dist(m[0], ...m[1])
  }
  if (!m) throw new Error(`Ruta sin costa: ${a}–${b}`)
  const [p, q] = m
  const curva = Math.min(26, dm * 0.16) * (n % 2 ? 1 : -1)
  const r = (v: number): number => Math.round(v * 10) / 10
  const cx = via ? via[0] : r((p[0] + q[0]) / 2 - ((q[1] - p[1]) / dm) * curva)
  const cy = via ? via[1] : r((p[1] + q[1]) / 2 + ((q[0] - p[0]) / dm) * curva)
  return {
    id: `${terr[idx(a)]!.id}-${terr[idx(b)]!.id}`, entre: [terr[idx(a)]!.id, terr[idx(b)]!.id], eje,
    path: `M${p.join(' ')}Q${cx} ${cy} ${q.join(' ')}`,
    medio: [r((p[0] + 2 * cx + q[0]) / 4), r((p[1] + 2 * cy + q[1]) / 4)], largo: Math.round(dm),
  }
})

const costas = [...new Set(terr.map((_, i) => masaDe(i)))].map((m) => ({
  masa: m, path: anillos(arcos.filter((a) => a.x === -1 && masaDe(a.y) === m)).map(anilloAPath).join(''),
}))
const contornos = REGIONES.map((r) => {
  const es = (i: number): boolean => i >= 0 && terr[i]!.region === r.id
  return anillos(arcos.filter((a) => es(a.x) !== es(a.y))).map(anilloAPath).join('')
})

const datos = {
  ancho: ANCHO, alto: ALTO,
  regiones: REGIONES.map((r, i) => ({ ...r, contorno: contornos[i], territorios: terr.filter((t) => t.region === r.id).map((t) => t.id) })),
  territorios: terr.map((t, i) => ({
    id: t.id, nombre: t.nombre, region: t.region, path: anilloAPath(poligonos[i]!),
    ficha: fichas[i]!.punto, radio: fichas[i]!.radio, area: Math.round(area(poligonos[i]!)), vecinos: vecinos[i]!.sort(),
  })),
  rutas,
  costas,
  fronteras: arcos.filter((a) => a.x >= 0).map((a) => ({
    entre: [terr[a.x]!.id, terr[a.y]!.id], regional: terr[a.x]!.region !== terr[a.y]!.region, path: linea(a.pts),
  })),
}
writeFileSync(
  new URL('../src/mapa.datos.ts', import.meta.url),
  '// Generado por scripts/generar-mapa.ts. No editar a mano.\n' +
    `export const DATOS_MAPA = JSON.parse(${JSON.stringify(JSON.stringify(datos))}) as unknown\n`,
)
for (const t of datos.territorios) console.log(t.nombre.padEnd(15), `r=${t.radio}`.padEnd(6), `área=${t.area}`.padEnd(12), t.vecinos.join(' '))
for (const r of rutas) console.log(r.eje, r.id, r.largo)

if (process.argv[2]) {
  const col: Record<string, string> = { cardal: '#c9a', bruma: '#9bc', ferral: '#c98', marejada: '#8ba', vidrial: '#dc9', corona: '#aab' }
  writeFileSync(process.argv[2], `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${ALTO}"><rect width="100%" height="100%" fill="#eee"/>` +
    datos.territorios.map((t) => `<path d="${t.path}" fill="${col[t.region]}" stroke="#333"/><circle cx="${t.ficha[0]}" cy="${t.ficha[1]}" r="${t.radio}" fill="none" stroke="#fff"/><text x="${t.ficha[0]}" y="${t.ficha[1]}" font-size="15" text-anchor="middle">${t.nombre}</text>`).join('') +
    rutas.map((r) => `<path d="${r.path}" fill="none" stroke="${r.eje === 'NS' ? 'red' : 'blue'}" stroke-width="3"/>`).join('') + '</svg>')
}
