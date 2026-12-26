import { describe, expect, it } from 'vitest'
import { IDS, MAPA, otraPunta, region, ruta, rutasDesde, territorio, type RutaMapa } from '../src/index.ts'

const puntos = (path: string): string[] => path.slice(1).replace('Z', '').split('L')
const area = (path: string): number => {
  let total = 0
  for (const sub of path.split('M').filter(Boolean)) {
    const p = puntos(`M${sub}`).map((q) => q.split(' ').map(Number) as [number, number])
    total += p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]!; return s + x * v - u * y }, 0)
  }
  return Math.abs(total) / 2
}
const alcanzados = (rutas: RutaMapa[]): Set<string> => {
  const visto = new Set([IDS[0]!]), cola = [IDS[0]!]
  while (cola.length) {
    const id = cola.pop()!
    const mar = rutas.filter((r) => r.entre.includes(id)).map((r) => otraPunta(r, id))
    for (const v of [...territorio(id).vecinos, ...mar]) if (!visto.has(v)) { visto.add(v); cola.push(v) }
  }
  return visto
}
/** Conexiones de una región con el resto: fronteras terrestres y rutas. */
const accesos = (id: string, rutas: RutaMapa[]): number => {
  const suyos = new Set(region(id).territorios)
  const tierra = [...suyos].flatMap((t) => territorio(t).vecinos.filter((v) => !suyos.has(v))).length
  return tierra + rutas.filter((r) => suyos.has(r.entre[0]) !== suyos.has(r.entre[1])).length
}

describe('mapa', () => {
  it('tiene 36 territorios en 6 regiones con sus bonos', () => {
    expect(IDS).toHaveLength(36)
    expect(new Set(IDS).size).toBe(36)
    expect(MAPA.regiones.map((r) => [r.nombre, r.bono, r.territorios.length])).toEqual([
      ['Cardal', 2, 4], ['Bruma', 3, 5], ['Ferral', 4, 6], ['Marejada', 4, 6], ['Vidrial', 5, 7], ['Corona', 6, 8],
    ])
  })
  it('es un grafo conexo', () => expect(alcanzados(MAPA.rutas).size).toBe(36))
  it('la adyacencia es simétrica y nadie limita consigo mismo', () => {
    for (const t of MAPA.territorios) {
      expect(t.vecinos).not.toContain(t.id)
      for (const v of t.vecinos) expect(territorio(v).vecinos).toContain(t.id)
    }
  })
  it('las rutas son entre 10 y 14, unen regiones distintas y no duplican una frontera', () => {
    expect(MAPA.rutas.length).toBeGreaterThanOrEqual(10)
    expect(MAPA.rutas.length).toBeLessThanOrEqual(14)
    for (const r of MAPA.rutas) {
      const [a, b] = r.entre
      expect(territorio(a).region).not.toBe(territorio(b).region)
      expect(territorio(a).vecinos).not.toContain(b)
      expect(ruta(r.id)).toBe(r)
      expect(rutasDesde(a)).toContain(r)
      expect(otraPunta(r, a)).toBe(b)
      expect(otraPunta(r, b)).toBe(a)
    }
  })
  it('cada región tiene al menos 2 accesos', () => {
    for (const r of MAPA.regiones) expect(accesos(r.id, MAPA.rutas), r.nombre).toBeGreaterThanOrEqual(2)
  })
  it.each(['NS', 'EO'] as const)('con solo rutas %s ninguna región queda aislada', (eje) => {
    for (const r of MAPA.regiones) expect(accesos(r.id, MAPA.rutas.filter((x) => x.eje === eje)), r.nombre).toBeGreaterThanOrEqual(1)
  })
  it('solo Ferral y Corona comparten masa continental', () => {
    const cruces = new Set(MAPA.fronteras.filter((f) => f.regional).map((f) => f.entre.map((t) => territorio(t).region).sort().join('-')))
    expect([...cruces]).toEqual(['corona-ferral'])
    expect(MAPA.costas).toHaveLength(5)
  })
  it('dos vecinos comparten exactamente los mismos puntos de borde', () => {
    for (const f of MAPA.fronteras) {
      const borde = puntos(f.path)
      for (const id of f.entre) {
        const contorno = new Set(puntos(territorio(id).path))
        expect(borde.every((p) => contorno.has(p)), `${f.entre}`).toBe(true)
      }
    }
    const pares = new Set(MAPA.fronteras.map((f) => [...f.entre].sort().join()))
    const vecinos = new Set(MAPA.territorios.flatMap((t) => t.vecinos.map((v) => [t.id, v].sort().join())))
    expect(pares).toEqual(vecinos)
  })
  it('no hay huecos ni superposiciones: las áreas suman la de la costa', () => {
    const tierra = MAPA.territorios.reduce((s, t) => s + area(t.path), 0)
    const costa = MAPA.costas.reduce((s, c) => s + area(c.path), 0)
    expect(Math.abs(tierra - costa) / costa).toBeLessThan(1e-6)
  })
  it('cada territorio admite un blanco táctil de 44 px con zoom razonable en 375 px', () => {
    const zoomMaximo = 4
    for (const t of MAPA.territorios) expect(2 * t.radio * (375 / MAPA.ancho) * zoomMaximo, t.nombre).toBeGreaterThanOrEqual(44)
  })
  it('avisa si se pide algo que no existe', () => {
    expect(() => territorio('atlantida')).toThrow()
    expect(() => region('atlantida')).toThrow()
    expect(rutasDesde('atlantida')).toEqual([])
  })
})
