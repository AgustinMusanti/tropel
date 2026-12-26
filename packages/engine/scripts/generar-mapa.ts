/**
 * Mapa del mundo a partir de Natural Earth (dominio público, vía world-atlas 1:50m).
 * Trabaja sobre los arcos de la topología: cada frontera existe una sola vez, así que dos vecinos comparten
 * exactamente los mismos puntos después de deformar, simplificar y suavizar.
 *   npm run mapa            escribe src/mapa.datos.ts
 *   … -- vista.svg          además, un SVG para mirarlo
 * Qué país va dónde se edita en mundo.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { merge, mesh, neighbors } from 'topojson-client'
import { presimplify, simplify } from 'topojson-simplify'
import type { GeometryCollection, MultiPolygon, Topology } from 'topojson-specification'
import { CONTINENTES, CORTES, FONDO, RECORTES, RUTAS, type LonLat } from './mundo.ts'

type P = [number, number]
type Anillo = number[]
const ANCHO = 2000, MARGEN = 34
/** Detalle de la costa: área mínima, en unidades del mapa, de un vértice que valga la pena. */
const DETALLE = 5
const ISLA_MINIMA = 16

// ---------- Proyección ----------

const CORTE = -168.5, CENTRO = CORTE + 180
const rad = Math.PI / 180
/** Latitud a altura: normal hasta 55°, y cada vez más apretada hacia el polo. */
const ALTURA = (() => {
  const t = [0]
  for (let i = 0; i < 900; i++) {
    const g = i / 10
    t.push(t[i]! + 0.1 * (g < 30 ? 1.12 : g < 55 ? 1.18 : Math.max(0.62, 1.18 - (g - 55) * 0.022)))
  }
  return (g: number): number => {
    const a = Math.min(89.9, Math.abs(g)) * 10, i = Math.floor(a)
    return Math.sign(g) * (t[i]! + (t[i + 1]! - t[i]!) * (a - i))
  }
})()
const girar = (lon: number): number => (lon < CORTE ? lon + 360 : lon)
const plano = ([lon, lat]: LonLat): P => [(girar(lon) - CENTRO) * (0.8 + 0.2 * Math.cos(lat * rad)), -1.1 * ALTURA(lat)]
/**
 * Lupas: agrandan (o achican) una zona y aflojan de a poco alrededor. Con fuerza entre -1 y 2,2 el radio
 * siempre crece, así que nada se dobla ni se cruza y las fronteras siguen coincidiendo.
 */
const LUPAS: { en: LonLat; radio: number; fuerza: number }[] = [
  { en: [14, 48], radio: 26, fuerza: 1.15 },
  { en: [-76, 18], radio: 15, fuerza: 0.45 },
  { en: [100, 64], radio: 38, fuerza: -0.35 },
  { en: [-95, 68], radio: 32, fuerza: -0.25 },
  { en: [-42, 72], radio: 20, fuerza: -0.2 },
  { en: [122, 2], radio: 24, fuerza: 0.35 },
  { en: [137, 38], radio: 14, fuerza: 0.4 },
  { en: [172, -42], radio: 13, fuerza: 0.4 },
]
const deformar = (ll: LonLat): P => {
  let [x, y] = plano(ll)
  for (const l of LUPAS) {
    const [cx, cy] = plano(l.en)
    const dx = x - cx, dy = y - cy, f = l.fuerza * Math.exp(-(dx * dx + dy * dy) / (l.radio * l.radio))
    x += dx * f
    y += dy * f
  }
  return [x, y]
}

// ---------- Países a territorios ----------

const atlas = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('world-atlas/countries-50m.json'), 'utf8')) as Topology
const paises = (atlas.objects.countries as GeometryCollection<{ name: string }>).geometries
const { scale: esc, translate: tr } = atlas.transform!
const arcosLL: LonLat[][] = atlas.arcs.map((arco) => {
  let x = 0, y = 0
  return arco.map(([dx, dy]) => {
    x += dx!
    y += dy!
    const lon = x * esc[0] + tr[0]
    return [girar(lon), y * esc[1] + tr[1]]
  })
})
const defs = CONTINENTES.flatMap((c) => c.territorios.map((t) => ({ ...t, region: c.id })))
const destino = new Map<string, string>()
for (const t of defs) for (const p of t.paises) {
  if (!paises.some((x) => (x.properties as { name: string }).name === p)) throw new Error(`Natural Earth no tiene "${p}"`)
  if (destino.has(p)) throw new Error(`"${p}" está en dos territorios`)
  destino.set(p, t.id)
}
for (const p of FONDO) destino.set(p, 'fondo')

const usos = new Map<number, number>()
const claro = (a: number): number => (a < 0 ? ~a : a)
const puntosDe = (r: Anillo, arcos: P[][]): P[] => r.flatMap((a) => {
  const pts = arcos[claro(a)]!
  return (a < 0 ? [...pts].reverse() : pts).slice(0, -1)
})
const area = (p: P[]): number => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]!; return s + x * v - u * y }, 0) / 2

/** Parte la costa donde la toca el límite y suma el límite como un arco más: los dos lados lo comparten. */
function partir(polis: Anillo[][], { pais, linea, en }: (typeof CORTES)[number]): { suyo: Anillo; resto: Anillo[][] } {
  const lejos = (a: LonLat, b: LonLat): number => Math.hypot(a[0] - b[0], a[1] - b[1])
  const ajenos = new Set(paises.filter((g) => (g.properties as { name: string }).name !== pais).flatMap((g) => ('arcs' in g ? (g.arcs as unknown[]).flat(3) as number[] : [])).map(claro))
  const grande = polis.reduce((a, b) => (puntosDe(b[0]!, arcosLL).length > puntosDe(a[0]!, arcosLL).length ? b : a))
  let anillo = grande[0]!
  const cortar = (p: LonLat): LonLat => {
    let d = Infinity, arco = 0, i = 0
    for (const a of anillo) arcosLL[claro(a)]!.forEach((q, n) => { const x = lejos(p, q); if (x < d) { d = x; arco = claro(a); i = n } })
    const puntos = arcosLL[arco]!
    if (d > 0.3 || ajenos.has(arco)) throw new Error(`El límite de ${pais} no termina en su costa`)
    if (i > 0 && i < puntos.length - 1) {
      const sigue = arcosLL.push(puntos.slice(i)) - 1
      arcosLL[arco] = puntos.slice(0, i + 1)
      anillo = anillo.flatMap((a) => (claro(a) !== arco ? [a] : a < 0 ? [~sigue, a] : [a, sigue]))
    }
    return puntos[i]!
  }
  const de = cortar(linea[0]!), hasta = cortar(linea.at(-1)!), limite = arcosLL.push([de, ...linea.slice(1, -1), hasta]) - 1
  const desde = (p: LonLat, r: Anillo): number => r.findIndex((a) => lejos(a < 0 ? arcosLL[~a]!.at(-1)! : arcosLL[a]![0]!, p) === 0)
  const i = desde(de, anillo), vuelta = [...anillo.slice(i), ...anillo.slice(0, i)], k = desde(hasta, vuelta)
  const lados: [Anillo, Anillo] = [[...vuelta.slice(0, k), ~limite], [...vuelta.slice(k), limite]]
  const adentro = puntosDe(lados[0], arcosLL).reduce((si, [x, y], n, p) => {
    const [u, v] = p[(n + 1) % p.length]!
    return y > en[1] !== v > en[1] && en[0] < ((u - x) * (en[1] - y)) / (v - y) + x ? !si : si
  }, false)
  const [suyo, queda] = adentro ? lados : [lados[1], lados[0]]
  return { suyo, resto: polis.map((p) => (p === grande ? [queda, ...p.slice(1)] : p)) }
}

interface Pedazo { pais: string; terr: string; anillos: Anillo[] }
const pedazos: Pedazo[] = []
const sueltos = new Set<string>()
for (const g of paises) {
  const pais = (g.properties as { name: string }).name
  let polis = (g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []) as Anillo[][]
  const sumar = (terr: string, anillos: Anillo[]): void => {
    pedazos.push({ pais, terr, anillos })
    for (const a of anillos.flat()) usos.set(claro(a), (usos.get(claro(a)) ?? 0) + 1)
  }
  for (const c of CORTES) if (c.pais === pais) {
    const { suyo, resto } = partir(polis, c)
    polis = resto
    sumar(c.a, [suyo])
  }
  for (const anillos of polis) {
    const pts = puntosDe(anillos[0]!, arcosLL)
    // Un islote justo sobre el corte quedaría estirado de punta a punta.
    if (Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0])) > 200) continue
    const lon = pts.reduce((s, p) => s + p[0], 0) / pts.length, lat = pts.reduce((s, p) => s + p[1], 0) / pts.length
    const corte = RECORTES.find((r) => r.pais === pais && lon >= r.caja[0] && lat >= r.caja[1] && lon <= r.caja[2] && lat <= r.caja[3])
    const terr = corte ? corte.a : destino.get(pais) ?? null
    if (!terr) { if (!corte) sueltos.add(pais); continue }
    sumar(terr, anillos)
  }
}
console.log('Sin dibujar:', [...sueltos].join(', '))

// ---------- Escala, simplificación y suavizado ----------

const crudos = arcosLL.map((a) => a.map(deformar))
const usados = [...usos.keys()].flatMap((i) => crudos[i]!)
const minX = Math.min(...usados.map((p) => p[0])), maxX = Math.max(...usados.map((p) => p[0]))
const minY = Math.min(...usados.map((p) => p[1])), maxY = Math.max(...usados.map((p) => p[1]))
const K = (ANCHO - 2 * MARGEN) / (maxX - minX)
const ALTO = Math.round((maxY - minY) * K + 2 * MARGEN)
const aMapa = ([x, y]: P): P => [(x - minX) * K + MARGEN, (y - minY) * K + MARGEN]
const enMapa = (ll: LonLat): P => aMapa(deformar(ll)).map((v) => Math.round(v * 10) / 10) as P

const mayor = new Map<string, number>()
const areaDe = (p: Pedazo, arcos: P[][]): number => Math.abs(area(puntosDe(p.anillos[0]!, arcos)))
const grandes = crudos.map((a) => a.map(aMapa))
for (const p of pedazos) mayor.set(p.terr, Math.max(mayor.get(p.terr) ?? 0, areaDe(p, grandes)))
// Un islote se puede sacar; un país chico rodeado de tierra no, porque dejaría un agujero.
const quedan = pedazos.filter((p) => {
  const s = areaDe(p, grandes)
  return s >= ISLA_MINIMA || s === mayor.get(p.terr) || p.anillos.flat().some((a) => usos.get(claro(a))! > 1)
})

const multi = (id: string, ps: Pedazo[]): MultiPolygon<{ id: string }> => ({ type: 'MultiPolygon', arcs: ps.map((p) => p.anillos), properties: { id } })
const topo = {
  type: 'Topology', arcs: grandes,
  objects: {
    territorios: { type: 'GeometryCollection', geometries: defs.map((t) => multi(t.id, quedan.filter((p) => p.terr === t.id))) },
    paises: { type: 'GeometryCollection', geometries: quedan.filter((p) => p.terr !== 'fondo').map((p) => multi(p.terr, [p])) },
    fondo: { type: 'GeometryCollection', geometries: [multi('fondo', quedan.filter((p) => p.terr === 'fondo'))] },
  },
} as unknown as Topology<{ territorios: GeometryCollection<{ id: string }>; paises: GeometryCollection<{ id: string }>; fondo: GeometryCollection<{ id: string }> }>

const simple = simplify(presimplify(topo), DETALLE)
const puntas = new Map<string, number>()
for (const i of usos.keys()) {
  const a = simple.arcs[i]!
  for (const p of [a[0]!, a.at(-1)!]) puntas.set(p.join(), (puntas.get(p.join()) ?? 0) + 1)
}
const r1 = (v: number): number => Math.round(v * 10) / 10
/** Redondea las esquinas (Chaikin) sin mover las puntas, que son de varios arcos a la vez. */
const suavizar = (a: P[]): P[] => {
  if (a.length < 4) return a
  const cerrado = a[0]!.join() === a.at(-1)!.join() && puntas.get(a[0]!.join()) === 2
  const res: P[] = cerrado ? [] : [a[0]!]
  for (let i = 0; i + 1 < a.length; i++) {
    const [x, y] = a[i]!, [u, v] = a[i + 1]!
    if (cerrado || i > 0) res.push([x * 0.78 + u * 0.22, y * 0.78 + v * 0.22])
    if (cerrado || i + 2 < a.length) res.push([x * 0.22 + u * 0.78, y * 0.22 + v * 0.78])
  }
  res.push(cerrado ? res[0]! : a.at(-1)!)
  return res
}
simple.arcs = (simple.arcs as P[][]).map((a) => suavizar(a.map((p) => [p[0], p[1]])).map(([x, y]): P => [r1(x), r1(y)])
  .filter((p, i, xs) => i === 0 || p[0] !== xs[i - 1]![0] || p[1] !== xs[i - 1]![1])).map((a) => (a.length < 2 ? [a[0]!, a[0]!] : a))

const linea = (p: number[][], cierra = false): string => `M${(cierra ? p.slice(0, -1) : p).map((q) => q.join(' ')).join('L')}${cierra ? 'Z' : ''}`
const poligonos = (c: number[][][][]): string => c.flat().filter((r) => r.length > 3 && Math.abs(area(r.slice(0, -1) as P[])) > 0.5).map((r) => linea(r, true)).join('')
const terrs = simple.objects.territorios.geometries
const unir = (gs: typeof terrs): string => poligonos(merge(simple, gs as never).coordinates)

// ---------- Ficha: el punto más ancho de la isla o el bloque más grande ----------

function ancho(id: string): { punto: P; radio: number } {
  const anillos = (merge(simple, [terrs[defs.findIndex((t) => t.id === id)]] as never).coordinates as P[][][])
    .sort((a, b) => Math.abs(area(b[0]!)) - Math.abs(area(a[0]!)))[0]!
  const lados = anillos.flatMap((r) => r.slice(1).map((q, i) => [r[i]!, q] as const))
  const distancia = (x: number, y: number): number => {
    let d = Infinity, dentro = false
    for (const [[a, b], [c, e]] of lados) {
      if (b > y !== e > y && x < ((c - a) * (y - b)) / (e - b) + a) dentro = !dentro
      const dx = c - a, dy = e - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)))
      d = Math.min(d, Math.hypot(x - a - t * dx, y - b - t * dy))
    }
    return dentro ? d : -d
  }
  const pedida = defs.find((t) => t.id === id)!
  if (pedida.ficha) { const p = enMapa(pedida.ficha); return { punto: p, radio: Math.round(distancia(...p)) } }
  const xs = anillos[0]!.map((p) => p[0]), ys = anillos[0]!.map((p) => p[1])
  let mejor: P = [0, 0], radio = -Infinity
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 4) for (let y = Math.min(...ys); y < Math.max(...ys); y += 4) {
    const d = distancia(x, y)
    if (d > radio) { radio = d; mejor = [r1(x), r1(y)] }
  }
  return { punto: mejor, radio: Math.round(radio) }
}

// ---------- Rutas ----------

const rutas = RUTAS.map(({ entre, eje, puntos, cruza }) => {
  for (const id of entre) if (!defs.some((t) => t.id === id)) throw new Error(`Ruta a "${id}", que no existe`)
  let path: string, medio: P, largo: number
  const p = puntos.map(enMapa)
  let borde: number | undefined
  if (cruza !== undefined) {
    // Dos tramos: del origen al borde izquierdo, y del borde derecho, a la misma altura, al destino.
    const [a, b] = p as [P, P]
    const y = borde = enMapa([CORTE + 0.1, cruza])[1]
    path = `M${a.join(' ')}Q${r1(a[0] / 2)} ${y} 0 ${y}M${ANCHO} ${y}Q${r1((ANCHO + b[0]) / 2)} ${y} ${b.join(' ')}`
    medio = [r1(a[0] / 2), y]
    largo = a[0] + ANCHO - b[0]
  } else {
    const a = p[0]!, b = p.at(-1)!
    const m: P = p.length === 3 ? p[1]! : [r1((a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.12), r1((a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.12)]
    path = `M${a.join(' ')}Q${m.join(' ')} ${b.join(' ')}`
    medio = [r1((a[0] + 2 * m[0] + b[0]) / 4), r1((a[1] + 2 * m[1] + b[1]) / 4)]
    largo = Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  return { id: entre.join('-'), entre, eje, path, medio, largo: Math.round(largo), ...(borde === undefined ? {} : { borde }) }
})

// ---------- Salida ----------

const vecinos = neighbors(terrs as never).map((v, i) => v.filter((k) => k !== i).map((k) => defs[k]!.id).sort())
const enContorno = terrs.map((t) => new Set((merge(simple, [t] as never).coordinates as P[][][]).flat()
  .filter((x) => x.length > 3 && Math.abs(area(x.slice(0, -1))) > 0.5).flat().map((p) => p.join(' '))))
const fronteras = defs.flatMap((a, i) => vecinos[i]!.filter((v) => a.id < v).map((v) => {
  const m = mesh(simple, simple.objects.territorios as never, (p, q) =>
    p !== q && [p, q].every((g) => [a.id, v].includes((g as unknown as { properties: { id: string } }).properties.id)))
  return { entre: [a.id, v], regional: a.region !== defs.find((t) => t.id === v)!.region,
    // Fuera las migas: pedacitos tan chicos que no llegaron al contorno.
    path: m.coordinates.filter((l) => l.every((p) => enContorno[i]!.has(p.join(' ')))).map((l) => linea(l)).join('') }
}))
const datos = {
  ancho: ANCHO, alto: ALTO,
  regiones: CONTINENTES.map((c) => ({
    id: c.id, nombre: c.nombre, bono: c.bono, rotulo: enMapa(c.rotulo),
    contorno: unir(terrs.filter((_, i) => defs[i]!.region === c.id)), territorios: c.territorios.map((t) => t.id),
  })),
  territorios: defs.map((t, i) => {
    const { punto, radio } = ancho(t.id)
    const path = unir([terrs[i]!])
    return {
      id: t.id, nombre: t.nombre, region: t.region, path, ficha: punto, ...(t.guia ? { guia: enMapa(t.guia) } : {}),
      radio, area: Math.round(Math.abs(path.split('M').filter(Boolean).reduce((s, x) => s + area(x.replace('Z', '').split('L').map((q) => q.split(' ').map(Number) as P)), 0))),
      vecinos: vecinos[i]!,
    }
  }),
  rutas,
  costas: [{ masa: 'mundo', path: unir(terrs) }],
  fronteras,
  /** Límites entre países que juegan juntos: solo se dibujan. */
  internas: mesh(simple, simple.objects.paises as never, (a, b) => a !== b
    && (a as unknown as { properties: { id: string } }).properties.id === (b as unknown as { properties: { id: string } }).properties.id).coordinates.map((l) => linea(l)).join(''),
  fondo: poligonos(merge(simple, simple.objects.fondo.geometries as never).coordinates),
}
const json = JSON.stringify(datos)
writeFileSync(new URL('../src/mapa.datos.ts', import.meta.url),
  `// Generado por scripts/generar-mapa.ts. No editar a mano.\nexport const DATOS_MAPA = JSON.parse(${JSON.stringify(json)}) as unknown\n`)
console.log(`${ANCHO}×${ALTO}, ${(json.length / 1024).toFixed(0)} kB`)
for (const t of datos.territorios) console.log(t.nombre.padEnd(20), `r=${t.radio}`.padEnd(7), `área=${t.area}`.padEnd(13), t.vecinos.join(' '))
const fichas = datos.territorios.map((t) => t.ficha)
fichas.forEach((a, i) => fichas.slice(i + 1).forEach((b, k) => {
  const d = Math.hypot(a[0] - b[0], a[1] - b[1])
  if (d < 74) console.log(`Fichas cerca: ${defs[i]!.nombre} – ${defs[i + 1 + k]!.nombre} (${d.toFixed(0)})`)
}))

const vista = process.argv[2]
if (vista) {
  const col: Record<string, string> = { america_norte: '#a9b98f', america_sur: '#cf8f6d', europa: '#8c9fb3', africa: '#b79ab0', asia: '#d6b45f', oceania: '#dd9c86' }
  writeFileSync(vista, `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}"><rect width="100%" height="100%" fill="#c4d0c8"/><path d="${datos.fondo}" fill="#ddd"/>` +
    datos.territorios.map((t) => `<path d="${t.path}" fill="${col[t.region]}" stroke="#432" stroke-width="1.5"/>`).join('') + `<path d="${datos.internas}" fill="none" stroke="#432" stroke-opacity=".3"/>` +
    datos.territorios.map((t) => `<circle cx="${t.ficha[0]}" cy="${t.ficha[1]}" r="21" fill="#fff"/>${t.guia ? `<path d="M${t.ficha.join(' ')}L${t.guia.join(' ')}" stroke="#000"/>` : ''}<text x="${t.ficha[0]}" y="${t.ficha[1] + 36}" font-size="15" text-anchor="middle">${t.nombre}</text>`).join('') +
    rutas.map((r) => `<path d="${r.path}" fill="none" stroke="${r.eje === 'NS' ? 'red' : 'blue'}" stroke-width="3"/>`).join('') +
    datos.regiones.map((r) => `<text x="${r.rotulo[0]}" y="${r.rotulo[1]}" font-size="26" text-anchor="middle">${r.nombre}</text>`).join('') + '</svg>')
}
