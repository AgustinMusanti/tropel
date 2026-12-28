import { describe, expect, it } from 'vitest'
import { TERRENOS, type Terreno,
  aplicar, AccionInvalida, CONFIG, crearMazo, crearPartida, cuantosTiene, IDS, jugadorActivo, MAPA, NEUTRAL, puntosDe, refuerzosDe, region,
  territoriosDe, type Accion, type Estado, type Simbolo,
} from '../src/index.ts'
import { CASAS, cartaDe, cartaDePais, conComandante, conSuerte, correr, darCartas, de, escena, motivo, nueva, pasarTurno, tropasTotales } from './ayuda.ts'

const A = 0, B = 1
const porSimbolo = (s: Simbolo, n = 1) => crearMazo().filter((c) => c.simbolo === s).slice(0, n)

describe('preparación', () => {
  it.each([2, 3, 4, 5, 6])('reparte bien para %i', (n) => {
    const prep = CONFIG.preparacion[n]!
    for (let s = 0; s < 40; s++) {
      const e = nueva(n, s)
      for (const j of e.jugadores) expect(cuantosTiene(e, j.id)).toBe(prep.territorios)
      expect(cuantosTiene(e, NEUTRAL)).toBe(prep.neutrales)
      for (const id of IDS) expect(e.territorios[id]!.tropas).toBe(e.territorios[id]!.dueno === NEUTRAL ? CONFIG.tropasNeutrales : 1)
      for (const r of MAPA.regiones) expect(new Set(r.territorios.map((t) => e.territorios[t]!.dueno)).size).toBeGreaterThan(1)
      e.orden.forEach((j, i) => {
        const total = prep.tropasExtra + i * CONFIG.compensacionPorPuesto[n]!
        expect(e.jugadores[j]).toMatchObject({ porUbicar: Math.ceil(total / 2), reserva: Math.floor(total / 2) })
      })
      expect(new Set(e.jugadores.map((j) => j.objetivo)).size).toBe(n)
      for (const j of e.jugadores) expect(e.territorios[j.comandante.territorio!]!.dueno).toBe(j.id)
    }
  })
  it('la misma semilla da la misma partida, y otra semilla da otra', () => {
    expect(nueva(3, 42)).toEqual(nueva(3, 42))
    expect(nueva(3, 42)).not.toEqual(nueva(3, 43))
  })
  it('rechaza cantidades y casas inválidas', () => {
    const j = { nombre: 'X', casa: 'petrel' as const, control: 'humano' as const }
    expect(() => crearPartida({ semilla: 1, jugadores: [j] })).toThrow(AccionInvalida)
    expect(() => crearPartida({ semilla: 1, jugadores: [j, j] })).toThrow('casa distinta')
  })
})

describe('ubicación inicial', () => {
  it('es simultánea, se puede deshacer y arranca cuando todos confirman', () => {
    let e = nueva(2, 7)
    const [a, b] = [territoriosDe(e, A)[0]!, territoriosDe(e, B)[0]!]
    const total = e.jugadores[A]!.porUbicar
    e = correr(e,
      { tipo: 'ubicar', jugador: B, territorio: b, cantidad: 2 },
      { tipo: 'ubicar', jugador: A, territorio: a, cantidad: 3 },
      { tipo: 'deshacer', jugador: A }).e
    expect(e.territorios[a]!.tropas).toBe(1)
    expect(e.jugadores[A]!.porUbicar).toBe(total)
    expect(motivo(e, { tipo: 'deshacer', jugador: A })).toBe('No hay nada para deshacer.')
    expect(motivo(e, { tipo: 'confirmar_ubicacion', jugador: A })).toContain(`${total} tropas`)
    e = correr(e, { tipo: 'repartir_por_mi', jugador: A }, { tipo: 'ubicar_comandante', jugador: A, territorio: a }, { tipo: 'confirmar_ubicacion', jugador: A }).e
    expect(e.fase).toBe('ubicacion')
    expect(motivo(e, { tipo: 'repartir_por_mi', jugador: A })).toContain('Ya confirmaste')
    const v1 = correr(e, { tipo: 'repartir_por_mi', jugador: B }, { tipo: 'confirmar_ubicacion', jugador: B })
    // Segunda vuelta: llega la otra mitad y todos vuelven a ubicar.
    expect(de(v1.ev, 'vuelta_iniciada')).toEqual([{ tipo: 'vuelta_iniciada', vuelta: 2 }])
    expect(v1.e).toMatchObject({ fase: 'ubicacion', vuelta: 2 })
    expect(v1.e.jugadores.map((j) => [j.porUbicar, j.reserva, j.listo])).toEqual(e.jugadores.map((j) => [j.reserva, 0, false]))
    expect(motivo(v1.e, { tipo: 'deshacer', jugador: A })).toBe('No hay nada para deshacer.')
    const r = correr(v1.e, ...[A, B].flatMap((jugador): Accion[] => [{ tipo: 'repartir_por_mi', jugador }, { tipo: 'confirmar_ubicacion', jugador }]))
    expect(r.e.fase).toBe('refuerzos')
    expect(r.e.jugadores[A]!.comandante.territorio).toBe(a)
    expect(de(r.ev, 'turno_iniciado')[0]!.jugador).toBe(r.e.orden[0])
  })
  it('no deja poner tropas ajenas, de más ni fraccionadas', () => {
    const e = nueva(2, 7)
    const a = territoriosDe(e, A)[0]!, b = territoriosDe(e, B)[0]!
    expect(motivo(e, { tipo: 'ubicar', jugador: A, territorio: b, cantidad: 1 })).toContain('tuyos')
    for (const cantidad of [0, -1, 1.5, 99, NaN]) expect(motivo(e, { tipo: 'ubicar', jugador: A, territorio: a, cantidad })).toContain('por ubicar')
    expect(motivo(e, { tipo: 'ubicar_comandante', jugador: A, territorio: b })).toContain('territorio tuyo')
    expect(motivo(e, { tipo: 'terminar_refuerzos', jugador: A })).toContain('iniciales')
  })
})

describe('refuerzos', () => {
  it('son el mínimo, o los territorios sobre el divisor, más los bonos de región', () => {
    expect(refuerzosDe(escena({ rd_congo: [A, 1] }), A).total).toBe(CONFIG.refuerzoMinimo)
    const oceania = Object.fromEntries(region('oceania').territorios.map((t) => [t, [A, 1] as [number, number]]))
    const e = escena({ ...oceania, ...Object.fromEntries(region('asia').territorios.map((t) => [t, [A, 1] as [number, number]])) })
    expect(refuerzosDe(e, A)).toMatchObject({ base: Math.max(3, Math.floor(13 / CONFIG.refuerzoDivisor)), bonos: ['asia', 'oceania'].map((r) => ({ region: r, tropas: region(r).bono })) })
    expect(puntosDe(e, A)).toBe(region('asia').territorios.length + region('oceania').territorios.length + region('asia').bono + region('oceania').bono)
  })
  it('hay que ubicar todo antes de atacar', () => {
    const e = escena({ rd_congo: [A, 2], nigeria: [B, 1] })
    e.fase = 'refuerzos'
    e.jugadores[A]!.porUbicar = 3
    expect(motivo(e, { tipo: 'terminar_refuerzos', jugador: A })).toContain('Te quedan 3')
    expect(motivo(e, { tipo: 'atacar', jugador: A, desde: 'rd_congo', hacia: 'nigeria', modo: 'asalto' })).toBe('Primero ubicá tus refuerzos.')
    const r = correr(e, { tipo: 'ubicar', jugador: A, territorio: 'rd_congo', cantidad: 3 }, { tipo: 'terminar_refuerzos', jugador: A })
    expect(r.e.fase).toBe('ataque')
    expect(motivo(r.e, { tipo: 'deshacer', jugador: A })).toContain('nada para deshacer')
    expect(motivo(r.e, { tipo: 'ubicar', jugador: A, territorio: 'rd_congo', cantidad: 1 })).toContain('fase de ataque')
  })
  it('el canje suma tropas, sube para todos y manda las cartas al descarte', () => {
    const trio = porSimbolo('faro', 3)
    const e = darCartas(escena({ rd_congo: [A, 1] }), A, ...trio)
    e.fase = 'refuerzos'
    const r = correr(e, { tipo: 'canjear', jugador: A, cartas: trio.map((c) => c.id) })
    expect(r.e.jugadores[A]).toMatchObject({ porUbicar: CONFIG.canje.iguales, mano: [] })
    expect(r.e.canjes).toBe(1)
    expect(r.e.descarte).toEqual(trio)
    expect(motivo(e, { tipo: 'canjear', jugador: A, cartas: [trio[0]!.id, trio[1]!.id] })).toContain('3 símbolos')
    expect(motivo(e, { tipo: 'canjear', jugador: A, cartas: [trio[0]!.id, trio[1]!.id, 999] })).toContain('3 símbolos')
    expect(motivo(e, { tipo: 'canjear', jugador: A, cartas: undefined as unknown as number[] })).toContain('Elegí 3')
  })
})

describe('ataque', () => {
  const base = () => escena({ rd_congo: [A, 5], nigeria: [B, 2], argentina: [B, 3], argelia: [B, 1], brasil: [A, 3] })
  const atacar = (desde: string, hacia: string, extra: Partial<Extract<Accion, { tipo: 'atacar' }>> = {}): Accion =>
    ({ tipo: 'atacar', jugador: A, desde, hacia, modo: 'asalto', ...extra })

  it('explica por qué no se puede', () => {
    const e = base()
    expect(motivo(e, atacar('nigeria', 'rd_congo'))).toBe('Nigeria no es tuyo.')
    expect(motivo(e, atacar('rd_congo', 'argelia'))).toBe('Argelia no limita con RD del Congo.')
    expect(motivo(e, atacar('rd_congo', 'nada'))).toBe('Ese territorio no existe.')
    e.territorios.argentina!.dueno = A
    expect(motivo(e, atacar('brasil', 'argentina'))).toBe('Argentina ya es tuyo.')
    e.territorios.rd_congo!.tropas = 1
    expect(motivo(e, atacar('rd_congo', 'nigeria'))).toContain('una sola tropa')
    e.territorios.rd_congo!.tropas = 4
    expect(motivo(e, { ...atacar('rd_congo', 'nigeria'), jugador: B })).toBe('Es el turno de Agus.')
    expect(motivo(e, { ...atacar('rd_congo', 'nigeria'), jugador: 7 })).toBe('Ese jugador no existe.')
    expect(motivo(e, atacar('rd_congo', 'nigeria', { modo: 'x' as 'asalto' }))).toContain('asalto o a fondo')
    expect(motivo(e, atacar('rd_congo', 'nigeria', { modo: 'a_fondo', hastaQuedar: 4 }))).toContain('entre 1 y 3')
    expect(motivo(e, { tipo: 'bailar', jugador: A } as unknown as Accion)).toContain('No entiendo')
  })
  it('las rutas están abiertas con cualquier terreno', () => {
    const e = base()
    for (const t of TERRENOS) { e.terreno = t; expect(motivo(e, atacar('brasil', 'nigeria')), t).toBeNull() }
  })
  it('el combate dice qué pesó del terreno, y no lo dice si no cambió nada', () => {
    const tiro = (terreno: Terreno, tropas: number, desde: string, hacia: string) => {
      const e = escena({ [desde]: [A, tropas], [hacia]: [B, 3] })
      e.terreno = terreno
      return de(correr(e, atacar(desde, hacia)).ev, 'dados_tirados')[0]!
    }
    const mar = tiro('mar_bravo', 6, 'brasil', 'nigeria')
    expect(mar.dadosAtaque).toHaveLength(2)
    expect(mar).toMatchObject({ freno: 'mar_bravo', nieve: false })
    // Con 3 tropas ya tiraba 2 dados.
    expect(tiro('mar_bravo', 3, 'brasil', 'nigeria').freno).toBeNull()
    expect(tiro('nieve', 6, 'estados_unidos', 'canada')).toMatchObject({ nieve: true, freno: null })
    expect(tiro('barro', 6, 'brasil', 'argentina').dadosAtaque).toHaveLength(2)
    expect(tiro('barro', 6, 'brasil', 'nigeria').dadosAtaque).toHaveLength(3)
  })
  it('un asalto tira los dados correctos y descuenta las bajas que informa', () => {
    const { e, ev } = correr(base(), atacar('rd_congo', 'nigeria'))
    const [d] = de(ev, 'dados_tirados')
    expect(d!.dadosAtaque).toHaveLength(3)
    expect(d!.dadosDefensa).toHaveLength(2)
    expect(d!.bajasAtaque + d!.bajasDefensa).toBe(2)
    expect(tropasTotales(base()) - tropasTotales(e)).toBe(2)
    expect(e.resumen.disputas.nigeria).toBe(1)
  })
  it('no toca el estado anterior', () => {
    const e = base(), copia = structuredClone(e)
    correr(e, atacar('rd_congo', 'nigeria', { modo: 'a_fondo' }))
    expect(e).toEqual(copia)
  })
  it('a fondo frena donde se le pide', () => {
    const e = escena({ rd_congo: [A, 9], nigeria: [B, 30] })
    const r = correr(e, atacar('rd_congo', 'nigeria', { modo: 'a_fondo', hastaQuedar: 5 }))
    expect(r.e.territorios.rd_congo!.tropas).toBeLessThanOrEqual(5)
    expect(r.e.territorios.rd_congo!.tropas).toBeGreaterThanOrEqual(4)
    const asaltos = de(r.ev, 'dados_tirados')
    expect(asaltos.map((x) => x.asalto)).toEqual(asaltos.map((_, i) => i + 1))
    expect(r.e.resumen.jugadores[A]!.peorCombate?.territorio ?? 'nigeria').toBe('nigeria')
  })
  it('al conquistar se eligen las tropas que entran y puede ir el comandante', () => {
    const e = conComandante(escena({ rd_congo: [A, 9], nigeria: [B, 1], argelia: [B, 5] }), A, 'rd_congo')
    const r = conSuerte(e, atacar('rd_congo', 'nigeria', { modo: 'a_fondo', usarComandante: true }), (x) => x.e.territorios.nigeria!.dueno === A)
    expect(r.e.turno.pendiente).toMatchObject({ tipo: 'ocupar', maximo: r.e.territorios.rd_congo!.tropas })
    expect(motivo(r.e, { tipo: 'terminar_ataque', jugador: A })).toContain('cuántas tropas entran en Nigeria')
    expect(motivo(r.e, { tipo: 'ocupar', jugador: A, tropas: 99, comandante: false })).toContain('entre 1 y')
    const n = r.e.territorios.rd_congo!.tropas
    const f = correr(r.e, { tipo: 'ocupar', jugador: A, tropas: n, comandante: true }).e
    expect(f.territorios.rd_congo!.tropas).toBe(1)
    expect(f.territorios.nigeria!.tropas).toBe(n)
    expect(f.jugadores[A]!.comandante.territorio).toBe('nigeria')
    expect(tropasTotales(f)).toBe(tropasTotales(r.e))
    expect(motivo(f, { tipo: 'ocupar', jugador: A, tropas: 1, comandante: false })).toContain('recién conquistado')
    expect(motivo(f, { tipo: 'relanzar', jugador: A, usar: true })).toContain('volver a tirar')
  })
  it('si solo puede pasar una tropa, no pregunta nada', () => {
    const r = conSuerte(escena({ rd_congo: [A, 2], nigeria: [B, 1], argelia: [B, 1] }), atacar('rd_congo', 'nigeria'), (x) => x.e.territorios.nigeria!.dueno === A)
    expect(r.e.turno.pendiente).toBeNull()
    expect(r.e.territorios).toMatchObject({ rd_congo: { tropas: 1 }, nigeria: { tropas: 1 } })
  })
  it('avisa cuando se completa una región', () => {
    const puesta = Object.fromEntries(region('oceania').territorios.map((t) => [t, [A, 5] as [number, number]]))
    const r = conSuerte(escena({ ...puesta, indonesia: [B, 1], rd_congo: [B, 1] }), atacar('papua', 'indonesia', { modo: 'a_fondo' }), (x) => x.e.territorios.indonesia!.dueno === A)
    expect(de(r.ev, 'region_completada')).toEqual([{ tipo: 'region_completada', jugador: A, region: 'oceania' }])
  })
})

describe('comandante', () => {
  const e = conComandante(escena({ rd_congo: [A, 6], nigeria: [B, 6] }), A, 'rd_congo')
  const asalto: Accion = { tipo: 'atacar', jugador: A, desde: 'rd_congo', hacia: 'nigeria', modo: 'asalto' }
  it('ofrece volver a tirar el dado más bajo después de ver los dados', () => {
    const r = correr(e, asalto)
    const p = r.e.turno.pendiente
    if (p?.tipo !== 'relanzar') throw new Error('debía ofrecer el relance')
    expect(tropasTotales(r.e)).toBe(tropasTotales(e))
    expect(motivo(r.e, asalto)).toContain('comandante')
    const si = correr(r.e, { tipo: 'relanzar', jugador: A, usar: true })
    const [d] = de(si.ev, 'dados_tirados')
    expect(d!.relanzado).toBe(true)
    expect(d!.dadosDefensa).toEqual(p.dadosDefensa)
    for (const x of p.dadosAtaque.slice(0, 2)) expect(d!.dadosAtaque).toContain(x)
    // Una vez por turno: el asalto siguiente se resuelve directo.
    expect(correr(si.e, asalto).e.turno.pendiente).toBeNull()
    const no = correr(r.e, { tipo: 'relanzar', jugador: A, usar: false })
    expect(de(no.ev, 'dados_tirados')[0]!.dadosAtaque).toEqual(p.dadosAtaque)
    expect(correr(no.e, asalto).e.turno.pendiente?.tipo).toBe('relanzar')
  })
  it('a fondo gasta un solo relance', () => {
    for (let azar = 1; azar < 60; azar++) {
      const { ev } = correr({ ...e, azar }, { ...asalto, modo: 'a_fondo', usarComandante: true })
      expect(de(ev, 'dados_tirados').filter((x) => x.relanzado).length).toBeLessThanOrEqual(1)
    }
  })
  it('defendiendo suma solo en el primer asalto', () => {
    const d = conComandante(escena({ rd_congo: [A, 12], nigeria: [B, 9] }), B, 'nigeria')
    const { ev } = correr(d, { ...asalto, modo: 'a_fondo' })
    expect(de(ev, 'dados_tirados').map((x) => x.comandanteDefiende)).toEqual(de(ev, 'dados_tirados').map((_, i) => i === 0))
  })
  it('si cae su territorio vuelve en el segundo turno siguiente, y ahí se lo puede reubicar', () => {
    let s = conComandante(escena({ rd_congo: [A, 9], nigeria: [B, 1], argelia: [B, 4], india: [B, 1] }), B, 'nigeria')
    const r = conSuerte(s, { ...asalto, modo: 'a_fondo' }, (x) => x.e.territorios.nigeria!.dueno === A)
    expect(de(r.ev, 'comandante_cae')).toEqual([{ tipo: 'comandante_cae', jugador: B, territorio: 'nigeria', por: A }])
    s = correr(r.e, { tipo: 'ocupar', jugador: A, tropas: 1, comandante: false }).e
    const pasar = (x: Estado): Estado => {
      const j = jugadorActivo(x)
      if (x.fase === 'refuerzos') x = correr(x, { tipo: 'ubicar', jugador: j, territorio: territoriosDe(x, j)[0]!, cantidad: x.jugadores[j]!.porUbicar }, { tipo: 'terminar_refuerzos', jugador: j }).e
      return pasarTurno(x)
    }
    s = pasar(s) // primer turno de B: sigue sin comandante
    expect(s.jugadores[B]!.comandante.territorio).toBeNull()
    s = pasar(pasar(s)) // segundo turno de B: vuelve
    expect(jugadorActivo(s)).toBe(B)
    expect(s.jugadores[B]!.comandante).toMatchObject({ reubicable: true })
    expect(s.territorios[s.jugadores[B]!.comandante.territorio!]!.dueno).toBe(B)
    s = correr(s, { tipo: 'ubicar_comandante', jugador: B, territorio: 'india' }).e
    expect(s.jugadores[B]!.comandante.territorio).toBe('india')
    const j = s.jugadores[B]!
    s = correr(s, { tipo: 'ubicar', jugador: B, territorio: 'india', cantidad: j.porUbicar }, { tipo: 'terminar_refuerzos', jugador: B }).e
    expect(s.jugadores[B]!.comandante.reubicable).toBe(false)
  })
  it('fuera de esos momentos no se mueve solo', () => {
    const x = structuredClone(e)
    x.fase = 'refuerzos'
    expect(motivo(x, { tipo: 'ubicar_comandante', jugador: A, territorio: 'rd_congo' })).toContain('junto con sus tropas')
  })
})

describe('reagrupar', () => {
  const base = () => {
    const e = conComandante(escena({ rd_congo: [A, 5], egipto: [A, 1], argelia: [A, 1], espana: [A, 1], india: [A, 3], nigeria: [B, 2] }), A, 'rd_congo')
    e.fase = 'reagrupar'
    return e
  }
  const ir = (desde: string, hacia: string, tropas = 2, comandante = false): Accion => ({ tipo: 'reagrupar', jugador: A, desde, hacia, tropas, comandante })
  it('camina por una cadena propia, también por mar', () => {
    const e = base()
    expect(motivo(e, ir('rd_congo', 'espana'))).toBeNull()
    expect(motivo(e, ir('rd_congo', 'india'))).toContain('No hay un camino tuyo')
    expect(motivo(e, ir('rd_congo', 'argelia'))).toBeNull()
  })
  it('se hace una vez, lleva al comandante y se puede deshacer', () => {
    const r = correr(base(), ir('rd_congo', 'argelia', 4, true))
    expect(r.e.territorios).toMatchObject({ rd_congo: { tropas: 1 }, argelia: { tropas: 5 } })
    expect(r.e.jugadores[A]!.comandante.territorio).toBe('argelia')
    expect(motivo(r.e, ir('argelia', 'rd_congo'))).toBe('Ya reagrupaste este turno.')
    const v = correr(r.e, { tipo: 'deshacer', jugador: A }).e
    expect(v.territorios).toEqual(base().territorios)
    expect(v.jugadores[A]!.comandante.territorio).toBe('rd_congo')
    expect(motivo(v, ir('rd_congo', 'argelia'))).toBeNull()
  })
  it('explica por qué no', () => {
    const e = base()
    expect(motivo(e, ir('rd_congo', 'argelia', 5))).toContain('entre 1 y 4')
    expect(motivo(e, ir('rd_congo', 'rd_congo'))).toContain('distintos')
    expect(motivo(e, ir('nigeria', 'rd_congo'))).toContain('no es tuyo')
    expect(motivo(e, ir('rd_congo', 'nigeria'))).toContain('no es tuyo')
    expect(motivo(e, ir('argelia', 'rd_congo', 1))).toContain('una sola tropa')
    expect(motivo(e, ir('rd_congo', 'nada'))).toContain('no existe')
    expect(motivo(e, { tipo: 'terminar_ataque', jugador: A })).toContain('reagrupar')
    e.fase = 'ataque'
    expect(motivo(e, ir('rd_congo', 'argelia'))).toContain('Primero terminá')
    e.fase = 'refuerzos'
    expect(motivo(e, ir('rd_congo', 'argelia'))).toContain('Todavía no')
  })
})

describe('tácticas', () => {
  const base = () => escena({ rd_congo: [A, 5], argelia: [A, 4], nigeria: [B, 4], india: [B, 5] }, 3)
  const jugar = (carta: number, extra = {}): Accion => ({ tipo: 'jugar_tactica', jugador: A, carta, ...extra })
  const con = (t: Parameters<typeof cartaDe>[0]) => { const c = cartaDe(t); return { c, e: darCartas(base(), A, c) } }
  const pasarTurno = (e: Estado): Estado => correr(e, { tipo: 'terminar_turno', jugador: jugadorActivo(e) }).e

  it('es una por turno y la carta va al descarte', () => {
    const e = darCartas(base(), A, cartaDe('leva'), cartaDe('leva', 1))
    const r = correr(e, jugar(cartaDe('leva').id, { territorio: 'rd_congo' }))
    expect(r.e.territorios.rd_congo!.tropas).toBe(5 + CONFIG.tropasLeva)
    expect(r.e.descarte).toHaveLength(1)
    expect(motivo(r.e, jugar(cartaDe('leva', 1).id, { territorio: 'rd_congo' }))).toContain('Ya jugaste')
    expect(motivo(e, jugar(999))).toBe('No tenés esa carta.')
    expect(motivo(e, jugar(cartaDe('leva').id, { territorio: 'nigeria' }))).toContain('territorio tuyo')
    expect(motivo(e, jugar(cartaDe('leva').id))).toContain('territorio tuyo')
  })
  it('Niebla y Muralla duran hasta el próximo turno propio', () => {
    for (const t of ['niebla', 'muralla'] as const) {
      const { c, e } = con(t)
      let x = correr(e, jugar(c.id, { territorio: 'rd_congo' })).e
      expect(x.territorios.rd_congo![t]).toBe(true)
      x = pasarTurno(x)
      expect(x.territorios.rd_congo![t]).toBe(true)
      const ataque: Accion = { tipo: 'atacar', jugador: B, desde: 'nigeria', hacia: 'rd_congo', modo: 'asalto' }
      const enAtaque = { ...x, fase: 'ataque' as const }
      if (t === 'niebla') expect(motivo(enAtaque, ataque)).toContain('niebla')
      else expect(de(correr(enAtaque, ataque).ev, 'dados_tirados')[0]!.dadosDefensa).toHaveLength(3)
      x.puesto = 2
      x.jugadores[2]!.vivo = true
      x.fase = 'ataque'
      expect(pasarTurno(x).territorios.rd_congo![t]).toBe(false)
    }
  })
  it('Paso secreto ignora Mar bravo, solo este turno, y no se puede gastar sin él', () => {
    const { c, e } = con('paso_secreto')
    for (const t of TERRENOS) { e.terreno = t; expect(motivo(e, jugar(c.id)) === null, t).toBe(t === 'mar_bravo') }
    e.terreno = 'mar_bravo'
    e.territorios.argelia = { ...e.territorios.argelia!, dueno: A, tropas: 6 }
    const ataque: Accion = { tipo: 'atacar', jugador: A, desde: 'argelia', hacia: 'espana', modo: 'asalto' }
    expect(de(correr(e, ataque).ev, 'dados_tirados')[0]!.dadosAtaque).toHaveLength(2)
    const x = correr(e, jugar(c.id)).e
    expect(de(correr(x, ataque).ev, 'dados_tirados')[0]).toMatchObject({ freno: null })
    expect(de(correr(x, ataque).ev, 'dados_tirados')[0]!.dadosAtaque).toHaveLength(3)
    expect(pasarTurno(x).turno.pasoSecreto).toBe(false)
  })
  it('Doble marcha da un reagrupamiento más', () => {
    const { c, e } = con('doble_marcha')
    expect(correr(e, jugar(c.id)).e.turno.reagrupesRestantes).toBe(2)
  })
  it('Sabotaje saca hasta 2, deja 1 y pide que sea vecino', () => {
    const { c, e } = con('sabotaje')
    expect(correr(e, jugar(c.id, { territorio: 'nigeria' })).e.territorios.nigeria!.tropas).toBe(2)
    expect(motivo(e, jugar(c.id, { territorio: 'india' }))).toContain('no limita')
    expect(motivo(e, jugar(c.id, { territorio: 'rd_congo' }))).toContain('a vos')
    expect(motivo(e, jugar(c.id))).toContain('Elegí')
    e.territorios.nigeria!.tropas = 2
    expect(correr(e, jugar(c.id, { territorio: 'nigeria' })).e.territorios.nigeria!.tropas).toBe(1)
    e.territorios.nigeria!.tropas = 1
    expect(motivo(e, jugar(c.id, { territorio: 'nigeria' }))).toContain('nada que sabotear')
  })
  it('Espía muestra la mano de un rival vivo', () => {
    const { c, e } = con('espia')
    darCartas(e, B, cartaDe('leva', 2))
    const r = correr(e, jugar(c.id, { rival: B }))
    expect(r.e.turno.espia).toEqual({ rival: B, mano: [cartaDe('leva', 2)] })
    expect(motivo(e, jugar(c.id, { rival: A }))).toContain('qué rival')
    expect(motivo(e, jugar(c.id))).toContain('qué rival')
  })
  it('Moral alta vale para un solo combate', () => {
    const { c, e } = con('moral_alta')
    e.territorios.rd_congo!.tropas = 30
    e.territorios.nigeria!.tropas = 30
    const contra = (hacia: string): Accion => ({ tipo: 'atacar', jugador: A, desde: 'rd_congo', hacia, modo: 'asalto' })
    let r = correr(e, jugar(c.id), contra('nigeria'), contra('nigeria'))
    expect(de(r.ev, 'dados_tirados').map((x) => x.moralAlta)).toEqual([true, true])
    r = correr(r.e, contra('egipto'))
    expect(de(r.ev, 'dados_tirados')[0]!.moralAlta).toBe(false)
    expect(r.e.turno.moralAlta).toBe('no')
    // Jugada en medio de un combate, vale para lo que queda de ese combate.
    const x = correr(e, contra('nigeria'), jugar(c.id), contra('nigeria'), contra('nigeria'))
    expect(de(x.ev, 'dados_tirados').map((y) => y.moralAlta)).toEqual([false, true, true])
  })
})

describe('modo tranquilo', () => {
  const tranquilo = { terreno: false, tacticas: false, comandante: false }
  it('es el modo por defecto', () => {
    const { estado, eventos } = crearPartida({ semilla: 3, jugadores: CASAS.slice(0, 2).map((casa) => ({ nombre: casa, casa, control: 'humano' })) })
    expect(estado.opciones).toEqual({ repartoAlAzar: false, defensaFerrea: false, partidaCorta: false, tiempo: 150, ...tranquilo, terreno: true, obras: true, equipos: false, pactos: true })
    expect(eventos.map((x) => x.tipo)).toEqual(['partida_iniciada', 'terreno_cambio'])
  })
  it('sin terreno, siempre está despejado', () => {
    const e = escena({ rd_congo: [A, 1], nigeria: [B, 1] }, 2, tranquilo)
    e.puesto = 1
    const r = correr(e, { tipo: 'terminar_turno', jugador: B })
    expect(r.e).toMatchObject({ ronda: 2, terreno: 'despejado', pronostico: 'despejado' })
    expect(de(r.ev, 'terreno_cambio')).toEqual([])
  })
  it('sin comandante, nadie lo tiene ni vuelve', () => {
    const e = nueva(3, 8, tranquilo)
    expect(e.jugadores.every((j) => j.comandante.territorio === null && !j.comandante.reubicable)).toBe(true)
    const x = escena({ rd_congo: [A, 1], nigeria: [B, 1] }, 2, tranquilo)
    for (const j of x.jugadores) j.comandante.vuelveEn = 0
    expect(de(correr(x, { tipo: 'terminar_turno', jugador: A }).ev, 'comandante_ubicado')).toEqual([])
  })
  it('sin tácticas, las cartas solo se canjean', () => {
    const e = darCartas(escena({ rd_congo: [A, 5] }, 2, tranquilo), A, cartaDe('leva'))
    expect(motivo(e, { tipo: 'jugar_tactica', jugador: A, carta: cartaDe('leva').id, territorio: 'rd_congo' })).toContain('solo para canjearlas')
  })
})

describe('cartas de países', () => {
  const con = (pais: string, fase: Estado['fase'] = 'refuerzos') => { const e = darCartas(escena({ brasil: [A, 2], nigeria: [B, 2] }), A, cartaDePais(pais)); e.fase = fase; return e }
  const bono = (pais: string): Accion => ({ tipo: 'usar_bono', jugador: A, carta: cartaDePais(pais).id })
  it('dan 3 tropas en un país propio, una sola vez, y la carta sigue en la mano', () => {
    const r = correr(con('brasil'), bono('brasil'))
    expect(r.e.territorios.brasil!.tropas).toBe(2 + CONFIG.bonoPais)
    expect(r.e.jugadores[A]!.mano).toEqual([{ ...cartaDePais('brasil'), usada: true }])
    expect(de(r.ev, 'bono_pais_usado')).toEqual([{ tipo: 'bono_pais_usado', jugador: A, carta: { ...cartaDePais('brasil'), usada: true }, territorio: 'brasil', tropas: 3 }])
    expect(motivo(r.e, bono('brasil'))).toContain('ya te dio sus tropas')
  })
  it('no sirven en un país ajeno, sin la carta ni atacando', () => {
    expect(motivo(con('nigeria'), bono('nigeria'))).toBe('Nigeria no es tuyo.')
    expect(motivo(con('brasil'), bono('chile'))).toBe('No tenés esa carta.')
    for (const fase of ['ataque', 'reagrupar'] as const) expect(motivo(con('brasil', fase), bono('brasil'))).toContain('al levantar la carta o en tus refuerzos')
  })
  it('al levantar se puede usar esa, y no las que ya estaban', () => {
    const e = con('brasil', 'ataque')
    Object.assign(e.territorios.chile!, { dueno: A })
    e.turno.conquistas = 1
    e.mazo.push(...e.mazo.splice(e.mazo.findIndex((c) => c.pais === 'chile'), 1))
    const r = correr(e, { tipo: 'terminar_turno', jugador: A }, { tipo: 'levantar_carta', jugador: A }).e
    expect(motivo(r, bono('brasil'))).toContain('la carta que levantaste')
    expect(correr(r, bono('chile')).e.territorios.chile!.tropas).toBe(1 + CONFIG.bonoPais)
  })
  it('usada también se canjea, y al volver al mazo pierde la marca', () => {
    const [a, b, c] = porSimbolo('faro', 3)
    const e = darCartas(escena({ [a!.pais]: [A, 1], nigeria: [B, 1] }), A, a!, b!, c!)
    e.fase = 'refuerzos'
    const r = correr(e, { tipo: 'usar_bono', jugador: A, carta: a!.id }, { tipo: 'canjear', jugador: A, cartas: [a!.id, b!.id, c!.id] })
    expect(r.e.descarte).toEqual([a, b, c])
    expect(de(r.ev, 'canje_realizado')[0]!.cartas[0]!.usada).toBe(true)
  })
  it('con 5, el canje es obligatorio antes de cualquier otra cosa', () => {
    const e = darCartas(escena({ rd_congo: [A, 2], nigeria: [B, 1] }), A, ...crearMazo().slice(0, 5))
    e.fase = 'refuerzos'
    e.jugadores[A]!.porUbicar = 3
    const poner: Accion = { tipo: 'ubicar', jugador: A, territorio: 'rd_congo', cantidad: 3 }
    expect(motivo(e, poner)).toBe('Tenés 5 cartas: primero canjeá tres.')
    expect(motivo(e, { tipo: 'terminar_refuerzos', jugador: A })).toContain('primero canjeá')
    expect(motivo(e, { tipo: 'jugar_tactica', jugador: A, carta: 0, territorio: 'rd_congo' })).toContain('primero canjeá')
    const r = correr(e, { tipo: 'canjear', jugador: A, cartas: [0, 1, 2] }).e
    expect(motivo(r, poner)).toBeNull()
  })
  it('no se canjea después de pasar al ataque', () => {
    const e = darCartas(escena({ rd_congo: [A, 2], nigeria: [B, 1] }), A, ...porSimbolo('ancla', 3))
    expect(motivo(e, { tipo: 'canjear', jugador: A, cartas: porSimbolo('ancla', 3).map((c) => c.id) })).toContain('antes de atacar')
  })
})

describe('cierre de turno', () => {
  const ganoUno = () => { const e = escena({ rd_congo: [A, 5], nigeria: [B, 2] }); e.turno.conquistas = 1; return e }
  const fin: Accion = { tipo: 'terminar_turno', jugador: A }
  it('solo se levanta carta si hubo conquista', () => {
    const r = correr(ganoUno(), fin)
    expect(r.e.fase).toBe('carta')
    expect(motivo(r.e, fin)).toBe('Primero levantá tu carta.')
    const l = correr(r.e, { tipo: 'levantar_carta', jugador: A })
    expect(l.e.jugadores[A]!.mano).toHaveLength(1)
    expect(l.ev).toEqual([{ tipo: 'carta_levantada', jugador: A, carta: l.e.jugadores[A]!.mano[0] }])
    expect(motivo(l.e, { tipo: 'levantar_carta', jugador: A })).toBe('Ya levantaste tu carta.')
    expect(jugadorActivo(correr(l.e, fin).e)).toBe(B)
    const nada = correr({ ...ganoUno(), turno: { ...ganoUno().turno, conquistas: 0 } }, fin).e
    expect(nada.jugadores[A]!.mano).toHaveLength(0)
    expect(jugadorActivo(nada)).toBe(B)
    expect(motivo(ganoUno(), { tipo: 'levantar_carta', jugador: A })).toContain('al terminar un turno')
  })
  it('conquistar varios países da una sola carta', () => {
    const e = ganoUno()
    e.turno.conquistas = 6
    expect(pasarTurno(e).jugadores[A]!.mano).toHaveLength(CONFIG.cartasPorTurno)
  })
  it('sin mazo, se mezclan las devueltas; sin nada, no se levanta', () => {
    const e = ganoUno()
    e.descarte = e.mazo
    e.mazo = []
    const x = pasarTurno(e)
    expect(x.mazo).toHaveLength(IDS.length - 1)
    expect(x.descarte).toHaveLength(0)
    e.descarte = []
    expect(jugadorActivo(correr(e, fin).e)).toBe(B)
  })
  it('con 5 en la mano no se levanta', () => {
    const e = darCartas(ganoUno(), A, ...crearMazo().slice(0, 5))
    const x = correr(e, fin).e
    expect(x.jugadores[A]!.mano).toHaveLength(5)
    expect(jugadorActivo(x)).toBe(B)
  })
  it('al dar la vuelta llega el terreno que estaba pronosticado', () => {
    const e = escena({ rd_congo: [A, 1], nigeria: [B, 1] })
    e.pronostico = 'cosecha'
    e.puesto = 1
    const r = correr(e, { tipo: 'terminar_turno', jugador: B })
    expect(r.e).toMatchObject({ ronda: 2, terreno: 'cosecha' })
    expect(r.e.pronostico).not.toBe('cosecha')
    // Un país propio da el mínimo de 3; la cosecha suma 2.
    expect(de(r.ev, 'turno_iniciado')[0]).toMatchObject({ base: 3, cosecha: 2 })
    expect(r.e.jugadores[A]!.porUbicar).toBe(5)
    expect(de(r.ev, 'terreno_cambio')).toHaveLength(1)
    expect(r.e.resumen.dominio.at(-1)).toEqual([1, 1])
  })
})

describe('victoria', () => {
  const fin: Accion = { tipo: 'terminar_turno', jugador: A }
  const conN = (n: number, tropas = 1, jugadores = 2): Estado => {
    const ids = [...MAPA.regiones].sort((a, b) => a.territorios.length - b.territorios.length).flatMap((r) => r.territorios)
    return escena({ ...Object.fromEntries(ids.slice(0, n).map((t) => [t, [A, tropas] as [number, number]])), [ids.at(-1)!]: [B, 1] }, jugadores)
  }
  it.each([2, 3, 4, 5, 6])('por dominio, al final del turno (%i jugadores)', (n) => {
    const meta = CONFIG.dominio[n]!
    const casi = conN(meta - 1, 1, n), justo = conN(meta, 1, n)
    for (const e of [casi, justo]) e.jugadores[A]!.objetivo = 'pocos_pero_firmes'
    expect(correr(casi, fin).e.resultado).toBeNull()
    const r = correr(justo, fin)
    expect(r.e.resultado).toEqual({ ganador: A, motivo: 'dominio' })
    expect(motivo(r.e, fin)).toBe('La partida ya terminó.')
  })
  it('por objetivo secreto', () => {
    const e = conN(CONFIG.objetivos.pocos_pero_firmes[0]!, 4)
    e.jugadores[A]!.objetivo = 'pocos_pero_firmes'
    const r = correr(e, fin)
    expect(r.e.resultado).toEqual({ ganador: A, motivo: 'objetivo' })
    expect(de(r.ev, 'partida_terminada')[0]!.objetivo).toBe('pocos_pero_firmes')
  })
  const ataque: Accion = { tipo: 'atacar', jugador: A, desde: 'rd_congo', hacia: 'nigeria', modo: 'a_fondo' }
  it('eliminar al último rival termina la partida en el acto', () => {
    const r = conSuerte(escena({ rd_congo: [A, 9], nigeria: [B, 1] }), ataque, (x) => x.e.territorios.nigeria!.dueno === A)
    expect(r.e).toMatchObject({ fase: 'fin', resultado: { ganador: A, motivo: 'ultimo_en_pie' } })
  })
  it('con más jugadores, quien elimina se queda con cartas hasta el máximo y se saltea al eliminado', () => {
    const e = escena({ rd_congo: [A, 9], nigeria: [B, 1], india: [2, 3] }, 3)
    darCartas(e, A, ...[0, 1, 2].map((i) => cartaDe('leva', i)))
    darCartas(e, B, ...[0, 1, 2].map((i) => cartaDe('niebla', i)))
    const r = conSuerte(e, ataque, (x) => x.e.territorios.nigeria!.dueno === A)
    expect(r.e.jugadores[A]!.mano).toHaveLength(5)
    expect(r.e.descarte).toHaveLength(1)
    expect(r.e.jugadores[B]).toMatchObject({ vivo: false, mano: [] })
    expect(de(r.ev, 'jugador_eliminado')).toEqual([{ tipo: 'jugador_eliminado', jugador: B, por: A, cartas: 2 }])
    r.e.jugadores[A]!.mano = []
    const f = correr(r.e, { tipo: 'ocupar', jugador: A, tropas: 1, comandante: false }).e
    expect(jugadorActivo(pasarTurno(f))).toBe(2)
  })
  describe('partida corta', () => {
    const ultima = (puesta: Parameters<typeof escena>[0]) => {
      const e = escena(puesta, 2, { partidaCorta: true })
      e.ronda = CONFIG.rondasPartidaCorta
      e.puesto = 1
      return correr(e, { tipo: 'terminar_turno', jugador: B }).e
    }
    it('gana quien tiene más puntos', () => {
      expect(ultima({ rd_congo: [A, 1], nigeria: [A, 1], india: [B, 9] }).resultado).toEqual({ ganador: A, motivo: 'puntos' })
    })
    it('desempatan las tropas y después el orden', () => {
      expect(ultima({ rd_congo: [A, 5], india: [B, 2] }).resultado!.ganador).toBe(A)
      expect(ultima({ rd_congo: [A, 2], india: [B, 2] }).resultado!.ganador).toBe(B)
    })
  })
})

it('un error inesperado no se disfraza de jugada inválida', () => {
  const roto = { ...nueva(), jugadores: null } as unknown as Estado
  expect(() => motivo(roto, { tipo: 'deshacer', jugador: 0 })).toThrow(TypeError)
  expect(() => aplicar(nueva(2, 1), { tipo: 'deshacer', jugador: 0 })).toThrow(AccionInvalida)
  expect(CASAS).toHaveLength(6)
})
