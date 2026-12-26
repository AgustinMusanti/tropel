import { describe, expect, it } from 'vitest'
import { IDS, MAPA, otraPunta, region, ruta, rutasDesde, territorio, type RutaMapa } from '../src/index.ts'

const puntos = (path: string): string[] => path.slice(1).replace('Z', '').split('L')
const area = (path: string): number => {
  let total = 0
  for (const sub of path.split('M').filter(Boolean)) {
    const p = puntos(`M${sub}`).map((q) => q.split(' ').map(Number) as [number, number])
    // Con signo: los agujeros van al revés y restan.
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
  it('tiene 37 territorios en 6 continentes con sus bonos', () => {
    expect(IDS).toHaveLength(37)
    expect(new Set(IDS).size).toBe(IDS.length)
    expect(MAPA.regiones.map((r) => [r.nombre, r.bono, r.territorios.length])).toEqual([
      ['América del Norte', 3, 5], ['América del Sur', 4, 6], ['Europa', 6, 8],
      ['África', 3, 5], ['Asia', 6, 9], ['Oceanía', 2, 4],
    ])
  })
  it('es un grafo conexo', () => expect(alcanzados(MAPA.rutas).size).toBe(IDS.length))
  it('la adyacencia es simétrica y nadie limita consigo mismo', () => {
    for (const t of MAPA.territorios) {
      expect(t.vecinos).not.toContain(t.id)
      for (const v of t.vecinos) expect(territorio(v).vecinos).toContain(t.id)
    }
  })
  it('las rutas son las 18 pedidas, con su eje, y no duplican una frontera', () => {
    const eje = (e: string): string[] => MAPA.rutas.filter((r) => r.eje === e).map((r) => r.entre.map((t) => territorio(t).nombre).join(' – '))
    expect(eje('NS')).toEqual([
      'Canadá – Groenlandia', 'Groenlandia – Reino Unido', 'Estados Unidos – Cuba', 'Reino Unido – Francia', 'Suecia – Alemania',
      'España – Argelia', 'Grecia – Egipto', 'Kamchatka – Japón', 'Vietnam – Indonesia', 'Indonesia – Australia',
    ])
    expect(eje('EO')).toEqual([
      'Estados Unidos – Kamchatka', 'Chile – Nueva Zelanda', 'Brasil – Nigeria', 'México – Cuba', 'Reino Unido – Suecia', 'China – Japón', 'India – Indonesia', 'Australia – Nueva Zelanda',
    ])
    for (const r of MAPA.rutas) {
      const [a, b] = r.entre
      expect(territorio(a).vecinos).not.toContain(b)
      expect(ruta(r.id)).toBe(r)
      expect(rutasDesde(a)).toContain(r)
      expect(otraPunta(r, a)).toBe(b)
      expect(otraPunta(r, b)).toBe(a)
    }
  })
  it('dos rutas dan la vuelta: salen por el borde izquierdo y entran por el derecho, a la misma altura', () => {
    const vueltas = MAPA.rutas.filter((r) => r.borde !== undefined)
    expect(vueltas.map((r) => r.id)).toEqual(['estados_unidos-kamchatka', 'chile-nueva_zelanda'])
    for (const r of vueltas) {
      const [sale, entra] = r.path.split('M').filter(Boolean)
      expect(sale).toMatch(new RegExp(` 0 ${r.borde}$`))
      expect(entra).toMatch(new RegExp(`^${MAPA.ancho} ${r.borde}Q`))
    }
  })
  it('Kamchatka limita con Rusia por tierra, y por mar con Estados Unidos y Japón; Rusia ya no sale al mar', () => {
    expect(territorio('kamchatka')).toMatchObject({ nombre: 'Kamchatka', region: 'asia', vecinos: ['rusia'] })
    expect(rutasDesde('kamchatka').map((r) => otraPunta(r, 'kamchatka')).sort()).toEqual(['estados_unidos', 'japon'])
    expect(rutasDesde('rusia')).toEqual([])
    expect(rutasDesde('chile').map((r) => otraPunta(r, 'chile'))).toEqual(['nueva_zelanda'])
    expect(rutasDesde('nueva_zelanda').map((r) => otraPunta(r, 'nueva_zelanda')).sort()).toEqual(['australia', 'chile'])
  })
  it('las fronteras terrestres son las del mundo', () => {
    const limita = (a: string, b: string): boolean => territorio(a).vecinos.includes(b)
    for (const [a, b] of [['argentina', 'chile'], ['mexico', 'colombia'], ['espana', 'francia'], ['egipto', 'arabia_saudita'], ['suecia', 'rusia'], ['grecia', 'turquia'], ['indonesia', 'papua'], ['china', 'vietnam']] as const)
      expect(limita(a, b), `${a}–${b}`).toBe(true)
    // El ultramar no crea vecinos raros, y las islas dependen del mar.
    for (const [a, b] of [['francia', 'brasil'], ['espana', 'argelia'], ['estados_unidos', 'kamchatka'], ['chile', 'nueva_zelanda']] as const) expect(limita(a, b), `${a}–${b}`).toBe(false)
    for (const id of ['groenlandia', 'cuba', 'reino_unido', 'japon', 'australia', 'nueva_zelanda']) expect(territorio(id).vecinos, id).toEqual([])
  })
  it('cada continente tiene al menos 2 accesos', () => {
    for (const r of MAPA.regiones) expect(accesos(r.id, MAPA.rutas), r.nombre).toBeGreaterThanOrEqual(2)
  })
  it.each(['NS', 'EO'] as const)('con solo rutas %s ningún continente queda aislado', (eje) => {
    for (const r of MAPA.regiones) expect(accesos(r.id, MAPA.rutas.filter((x) => x.eje === eje)), r.nombre).toBeGreaterThanOrEqual(1)
  })
  it('dos vecinos comparten exactamente los mismos puntos de borde', () => {
    for (const f of MAPA.fronteras) {
      const borde = f.path.split('M').filter(Boolean).flatMap((x) => x.split('L'))
      for (const id of f.entre) {
        const contorno = new Set(territorio(id).path.split('M').filter(Boolean).flatMap((x) => x.replace('Z', '').split('L')))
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
  it('las fichas no se pisan y con zoom razonable dan un blanco táctil de 44 px en 375 px', () => {
    const zoomMaximo = 5
    for (const [i, a] of MAPA.territorios.entries()) for (const b of MAPA.territorios.slice(i + 1)) {
      const d = Math.hypot(a.ficha[0] - b.ficha[0], a.ficha[1] - b.ficha[1])
      expect(d * (375 / MAPA.ancho) * zoomMaximo, `${a.nombre} – ${b.nombre}`).toBeGreaterThanOrEqual(44)
    }
  })
  it('la ficha está en su tierra, o en el mar con una línea guía hasta ella', () => {
    for (const t of MAPA.territorios) expect(t.radio > 8 !== (t.guia !== undefined), t.nombre).toBe(true)
  })
  it('avisa si se pide algo que no existe', () => {
    expect(() => territorio('atlantida')).toThrow()
    expect(() => region('atlantida')).toThrow()
    expect(rutasDesde('atlantida')).toEqual([])
  })
})
