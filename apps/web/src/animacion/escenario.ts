/**
 * El director: recibe los eventos del motor y los pone en escena. Nunca decide nada; solo muestra lo que ya pasó.
 * Todo lo que se mueve son elementos sueltos sobre el mapa, animados con transform y opacity.
 */
import { INFO_OBRA, INFO_TACTICA, INFO_TERRENO, MAPA, nombre, region, ruta as rutaDe, territorio, type Carta, type Casa, type Evento, type Terreno } from '@vendaval/engine'
import { CASAS, PAPEL, TINTA } from '../casas.tsx'
import type { Camara } from '../mapa/camara.ts'
import { almena, bandera, barril, bote, caraDado, castillo, catapulta, piedraArdiente, galones, ojo, polvo, sol, soldado, type Pose } from './figuras.ts'
import { climaDeTirada, resumenTirada } from '../relato.ts'
import { DADOS } from './ritmo.ts'
import { sonar, vibrar } from './sonido.ts'

export type Velocidad = 'normal' | 'rapida' | 'instantanea'
type P = readonly [number, number]
export type Tirada = Extract<Evento, { tipo: 'dados_tirados' }>
type Conquista = Extract<Evento, { tipo: 'territorio_conquistado' }>

/** Duraciones en milisegundos a velocidad normal. */
export const TIEMPOS = {
  marcha: 500, mar: 700, borde: 550, par: 350, defensa: 600, conquista: 900, continente: 1200, refuerzo: 420, reagrupar: 700, eliminado: 1100, terreno: 1500, tactica: 1000, pacto: 1050, obra: 1000, disparo: 1100, comandante: 1200, victoria: 3000,
}

export interface Mesa {
  camara: Camara
  capa: HTMLElement
  casaDe: (jugador: number) => Casa | null
  nombreDe: (jugador: number) => string
  /** Los dados ya frenaron: desde acá el resultado queda en el panel. */
  mostrarTirada: (t: Tirada) => void
  /** Si la carta que levanta ese jugador se puede mostrar de frente. */
  seVeLaCarta: (jugador: number) => boolean
  /** Con quién gana: en equipos, los dos. */
  equipoDe: (jugador: number) => number[]
  /** Pasa a la pantalla lo que contó el evento. */
  aplicar: (ev: Evento) => void
  /** Baja de a una mientras los soldados caen; el evento entero ya no se aplica. */
  baja: (territorio: string) => void
  /** Países de un jugador, según lo que se está mostrando. */
  deJugador: (jugador: number) => string[]
}

const SUENA: Record<Terreno, 'rafaga' | 'ola' | 'campo'> = { despejado: 'campo', nieve: 'rafaga', barro: 'rafaga', arena: 'rafaga', mar_bravo: 'ola', cosecha: 'campo' }

const SALE = 'cubic-bezier(0.16, 1, 0.3, 1)', PAREJO = 'cubic-bezier(0.45, 0.05, 0.55, 0.95)'

export class Escenario {
  private readonly m: Mesa
  private factor = 1
  private saltado = false
  private peleando = false
  /** Corta la pausa de los dados. null si no hay ninguna. */
  private seguir: (() => void) | null = null
  private vivas = new Set<Animation>()
  private esperas = new Set<() => void>()
  private sueltos = new Set<Element>()
  constructor(m: Mesa) { this.m = m }

  /** Muestra los eventos en orden. Termina siempre con la mesa al día, aunque se saltee. */
  async reproducir(eventos: readonly Evento[], velocidad: Velocidad): Promise<void> {
    this.saltado = velocidad === 'instantanea'
    this.factor = velocidad === 'rapida' ? 0.5 : 1
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
    try {
      for (let i = 0; i < eventos.length; i++) {
        const ev = eventos[i]!
        if (this.saltado) { this.pasar(ev); continue }
        if (ev.tipo === 'dados_tirados') {
          const tiradas = [ev]
          for (let n = eventos[i + 1]; n?.tipo === 'dados_tirados' && n.desde === ev.desde && n.hacia === ev.hacia; n = eventos[i + 1]) { tiradas.push(n); i++ }
          const sig = eventos[i + 1]
          const gano = sig?.tipo === 'territorio_conquistado' ? sig : null
          if (gano) i++
          this.peleando = true
          if (quieto) await this.combateQuieto(tiradas, gano)
          else await this.combate(tiradas, gano)
          this.peleando = false
        } else if (quieto) await this.quieto(ev)
        else if (ev.tipo === 'tropas_ubicadas' && eventos[i + 1]?.tipo === 'tropas_ubicadas') {
          // Un reparto entero cae como una lluvia corta, sin mover la cámara.
          const lluvia = [ev]
          for (let n = eventos[i + 1]; n?.tipo === 'tropas_ubicadas'; n = eventos[i + 1]) { lluvia.push(n); i++ }
          await Promise.all(lluvia.map((x, k) => this.espera(k * 65).then(() => (this.saltado ? this.m.aplicar(x) : this.uno(x, false)))))
        }
        else await this.uno(ev)
      }
    } finally {
      this.peleando = false
      this.limpiar()
    }
  }
  private pasar(ev: Evento): void {
    if (ev.tipo === 'dados_tirados') this.m.mostrarTirada(ev)
    this.m.aplicar(ev)
  }
  /** Un toque en el mapa: en un combate pasa de los dados al choque; en lo demás, salta al final. */
  apurar(): void {
    if (this.peleando) this.seguir?.()
    else this.saltear()
  }
  /** Todo salta al final. */
  saltear(): void {
    this.saltado = true
    for (const a of this.vivas) a.finish()
    for (const f of this.esperas) f()
  }

  // ---------- Herramientas ----------

  private limpiar(): void {
    for (const e of this.sueltos) e.remove()
    this.sueltos.clear()
  }
  private espera(ms: number): Promise<void> {
    if (this.saltado || ms <= 0) return Promise.resolve()
    return new Promise((ok) => {
      const fin = (): void => { clearTimeout(t); this.esperas.delete(fin); ok() }
      const t = setTimeout(fin, ms * this.factor)
      this.esperas.add(fin)
    })
  }
  /** Los dados van arriba de la pelea, o abajo si no hay lugar. Nunca salen de lo que dejan libre los controles. */
  private ubicarDados(el: HTMLElement, x: number, techo: number, piso: number): void {
    const cam = this.m.camara, z = cam.zona(), { x: cx, y: cy, k } = cam.encuadre
    const alto = cam.alto <= 520 ? 124 : 166
    const entre = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))
    const [px, py] = cam.enPantalla([x, techo]), abajo = cam.enPantalla([x, piso])[1]
    const y = py - alto - 12 > z.y ? py - alto / 2 : abajo + alto / 2
    el.style.transform = `translate(${(entre(px, z.x + 130, z.x + z.w - 130) - cx) / k}px, ${(entre(y, z.y + alto / 2 + 6, z.y + z.h - alto / 2 - 6) - cy) / k}px) scale(${1 / k})`
  }
  /** Los dados quietos, con el resultado a la vista. Un toque la corta. */
  private async leerDados(el: HTMLElement, t: Tirada, ms: number): Promise<void> {
    this.m.mostrarTirada(t)
    if (this.saltado) return
    this.marcar(el, t)
    el.querySelector('.resumen')!.textContent = resumenTirada(t, this.m.nombreDe)
    el.dataset.quieto = ''
    await new Promise<void>((ok) => {
      const fin = (): void => { clearTimeout(reloj); this.esperas.delete(fin); this.seguir = null; ok() }
      const reloj = setTimeout(fin, ms * this.factor)
      this.esperas.add(fin)
      this.seguir = fin
    })
    delete el.dataset.quieto
  }
  private async animar(el: Element | null, cuadros: Keyframe[], ms: number, mas: KeyframeAnimationOptions = {}): Promise<void> {
    if (!el || this.saltado) return
    const a = el.animate(cuadros, { fill: 'forwards', easing: SALE, ...mas, duration: ms * this.factor, delay: Number(mas.delay ?? 0) * this.factor })
    this.vivas.add(a)
    // Se resuelve igual si el elemento desaparece en el medio.
    await a.finished.catch(() => undefined)
    this.vivas.delete(a)
  }
  private crear(clase: string, html: string, casa: Casa | null = null): HTMLElement {
    const el = document.createElement('div')
    el.className = `actor ${clase}`
    el.innerHTML = html
    const c = casa ? CASAS[casa] : { color: PAPEL, sobre: TINTA }
    el.style.setProperty('--casa', c.color)
    el.style.setProperty('--sobre', c.sobre)
    this.m.capa.append(el)
    this.sueltos.add(el)
    return el
  }
  private quitar(el: Element): void { el.remove(); this.sueltos.delete(el) }
  private ficha(id: string): HTMLElement | null { return document.getElementById(`ficha-${id}`) }

  // ---------- Combate ----------

  private async combate(tiradas: Tirada[], gano: Conquista | null): Promise<void> {
    const { desde, hacia, atacante, defensor, modo } = tiradas[0]!
    const A = territorio(desde).ficha, B = territorio(hacia).ficha
    const r = tiradas[0]!.ruta ? rutaDe(tiradas[0]!.ruta)! : null
    const viaje = r ? puntosDeRuta(r.path, r.entre[0] !== desde) : null
    // Se pelea en la frontera, o en la costa a la que se llega.
    const M: P = viaje ? viaje.at(-1)!.at(-1)! : puntoDeFrontera(desde, hacia, A, B)
    const vuelta = r?.borde !== undefined && viaje ? viaje : null
    const dir = vuelta && r ? (desde === r.entre[0] ? -1 : 1) : (viaje ? Math.sign(M[0] - viaje[0]![0]![0]) : Math.sign(B[0] - A[0])) || 1

    const primera = tiradas[0]!, ultima = tiradas.at(-1)!, medio = tiradas.slice(0, -1)
    const pares = Math.min(ultima.dadosAtaque.length, ultima.dadosDefensa.length)
    const plan = { llegada: viaje ? TIEMPOS.mar : TIEMPOS.marcha, par: TIEMPOS.par, cierre: gano ? TIEMPOS.conquista : TIEMPOS.defensa }

    const casaA = this.m.casaDe(atacante), casaD = this.m.casaDe(defensor)
    sonar('paso')
    // Si la ruta da la vuelta al mapa, primero se ve salir al bote por un borde y después entrar por el otro.
    if (vuelta) {
      const k = this.m.camara.acercar([A, ...vuelta[0]!], 200 * this.factor)
      await this.navegar([vuelta[0]!], primera.dadosAtaque.length, casaA, TIEMPOS.borde, 1 / k, dir)
    }
    const k = vuelta ? this.m.camara.acercar([vuelta[1]![0]!, M, B], 0) : this.m.camara.acercar([A, M, B], plan.llegada * 0.9 * this.factor)
    const e = 1 / k
    const en = (p: P, extra = ''): string => `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) scale(${e.toFixed(4)}) ${extra}`
    const puesto = (lado: 1 | -1, i: number): P => [M[0] + lado * dir * (32 + (i % 2) * 11) * e, M[1] + (i * 31 - 8) * e]

    const tropa = (n: number, defiende: boolean): HTMLElement[] => Array.from({ length: n }, (_, i) => {
      const s = this.crear('soldado', soldado(defiende), defiende ? casaD : casaA)
      s.style.zIndex = String(10 + i)
      this.mirar(s, defiende ? -dir : dir)
      return s
    })
    const caminar = async (s: HTMLElement, a: P, b: P, ms: number, delay = 0, pose: Pose = 'marcha', luego: Pose = 'quieto'): Promise<void> => {
      this.pose(s, pose)
      s.style.transform = en(b)
      await this.animar(s, [{ transform: en(a) }, { transform: en(b) }], ms, { easing: PAREJO, delay, fill: 'both' })
      this.pose(s, luego)
    }

    // Marcha
    const atacan = tropa(primera.dadosAtaque.length, false), defienden = tropa(Math.min(3, primera.dadosDefensa.length), true)
    const seplantan = defienden.map((s, i) => caminar(s, B, puesto(1, i), plan.llegada * 0.6, i * 30))
    if (viaje) {
      for (const s of atacan) s.style.opacity = '0'
      await Promise.all([this.navegar(vuelta ? [vuelta[1]!] : viaje, atacan.length, casaA, plan.llegada, e, dir), ...seplantan])
      for (const s of atacan) s.style.opacity = ''
      await Promise.all(atacan.map((s, i) => caminar(s, M, puesto(-1, i), 90)))
    } else await Promise.all([...atacan.map((s, i) => caminar(s, A, puesto(-1, i), plan.llegada - i * 40, i * 40)), ...seplantan])

    // Los dados van arriba de todo lo que pelea, fichas incluidas; abajo si no hay lugar.
    const cerca = [A, M, B].filter((p) => Math.abs(p[0] - M[0]) * k < 130 && Math.abs(p[1] - M[1]) * k < 170)
    const techo = Math.min(M[1] - 76 * e, ...cerca.map((p) => p[1] - 22 * e)), piso = Math.max(...cerca.map((p) => p[1]))
    const dados = this.crear('dados', '')
    this.ubicarDados(dados, M[0], techo, piso + 36 * e)

    const achicar = (t: Tirada): void => { for (const s of [...atacan.splice(t.dadosAtaque.length), ...defienden.splice(Math.min(3, t.dadosDefensa.length))]) this.quitar(s) }
    for (const t of medio) {
      if (this.saltado) { this.pasar(t); continue }
      achicar(t)
      for (const s of [...atacan, ...defienden]) this.pose(s, 'quieto')
      await this.rodar(dados, t, casaA, casaD, dir, DADOS.ruedanMedio)
      await this.leerDados(dados, t, DADOS.quietosMedio)
      this.m.aplicar(t)
      if (this.saltado) continue
      sonar('choque')
      if (t.bajasAtaque) this.menos(M, -dir, t.bajasAtaque, e, 420)
      if (t.bajasDefensa) this.menos(M, dir, t.bajasDefensa, e, 420)
      for (const s of [...atacan, ...defienden]) this.pose(s, 'ataque')
      await this.espera(DADOS.choqueMedio)
    }
    achicar(ultima)
    for (const s of [...atacan, ...defienden]) this.pose(s, 'quieto')

    // El último asalto se ve entero.
    await this.rodar(dados, ultima, casaA, casaD, dir, DADOS.ruedan)
    await this.leerDados(dados, ultima, DADOS.quietos)
    let quedanBajas = ultima.bajasDefensa
    let restaA = ultima.bajasAtaque, restaD = ultima.bajasDefensa
    for (let i = 0; i < pares; i++) {
      const ganaAtaque = ultima.dadosAtaque[i]! > ultima.dadosDefensa[i]! || (ultima.moralAlta && ultima.dadosAtaque[i] === ultima.dadosDefensa[i])
      const [gana, pierde] = ganaAtaque ? [atacan[i], defienden[i]] : [defienden[i], atacan[i]]
      if (ganaAtaque && quedanBajas-- <= 0) continue
      if (!this.saltado && gana && pierde) await this.choque(dados, i, gana, pierde, M, ganaAtaque ? dir : -dir, puesto(ganaAtaque ? 1 : -1, i), e, plan.par)
      this.m.baja(ganaAtaque ? hacia : desde)
      if (ganaAtaque) restaD--
      else restaA--
    }
    for (; restaA > 0; restaA--) this.m.baja(desde)
    for (; restaD > 0; restaD--) this.m.baja(hacia)

    void this.animar(dados, [{ opacity: 1 }, { opacity: 0 }], 200)
    const vivos = (xs: HTMLElement[]): HTMLElement[] => xs.filter((s) => s.dataset.pose !== 'caida')
    if (gano) {
      await this.entrar(vivos(atacan), gano, B, e, en, plan.cierre, casaA)
      this.m.camara.volver(700, 450)
      return
    }
    // Aguantó la defensa, empataron, o el ataque sacó ventaja y vuelve a tomar aire.
    const firme = ultima.bajasAtaque > ultima.bajasDefensa || modo === 'a_fondo'
    if (firme) {
      sonar('defensa')
      void this.pulso(hacia)
    }
    for (const s of vivos(defienden)) this.pose(s, firme ? 'festejo' : 'quieto')
    await Promise.all(vivos(atacan).map((s, i) => {
      this.mirar(s, -dir)
      return caminar(s, puesto(-1, i), viaje ? [M[0] - dir * 60 * e, M[1]] : A, plan.cierre, 0, 'retirada', 'retirada')
        .then(() => { s.style.opacity = '0' })
    }).concat(vivos(atacan).map((s) => this.animar(s, [{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], plan.cierre)), this.espera(plan.cierre)))
    this.m.camara.volver(700, 450)
  }

  /** Sin movimiento: lo que no se nota en las fichas se avisa con un cartel fijo. */
  private async quieto(ev: Evento): Promise<void> {
    this.m.aplicar(ev)
    const texto = ev.tipo === 'tactica_jugada' ? INFO_TACTICA[ev.tactica].nombre : ev.tipo === 'terreno_cambio' ? INFO_TERRENO[ev.terreno].nombre : ev.tipo === 'comandante_cae' ? 'Cayó el comandante' : ev.tipo === 'obra_construida' ? `${INFO_OBRA[ev.obra].nombre} en ${nombre(ev.territorio)}` : ev.tipo === 'catapulta_disparada' ? (ev.blanco === 'castillo' ? `Cayó el castillo de ${nombre(ev.hacia)}` : `Catapulta: −${ev.tropas} en ${nombre(ev.hacia)}`) : ev.tipo === 'pacto_firmado' ? `Pacto entre ${this.m.nombreDe(ev.jugador)} y ${this.m.nombreDe(ev.rival)}` : ev.tipo === 'pacto_roto' ? `${this.m.nombreDe(ev.jugador)} rompió el pacto con ${this.m.nombreDe(ev.rival)}` : ev.tipo === 'carta_dada' ? `Carta para ${this.m.nombreDe(ev.para)}` : ev.tipo === 'tropas_movidas' && ev.para !== undefined ? `+${ev.tropas} para ${this.m.nombreDe(ev.para)} en ${nombre(ev.hacia)}` : null
    if (!texto) return
    const el = this.crear('leyenda', `<span>${texto}</span>`), [x, y] = this.enZona(0.5, 0.4)
    el.style.transform = `translate(${x}px, ${y}px) scale(${1.4 / this.m.camara.encuadre.k})`
    sonar(ev.tipo === 'terreno_cambio' ? SUENA[ev.terreno] : ev.tipo === 'comandante_cae' ? 'caida' : ev.tipo === 'obra_construida' ? 'obra' : ev.tipo === 'catapulta_disparada' ? (ev.blanco === 'castillo' ? 'derrumbe' : 'impacto') : ev.tipo === 'pacto_firmado' ? 'pacto' : ev.tipo === 'pacto_roto' ? 'corte' : ev.tipo === 'carta_dada' ? 'carta' : ev.tipo === 'tropas_movidas' ? 'paso' : 'tactica')
    await this.espera(800)
    this.quitar(el)
  }
  /** Sin movimiento: los dados y el resultado, a la vista el tiempo justo para leerlos. */
  private async combateQuieto(tiradas: Tirada[], gano: Conquista | null): Promise<void> {
    const t = tiradas.at(-1)!, A = territorio(t.desde).ficha, B = territorio(t.hacia).ficha
    const dados = this.crear('dados', ''), dir = Math.sign(B[0] - A[0]) || 1
    this.m.camara.asomar([A, B], 0)
    const e = 1 / this.m.camara.encuadre.k
    this.ubicarDados(dados, (A[0] + B[0]) / 2, Math.min(A[1], B[1]) - 24 * e, Math.max(A[1], B[1]) + 44 * e)
    for (const x of tiradas) {
      if (this.saltado) { this.pasar(x); continue }
      this.ponerDados(dados, x, this.m.casaDe(x.atacante), this.m.casaDe(x.defensor), dir)
      sonar('dado')
      await this.leerDados(dados, x, x === t ? DADOS.quietos : DADOS.quietosMedio)
      this.m.aplicar(x)
    }
    if (gano) this.m.aplicar(gano)
    sonar(gano ? 'conquista' : t.bajasAtaque > t.bajasDefensa ? 'defensa' : 'choque')
    this.quitar(dados)
    this.m.camara.volver(700, 0)
  }

  private pose(s: HTMLElement, p: Pose): void { if (s.dataset.pose !== 'caida') s.dataset.pose = p }
  private mirar(s: HTMLElement, dir: number): void { s.style.setProperty('--mira', String(dir)) }

  private async navegar(tramos: P[][], n: number, casa: Casa | null, ms: number, e: number, dir: number): Promise<void> {
    const largo = tramos.reduce((s, t) => s + largoDe(t), 0)
    for (const [i, t] of tramos.entries()) {
      const b = this.crear('bote', `<div class="tripulantes">${Array.from({ length: n }, () => soldado(false)).join('')}</div>${bote}`, casa)
      this.mirar(b, dir)
      const cuadros = t.map((p): Keyframe => ({ transform: `translate(${p[0]}px, ${p[1]}px) scale(${e})` }))
      await this.animar(b, cuadros, ms * Math.max(0.3, largoDe(t) / largo), { easing: i ? 'ease-out' : PAREJO })
      this.quitar(b)
    }
  }

  private htmlDados(t: Tirada, casaA: Casa | null, casaD: Casa | null, dir: number, valor: (n: number) => number): string {
    const n = Math.max(t.dadosAtaque.length, t.dadosDefensa.length)
    const cubo = (xs: number[], i: number, casa: Casa | null): string => {
      if (xs[i] === undefined) return '<span class="dado vacio"></span>'
      const c = casa ? CASAS[casa] : { color: PAPEL, sobre: TINTA }
      return `<span class="dado" style="--casa:${c.color};--sobre:${c.sobre}">${caraDado(valor(xs[i]!))}</span>`
    }
    return `<div class="tapete" data-dir="${dir}">${Array.from({ length: n }, (_, i) => `<div class="par">${cubo(t.dadosAtaque, i, casaA)}${cubo(t.dadosDefensa, i, casaD)}</div>`).join('')}</div>${climaDeTirada(t) ? `<p class="por-terreno">${climaDeTirada(t)}</p>` : ''}<p class="resumen"></p>`
  }
  private ponerDados(el: HTMLElement, t: Tirada, casaA: Casa | null, casaD: Casa | null, dir: number): void {
    el.innerHTML = this.htmlDados(t, casaA, casaD, dir, (n) => n)
  }
  private marcar(el: HTMLElement, t: Tirada): void {
    el.querySelectorAll('.par').forEach((p, i) => {
      const a = t.dadosAtaque[i], d = t.dadosDefensa[i]
      const [x, y] = p.children as unknown as [HTMLElement, HTMLElement]
      if (a === undefined || d === undefined) { (a === undefined ? y : x).classList.add('sobra'); return }
      const gana = a > d || (t.moralAlta && a === d)
      ;(gana ? y : x).classList.add('pierde')
      ;(gana ? x : y).classList.add('gana')
      // En un empate defiende mejor el que defiende: se avisa con un escudo.
      if (a === d && !gana && !y.querySelector('.escudito')) y.insertAdjacentHTML('beforeend', ESCUDITO)
    })
  }
  /** Giran con caras al azar, que son solo adorno: al frenar muestran lo que dijo el motor. */
  private async rodar(el: HTMLElement, t: Tirada, casaA: Casa | null, casaD: Casa | null, dir: number, ms: number): Promise<void> {
    if (this.saltado) return
    sonar('dado')
    el.innerHTML = this.htmlDados(t, casaA, casaD, dir, () => 1 + Math.floor(Math.random() * 6))
    const cubos = [...el.querySelectorAll<HTMLElement>('.dado:not(.vacio)')]
    const giro = cubos.map((c, i) => this.animar(c, [
      { transform: `translate(${(i % 2 ? 1 : -1) * 46}px, -34px) rotate(${i % 2 ? 400 : -400}deg) scale(0.7)`, opacity: 0 },
      { transform: 'translate(0, 3px) rotate(0deg) scale(1.06)', opacity: 1, offset: 0.72 }, { transform: 'none', opacity: 1 },
    ], ms * 0.74, { delay: i * 14, easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)', fill: 'both' }))
    const paso = Math.max(45, ms * 0.12)
    for (let x = 0; x < 4 && !this.saltado; x++) {
      await this.espera(paso)
      cubos.forEach((c) => { c.innerHTML = caraDado(1 + Math.floor(Math.random() * 6)) })
    }
    const caras = [...el.querySelectorAll('.par')].flatMap((p, i) => [[p.children[0]!, t.dadosAtaque[i]] as const, [p.children[1]!, t.dadosDefensa[i]] as const])
    for (const [c, n] of caras) if (n !== undefined) c.innerHTML = caraDado(n)
    await Promise.all(giro)
    await this.espera(ms * 0.22)
  }

  private async choque(dados: HTMLElement, i: number, gana: HTMLElement, pierde: HTMLElement, M: P, dir: number, donde: P, e: number, ms: number): Promise<void> {
    const par = dados.querySelectorAll<HTMLElement>('.par')[i]
    const [x, y] = (par?.children ?? []) as unknown as [HTMLElement, HTMLElement]
    const ganaPrimero = gana.querySelector('.asta') !== null
    ;(ganaPrimero ? x : y)?.classList.add('gana')
    ;(ganaPrimero ? y : x)?.classList.add('pierde')
    this.pose(gana, 'ataque')
    await this.espera(ms * 0.28)
    sonar('choque')
    const nube = this.crear('polvo', polvo)
    void this.animar(nube, [
      { transform: `translate(${donde[0]}px, ${donde[1] - 14 * e}px) scale(${0.4 * e})`, opacity: 0.95 },
      { transform: `translate(${donde[0] + dir * 6 * e}px, ${donde[1] - 24 * e}px) scale(${1.25 * e})`, opacity: 0 },
    ], ms * 1.3).then(() => this.quitar(nube))
    this.menos(M, dir, 1, e, 620, donde)
    this.pose(pierde, 'caida')
    void this.animar(pierde, [{ opacity: 1 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }], ms * 1.4)
    await this.espera(ms * 0.72)
    this.pose(gana, 'quieto')
  }
  private menos(M: P, dir: number, n: number, e: number, ms: number, donde?: P, easing = SALE): void {
    const el = this.crear('menos', `−${n}`)
    const p = donde ?? [M[0] + dir * 34 * e, M[1] - 10 * e]
    void this.animar(el, [
      { transform: `translate(${p[0]}px, ${p[1] - 62 * e}px) scale(${0.7 * e})`, opacity: 0 },
      { transform: `translate(${p[0]}px, ${p[1] - 80 * e}px) scale(${1.1 * e})`, opacity: 1, offset: 0.25 },
      { transform: `translate(${p[0]}px, ${p[1] - 104 * e}px) scale(${e})`, opacity: 0 },
    ], Math.max(260, ms), { easing }).then(() => this.quitar(el))
  }
  private pulso(id: string): Promise<void> {
    return this.animar(this.ficha(id), [
      { transform: 'scale(1)' }, { transform: 'scale(1.28)', offset: 0.28 }, { transform: 'scale(1)', offset: 0.55 }, { transform: 'scale(1.1)', offset: 0.72 }, { transform: 'scale(1)' },
    ], TIEMPOS.defensa, { fill: 'none' })
  }

  private async entrar(
    vivos: HTMLElement[], gano: Conquista, B: P, e: number, en: (p: P) => string, ms: number, casa: Casa | null,
  ): Promise<void> {
    sonar('conquista')
    vibrar(18)
    const lugar = (i: number): P => [B[0] + (i - (vivos.length - 1) / 2) * 38 * e, B[1] + 88 * e]
    for (const [i, s] of vivos.entries()) {
      this.pose(s, 'marcha')
      const desde = getComputedStyle(s).transform
      s.style.transform = en(lugar(i))
      void this.animar(s, [{ transform: desde }, { transform: en(lugar(i)) }], ms * 0.36, { easing: PAREJO }).then(() => this.pose(s, 'festejo'))
    }
    await this.espera(ms * 0.32)
    const palo = this.crear('estandarte-nuevo', bandera(casa), casa)
    const base: P = [B[0] + 22 * e, B[1] - 14 * e]
    palo.style.transform = en(base)
    void this.animar(palo, [
      { transform: en([base[0], base[1] - 46 * e]), opacity: 0 }, { transform: en([base[0], base[1] + 3 * e]), opacity: 1, offset: 0.6 }, { transform: en(base), opacity: 1 },
    ], ms * 0.3)
    void this.filo(gano.hacia, casa, ms * 0.6)
    const f = this.ficha(gano.hacia)
    await this.animar(f, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(90deg)' }], ms * 0.16, { easing: 'ease-in' })
    this.m.aplicar(gano)
    if (gano.castillo) void this.derrumbar(B, e, this.m.casaDe(gano.anterior), 430)
    await this.animar(f, [{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0deg)' }], ms * 0.2, { easing: 'ease-out' })
    f?.getAnimations().forEach((a) => a.cancel())
    await this.espera(ms * 0.32)
    for (const s of [...vivos, palo]) void this.animar(s, [{ opacity: 1 }, { opacity: 0 }], 160)
  }
  /** El color nuevo recorre la frontera. */
  private async filo(id: string, casa: Casa | null, ms: number): Promise<void> {
    if (this.saltado) return
    const el = this.crear('trazo', `<svg viewBox="0 0 ${MAPA.ancho} ${MAPA.alto}" width="${MAPA.ancho}" height="${MAPA.alto}"><path d="${territorio(id).path}" pathLength="1"/></svg>`, casa)
    await this.animar(el.querySelector('path'), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], ms, { easing: 'ease-in-out' })
    await this.animar(el, [{ opacity: 1 }, { opacity: 0 }], 220)
    this.quitar(el)
  }

  // ---------- Los demás momentos ----------

  private async uno(ev: Evento, seguir = true): Promise<void> {
    const cam = this.m.camara
    const donde = ev.tipo === 'tropas_ubicadas' || ev.tipo === 'pais_elegido' ? [territorio(ev.territorio).ficha] : ev.tipo === 'tropas_movidas' ? [salidaHacia(ev.desde, ev.hacia), territorio(ev.hacia).ficha] : []
    if (donde.length && seguir) { cam.asomar(donde, 220 * this.factor); cam.volver(1400, 450) }
    const e = 1 / Math.max(0.42, cam.encuadre.k)
    switch (ev.tipo) {
      case 'neutrales_ubicados': {
        this.m.aplicar(ev)
        // La mesa se dibuja en el cuadro siguiente; recién ahí están las fichas nuevas.
        await new Promise((ok) => requestAnimationFrame(ok))
        sonar('refuerzo')
        await Promise.all(ev.territorios.map((id) => this.animar(this.ficha(id), [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], 480, { fill: 'none' })))
        return
      }
      case 'pais_elegido':
      case 'tropas_ubicadas': {
        const [x, y] = territorio(ev.territorio).ficha
        const s = this.crear('soldado', soldado(false), this.m.casaDe(ev.jugador))
        this.mirar(s, 1)
        const a = (dy: number, sx = 1, sy = 1): string => `translate(${x}px, ${y + dy * e}px) scale(${sx * e}, ${sy * e})`
        await this.animar(s, [
          { transform: a(-110), opacity: 0, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }, { transform: a(-6, 1.14, 0.84), opacity: 1, offset: 0.5 },
          { transform: a(-22, 0.96, 1.05), opacity: 1, offset: 0.72 }, { transform: a(-6), opacity: 1 },
        ], TIEMPOS.refuerzo * 0.72)
        sonar('refuerzo')
        this.m.aplicar(ev)
        if (ev.tipo === 'pais_elegido') void this.filo(ev.territorio, this.m.casaDe(ev.jugador), 260)
        await this.animar(s, [{ opacity: 1 }, { opacity: 0 }], TIEMPOS.refuerzo * 0.28)
        this.quitar(s)
        return
      }
      case 'tropas_movidas': {
        const A = salidaHacia(ev.desde, ev.hacia), B = territorio(ev.hacia).ficha
        // Al ocupar ya están ahí: alcanza con una marcha corta.
        const ms = ev.motivo === 'ocupar' ? 420 : TIEMPOS.reagrupar
        sonar('paso')
        const n = Math.min(5, ev.tropas)
        await Promise.all(Array.from({ length: n }, async (_, i) => {
          const s = this.crear('soldado', soldado(false), this.m.casaDe(ev.jugador))
          this.mirar(s, Math.sign(B[0] - A[0]) || 1)
          this.pose(s, 'marcha')
          const en = (p: P): string => `translate(${p[0]}px, ${p[1]}px) scale(${e})`
          await this.animar(s, [{ transform: en(A), opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.88 }, { transform: en(B), opacity: 0 }], ms * 0.72, { delay: (i * ms * 0.28) / n, easing: PAREJO, fill: 'both' })
          this.quitar(s)
        }))
        this.m.aplicar(ev)
        return
      }
      case 'region_completada': {
        const r = region(ev.region), casa = this.m.casaDe(ev.jugador)
        sonar('continente')
        vibrar(16, 50, 26)
        const luz = this.crear('costa-viva', `<svg viewBox="0 0 ${MAPA.ancho} ${MAPA.alto}" width="${MAPA.ancho}" height="${MAPA.alto}"><path d="${r.contorno}"/></svg>`, casa)
        const cartel = this.crear('bono', `<strong>+${r.bono}</strong><span>${r.nombre}</span>`, casa)
        const fichas = r.territorios.map((t) => territorio(t).ficha)
        const c: P = [fichas.reduce((s, p) => s + p[0], 0) / fichas.length, fichas.reduce((s, p) => s + p[1], 0) / fichas.length]
        const en = (dy: number, k: number): string => `translate(${c[0]}px, ${c[1] + dy * e}px) scale(${k * e})`
        await Promise.all([
          this.animar(luz, [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0.45, offset: 0.5 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], TIEMPOS.continente, { easing: 'ease-in-out' }),
          this.animar(cartel, [{ transform: en(24, 0.6), opacity: 0 }, { transform: en(0, 1), opacity: 1, offset: 0.25 }, { transform: en(-4, 1), opacity: 1, offset: 0.8 }, { transform: en(-30, 1), opacity: 0 }], TIEMPOS.continente),
        ])
        this.quitar(luz)
        this.quitar(cartel)
        return
      }
      case 'jugador_eliminado': {
        const casa = this.m.casaDe(ev.jugador), c = this.m.camara, z = c.zona(), { x, y, k } = c.encuadre
        const p: P = [(z.x + z.w / 2 - x) / k, (z.y + z.h / 2 - y) / k]
        const palo = this.crear('estandarte-nuevo gigante', bandera(casa), casa)
        sonar('caida')
        vibrar(45)
        const en = (dy: number, g: number): string => `translate(${p[0]}px, ${p[1] + dy / k}px) scale(${2.4 / k}) rotate(${g}deg)`
        await this.animar(palo, [
          { transform: en(-20, 0), opacity: 0, easing: 'ease-out' }, { transform: en(0, 0), opacity: 1, offset: 0.22 }, { transform: en(0, -7), opacity: 1, offset: 0.4, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
          { transform: en(0, 86), opacity: 1, offset: 0.78 }, { transform: en(6, 82), opacity: 1, offset: 0.86 }, { transform: en(6, 84), opacity: 0 },
        ], TIEMPOS.eliminado)
        this.quitar(palo)
        return
      }
      case 'carta_levantada': {
        // Sale del mazo boca abajo y va a la mano; el frente lo ve solo quien corresponde.
        const de = this.enZona(0.5, 0.92), a = this.enZona(0.5, 0.46), mano = this.enZona(0.08, 1.05), k = 1 / cam.encuadre.k
        const q = this.crear('naipe-suelto', DORSO)
        const en = (p: P, s: number, g = 0, sx = 1): string => `translate(${p[0]}px, ${p[1]}px) scale(${s * k * sx}, ${s * k}) rotate(${g}deg)`
        sonar('carta')
        await this.animar(q, [{ transform: en(de, 0.6, -8), opacity: 0 }, { transform: en(a, 1.5, 0), opacity: 1 }], 380)
        if (ev.carta && this.m.seVeLaCarta(ev.jugador) && !this.saltado) {
          await this.animar(q, [{ transform: en(a, 1.5) }, { transform: en(a, 1.5, 0, 0.02) }], 130, { easing: 'ease-in' })
          q.innerHTML = frente(ev.carta)
          await this.animar(q, [{ transform: en(a, 1.5, 0, 0.02) }, { transform: en(a, 1.5) }], 150, { easing: 'ease-out' })
          await this.espera(650)
        } else await this.espera(180)
        await this.animar(q, [{ transform: en(a, 1.5), opacity: 1 }, { transform: en(mano, 0.5, -14), opacity: 0 }], 340, { easing: 'cubic-bezier(0.5, 0, 0.8, 0.4)' })
        this.quitar(q)
        return
      }
      case 'bono_pais_usado': {
        // La carta vuela a su país y caen los soldaditos.
        const p = territorio(ev.territorio).ficha
        cam.asomar([p], 220 * this.factor)
        cam.volver(1500, 450)
        await this.espera(120)
        const k = 1 / cam.encuadre.k, de = this.enZona(0.5, 0.5), z = Math.max(0.42, cam.encuadre.k)
        const q = this.crear('naipe-suelto', frente(ev.carta))
        const en = (o: P, s: number, g = 0): string => `translate(${o[0]}px, ${o[1]}px) scale(${s * k}) rotate(${g}deg)`
        sonar('carta')
        await this.animar(q, [{ transform: en(de, 0.7, -10), opacity: 0 }, { transform: en(de, 1.5), opacity: 1, offset: 0.3 }, { transform: en(de, 1.5), opacity: 1, offset: 0.58 }, { transform: en([p[0], p[1] - 60 / z], 0.45, 8), opacity: 0.9 }], 820, { easing: 'ease-in-out' })
        this.quitar(q)
        await Promise.all([-1, 0, 1].map(async (i) => {
          const s = this.crear('soldado', soldado(false), this.m.casaDe(ev.jugador)), x = p[0] + (i * 36) / z
          const a = (dy: number): string => `translate(${x}px, ${p[1] + dy / z}px) scale(${1 / z})`
          await this.animar(s, [{ transform: a(-100), opacity: 0, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }, { transform: a(30), opacity: 1, offset: 0.55 }, { transform: a(16), opacity: 1, offset: 0.75 }, { transform: a(30), opacity: 1 }], 380, { delay: (i + 1) * 90, fill: 'both' })
          sonar('refuerzo')
          void this.animar(s, [{ opacity: 1 }, { opacity: 0 }], 220, { delay: 120 }).then(() => this.quitar(s))
        }))
        this.m.aplicar(ev)
        await this.pulso(ev.territorio)
        return
      }
      case 'canje_realizado': {
        const c = this.m.camara, p = this.enZona(0.5, 0.5), k = c.encuadre.k, z = c.zona()
        const en = (dx: number, dy: number, g: number, s = 1): string => `translate(${p[0] + dx / k}px, ${p[1] + dy / k}px) scale(${s / k}) rotate(${g}deg)`
        const cartas = ev.cartas.map((q) => this.crear('naipe-suelto', frente(q)))
        sonar('carta')
        // Se muestran, se juntan y giran...
        await Promise.all(cartas.map((q, i) => this.animar(q, [
          { transform: en((i - 1) * 110, 130, (i - 1) * 9), opacity: 0 }, { transform: en((i - 1) * 100, 0, (i - 1) * 7, 1.15), opacity: 1, offset: 0.26 },
          { transform: en((i - 1) * 100, 0, (i - 1) * 7, 1.15), opacity: 1, offset: 0.58 }, { transform: en(0, 0, 200 + i * 30, 0.8), opacity: 1, offset: 0.88 }, { transform: en(0, 0, 360, 0.3), opacity: 0 },
        ], 1100, { easing: 'ease-in-out' })))
        for (const q of cartas) this.quitar(q)
        sonar('refuerzo')
        // ...y salen los soldaditos, que bajan al contador de tropas por ubicar.
        const n = 5, abajo = z.h / 2 + 20
        const cartel = this.crear('bono', `<strong>+${ev.tropas}</strong><span>tropas</span>`, this.m.casaDe(ev.jugador))
        void this.animar(cartel, [{ transform: en(0, -60, 0, 0.6), opacity: 0 }, { transform: en(0, -84, 0), opacity: 1, offset: 0.25 }, { transform: en(0, -88, 0), opacity: 1, offset: 0.75 }, { transform: en(0, -92, 0), opacity: 0 }], 900)
        await Promise.all(Array.from({ length: n }, (_, i) => {
          const s = this.crear('soldado', soldado(false), this.m.casaDe(ev.jugador))
          this.pose(s, 'festejo')
          return this.animar(s, [{ transform: en(0, 0, 0, 0.4), opacity: 0 }, { transform: en((i - 2) * 38, 20, 0), opacity: 1, offset: 0.3 }, { transform: en((i - 2) * 38, 20, 0), opacity: 1, offset: 0.55 }, { transform: en((i - 2) * 14, abajo, 0, 0.6), opacity: 0 }], 900, { easing: 'ease-in-out' })
        }))
        return
      }
      case 'pacto_firmado': case 'pacto_roto': {
        // La soga la dibuja la franja; acá se anuncia.
        const firme = ev.tipo === 'pacto_firmado', [a, b] = [ev.jugador, ev.rival].map(this.m.nombreDe)
        sonar(firme ? 'pacto' : 'corte')
        if (!firme) vibrar(30)
        await this.leyenda(firme ? `Pacto firmado<small>${a} y ${b}</small>` : `Pacto roto<small>${a} lo rompió con ${b}</small>`, this.enZona(0.5, 0.42), 1.5 / cam.encuadre.k, TIEMPOS.pacto)
        return
      }
      case 'carta_dada': {
        // Pasa de una mano a la otra; de frente, solo si la puede ver quien está mirando.
        const k = 1 / cam.encuadre.k, de = this.enZona(0.3, 0.46), a = this.enZona(0.7, 0.46)
        const q = this.crear('naipe-suelto', ev.carta && (this.m.seVeLaCarta(ev.jugador) || this.m.seVeLaCarta(ev.para)) ? frente(ev.carta) : DORSO)
        const en = (p: P, s: number, g: number): string => `translate(${p[0]}px, ${p[1]}px) scale(${s * k}) rotate(${g}deg)`
        sonar('carta')
        void this.leyenda(`Carta para ${this.m.nombreDe(ev.para)}`, this.enZona(0.5, 0.7), 1.2 * k, 850)
        await this.animar(q, [{ transform: en(de, 0.8, -12), opacity: 0 }, { transform: en(de, 1.4, -6), opacity: 1, offset: 0.25 }, { transform: en(a, 1.4, 6), opacity: 1, offset: 0.8 }, { transform: en(a, 0.8, 12), opacity: 0 }], 850, { easing: 'ease-in-out' })
        this.quitar(q)
        return
      }
      case 'terreno_cambio': return this.terreno(ev)
      case 'obra_construida': return this.construir(ev)
      case 'catapulta_disparada': return this.disparo(ev)
      case 'tactica_jugada': return this.tactica(ev, e)
      case 'comandante_cae': {
        const [x, y] = territorio(ev.territorio).ficha, casa = this.m.casaDe(ev.jugador)
        const palo = this.crear('estandarte-nuevo', bandera(casa), casa)
        const en = (dx: number, dy: number, g: number): string => `translate(${x + dx * e}px, ${y + (dy - 14) * e}px) scale(${1.5 * e}) rotate(${g}deg)`
        cam.asomar([[x, y]], 220 * this.factor)
        cam.volver(TIEMPOS.comandante * this.factor + 200, 450)
        void this.leyenda('Cayó el comandante', [x, y - 118 * e], e, TIEMPOS.comandante)
        void this.espera(TIEMPOS.comandante * 0.68).then(() => { if (!this.saltado) { sonar('caida'); vibrar(30); this.nube([x + 40 * e, y], 1.5 * e, 420) } })
        // Se queda un instante dudando y cae despacio: es la única cámara lenta del juego.
        await this.animar(palo, [
          { transform: en(0, -8, 0), opacity: 0 }, { transform: en(0, 0, 0), opacity: 1, offset: 0.14 }, { transform: en(0, 0, -9), opacity: 1, offset: 0.34, easing: 'cubic-bezier(0.7, 0, 0.9, 0.6)' },
          { transform: en(8, 2, 88), opacity: 1, offset: 0.7 }, { transform: en(8, 0, 82), opacity: 1, offset: 0.78 }, { transform: en(8, 2, 88), opacity: 1, offset: 0.86 }, { transform: en(8, 2, 88), opacity: 0 },
        ], TIEMPOS.comandante, { easing: 'ease-in-out' })
        this.quitar(palo)
        return
      }
      case 'partida_terminada': return this.victoria(ev.ganador)
      default: this.m.aplicar(ev)
    }
  }

  /** Un punto de la pantalla, en coordenadas del mapa. */
  private enZona(fx: number, fy: number): P {
    const c = this.m.camara, z = c.zona(), { x, y, k } = c.encuadre
    return [(z.x + z.w * fx - x) / k, (z.y + z.h * fy - y) / k]
  }
  private async leyenda(texto: string, p: P, e: number, ms: number): Promise<void> {
    const el = this.crear('leyenda', `<span>${texto}</span>`)
    const en = (dy: number): string => `translate(${p[0]}px, ${p[1] + dy * e}px) scale(${e})`
    await this.animar(el, [{ transform: en(12), opacity: 0 }, { transform: en(0), opacity: 1, offset: 0.2 }, { transform: en(0), opacity: 1, offset: 0.82 }, { transform: en(-8), opacity: 0 }], ms)
    this.quitar(el)
  }
  private nube(p: P, tam: number, ms: number, easing = SALE): void {
    const n = this.crear('polvo', polvo)
    void this.animar(n, [{ transform: `translate(${p[0]}px, ${p[1]}px) scale(${tam * 0.4})`, opacity: 0.95 }, { transform: `translate(${p[0]}px, ${p[1] - 10 * tam}px) scale(${tam})`, opacity: 0 }], ms, { easing }).then(() => this.quitar(n))
  }
  private dibujo(clase: string, paths: readonly string[], casa: Casa | null = null): HTMLElement {
    return this.crear(clase, `<svg viewBox="0 0 ${MAPA.ancho} ${MAPA.alto}" width="${MAPA.ancho}" height="${MAPA.alto}">${paths.map((d) => `<path d="${d}"/>`).join('')}</svg>`, casa)
  }

  /** Llega el polvo de la obra: el castillo sube torre por torre y la catapulta cae armada en su lugar. */
  private async construir(ev: Extract<Evento, { tipo: 'obra_construida' }>): Promise<void> {
    const ms = TIEMPOS.obra, casa = this.m.casaDe(ev.jugador), cam = this.m.camara, p = territorio(ev.territorio).ficha
    cam.asomar([p], 200 * this.factor)
    cam.volver(ms * this.factor + 500, 450)
    const e = 1 / Math.max(0.42, cam.encuadre.k), en = (dy: number, s = 1): string => `translate(${p[0]}px, ${p[1] + dy * e}px) scale(${s * e})`
    sonar('obra')
    const x = this.crear('obra', ev.obra === 'castillo' ? castillo : catapulta, casa)
    this.mirar(x, 1)
    x.style.transform = en(14)
    if (ev.obra === 'castillo') {
      const partes = [...x.querySelectorAll('.parte')]
      await Promise.all(partes.map((q, i) => {
        void this.espera(ms * 0.13 * i).then(() => { if (!this.saltado) this.nube([p[0] + [0, -34, 34, 0][i]! * e, p[1] + 8 * e], 1.3 * e, 340, PAREJO) })
        return this.animar(q, [{ transform: 'scale(1, 0)' }, { transform: 'scale(1, 1.1)', offset: 0.7 }, { transform: 'scale(1, 1)' }], ms * 0.26, { delay: ms * 0.13 * i, fill: 'both' })
      }))
    } else {
      await this.animar(x, [{ transform: en(-70), opacity: 0, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }, { transform: en(14), opacity: 1, offset: 0.55 }, { transform: en(4), opacity: 1, offset: 0.76 }, { transform: en(14), opacity: 1 }], ms * 0.5)
      if (!this.saltado) this.nube([p[0], p[1] + 10 * e], 1.8 * e, 360, PAREJO)
    }
    await this.espera(ms * 0.12)
    this.m.aplicar(ev)
    await this.animar(x, [{ transform: en(14), opacity: 1 }, { transform: en(0, 0.45), opacity: 0 }], ms * 0.2, { easing: 'ease-in' })
    this.quitar(x)
  }
  /** Se suelta el brazo, la piedra cruza en arco y golpea. Si queda más cerca por el borde del mapa, sale por uno y entra por el otro. */
  private async disparo(ev: Extract<Evento, { tipo: 'catapulta_disparada' }>): Promise<void> {
    const ms = TIEMPOS.disparo, cam = this.m.camara, A = territorio(ev.desde).ficha, B = territorio(ev.hacia).ficha
    const salto = Math.abs(B[0] - A[0]) > MAPA.ancho / 2 ? Math.sign(A[0] - B[0]) * MAPA.ancho : 0
    cam.asomar([A, B], 170 * this.factor)
    cam.volver(ms * this.factor + 500, 450)
    const e = 1 / Math.max(0.42, cam.encuadre.k), dx = B[0] + salto - A[0], dir = Math.sign(dx) || 1
    const m = this.crear('obra', catapulta, this.m.casaDe(ev.jugador))
    this.mirar(m, dir)
    m.style.transform = `translate(${A[0]}px, ${A[1] + 12 * e}px) scale(${e})`
    sonar('catapulta')
    void this.animar(m.querySelector('.palanca'), [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-9deg)', offset: 0.4, easing: 'cubic-bezier(0.5, 0, 1, 0.6)' }, { transform: 'rotate(98deg)', offset: 0.8 }, { transform: 'rotate(88deg)' }], ms * 0.26)
    await this.espera(ms * 0.17)
    const hoja = m.querySelector<SVGElement>('.piedra')
    if (hoja) hoja.style.opacity = '0'
    const x0 = A[0], y0 = A[1] - 62 * e, alto = 46 * e + Math.abs(dx) * 0.2, N = 14
    const punto = (t: number): P => [x0 + dx * t, y0 + (B[1] - y0) * t - 4 * alto * t * (1 - t)]
    const vuelo = (corre: number): Keyframe[] => Array.from({ length: N + 1 }, (_, i) => {
      const [x, y] = punto(i / N), [u, w] = punto(i / N - 0.02), [r, s] = punto(i / N + 0.02)
      return { transform: `translate(${(x + corre).toFixed(1)}px, ${y.toFixed(1)}px) scale(${e.toFixed(4)}) rotate(${((Math.atan2(s - w, r - u) * 180) / Math.PI).toFixed(1)}deg)` }
    })
    const piedras = (salto ? [0, -salto] : [0]).map((corre) => [this.crear('piedra-suelta', piedraArdiente), corre] as const)
    await Promise.all(piedras.map(([q, corre]) => this.animar(q, vuelo(corre), ms * 0.46, { easing: 'linear' })))
    for (const [q] of piedras) this.quitar(q)
    const dueno = this.m.casaDe(ev.defensor)
    this.m.aplicar(ev)
    if (this.saltado) return
    sonar('impacto')
    vibrar(26)
    for (const [x, y] of [[-24, 2], [24, -6], [0, 12]] as const) this.nube([B[0] + x * e, B[1] + y * e], 2.1 * e, ms * 0.36, PAREJO)
    void this.animar(m, [{ opacity: 1 }, { opacity: 0 }], ms * 0.28)
    if (ev.blanco === 'castillo') return this.derrumbar(B, e, dueno, ms * 0.36)
    this.menos(B, 1, ev.tropas, e, ms * 0.36, B, PAREJO)
    await this.espera(ms * 0.36)
  }
  private async derrumbar(p: P, e: number, casa: Casa | null, ms: number): Promise<void> {
    if (this.saltado) return
    sonar('derrumbe')
    const x = this.crear('obra', castillo, casa)
    x.style.transform = `translate(${p[0]}px, ${p[1] + 14 * e}px) scale(${e})`
    this.nube([p[0] - 30 * e, p[1]], 2 * e, ms, PAREJO)
    this.nube([p[0] + 32 * e, p[1] + 6 * e], 2 * e, ms, PAREJO)
    await Promise.all([...x.querySelectorAll('.parte')].map((q, i) => this.animar(q, [
      { transform: 'none', opacity: 1 }, { transform: `translate(${[0, -16, 16, 0][i]}px, 22px) rotate(${[6, -20, 20, -4][i]}deg) scale(1, 0.6)`, opacity: 1, offset: 0.65 }, { transform: `translate(${[0, -26, 26, 0][i]}px, 40px) rotate(${[9, -34, 34, -6][i]}deg) scale(1, 0.2)`, opacity: 0 },
    ], ms * 0.8, { delay: ms * 0.06 * i, easing: 'cubic-bezier(0.5, 0, 0.8, 0.6)', fill: 'both' })))
    this.quitar(x)
  }

  /** Cambia la condición: un cartel con su nombre, y el mapa se cubre mientras se lee. */
  private async terreno(ev: Extract<Evento, { tipo: 'terreno_cambio' }>): Promise<void> {
    const ms = TIEMPOS.terreno, k = this.m.camara.encuadre.k
    sonar(SUENA[ev.terreno])
    void this.leyenda(`${INFO_TERRENO[ev.terreno].nombre}<small>Ronda ${ev.ronda}</small>`, this.enZona(0.5, 0.42), 1.5 / k, ms * 0.96)
    await this.espera(ms * 0.25)
    this.m.aplicar(ev)
    await this.espera(ms * 0.75)
  }

  private async tactica(ev: Extract<Evento, { tipo: 'tactica_jugada' }>, e: number): Promise<void> {
    const ms = TIEMPOS.tactica, casa = this.m.casaDe(ev.jugador), cam = this.m.camara
    if (ev.territorio) { cam.asomar([territorio(ev.territorio).ficha], 180 * this.factor); cam.volver(1300, 450); await this.espera(120) }
    const p: P = ev.territorio ? territorio(ev.territorio).ficha : this.enZona(0.5, 0.5)
    const en = (dx: number, dy: number, s = 1, extra = ''): string => `translate(${p[0] + dx * e}px, ${p[1] + dy * e}px) scale(${s * e}) ${extra}`
    const centro = (dx: number, dy: number, sx = 1, sy = sx): string => `translate(${p[0] + dx / cam.encuadre.k}px, ${p[1] + dy / cam.encuadre.k}px) scale(${sx / cam.encuadre.k}, ${sy / cam.encuadre.k})`
    void this.leyenda(INFO_TACTICA[ev.tactica].nombre, ev.territorio ? [p[0], p[1] - 92 * e] : this.enZona(0.5, 0.26), ev.territorio ? e : 1.2 / cam.encuadre.k, ms * 0.88)
    sonar('tactica')
    const largo = ms * 0.88
    switch (ev.tactica) {
      case 'niebla': {
        const lados = [[-70, -26], [66, -34], [-52, 24], [58, 22], [0, -4]] as const
        void this.espera(largo * 0.5).then(() => this.m.aplicar(ev))
        await Promise.all(lados.map(([x, y], i) => this.animar(this.crear('polvo niebla', polvo), [
          { transform: en(x * 2.4, y, 1.4), opacity: 0 }, { transform: en(x * 0.5, y * 0.6, 2.1), opacity: 0.95, offset: 0.45 }, { transform: en(x * 0.3, y * 0.6, 2.1), opacity: 0.95, offset: 0.72 }, { transform: en(x * 0.1, y * 0.5, 2.3), opacity: 0 },
        ], largo * 0.92, { delay: i * largo * 0.02 })))
        return
      }
      case 'muralla': {
        const m = this.crear('almena', almena)
        void this.espera(largo * 0.3).then(() => { if (!this.saltado) { sonar('choque'); this.nube([p[0] - 50 * e, p[1] + 24 * e], 1.3 * e, 380); this.nube([p[0] + 50 * e, p[1] + 24 * e], 1.3 * e, 380) } this.m.aplicar(ev) })
        await this.animar(m, [
          { transform: `${en(0, 32, 1.25)} scale(1, 0)`, opacity: 1 }, { transform: `${en(0, 32, 1.25)} scale(1, 1.12)`, opacity: 1, offset: 0.3 }, { transform: `${en(0, 32, 1.25)} scale(1, 1)`, opacity: 1, offset: 0.42 },
          { transform: `${en(0, 32, 1.25)} scale(1, 1)`, opacity: 1, offset: 0.8 }, { transform: `${en(0, 32, 1.25)} scale(1, 1)`, opacity: 0 },
        ], largo)
        return
      }
      case 'leva': {
        await Promise.all(Array.from({ length: ev.tropas ?? 3 }, async (_, i) => {
          const s = this.crear('soldado', soldado(false), casa), x = (i - 1) * 40
          await this.animar(s, [
            { transform: en(x, -130), opacity: 0, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }, { transform: en(x, 30), opacity: 1, offset: 0.55 }, { transform: en(x, 18), opacity: 1, offset: 0.75 }, { transform: en(x, 30), opacity: 1 },
          ], largo * 0.5, { delay: i * largo * 0.12, fill: 'both' })
          if (!this.saltado) sonar('refuerzo')
          this.pose(s, 'festejo')
        }))
        this.m.aplicar(ev)
        await this.espera(largo * 0.24)
        return
      }
      case 'sabotaje': {
        const b = this.crear('barril', barril)
        await this.animar(b, [
          { transform: en(-90, -60, 1, 'rotate(-200deg)'), opacity: 0 }, { transform: en(0, 6, 1, 'rotate(0deg)'), opacity: 1, offset: 0.6 }, { transform: en(0, 6, 1.12), opacity: 1, offset: 0.82 }, { transform: en(0, 6, 0.94), opacity: 1 },
        ], largo * 0.56, { easing: 'ease-in' })
        this.quitar(b)
        this.m.aplicar(ev)
        if (!this.saltado) {
          sonar('choque')
          vibrar(24)
          for (const [x, y] of [[-26, 0], [24, -8], [0, 16]] as const) this.nube([p[0] + x * e, p[1] + y * e], 2.2 * e, largo * 0.42)
          if (ev.tropas) this.menos(p, 1, ev.tropas, e, largo * 0.42, p)
        }
        await this.espera(largo * 0.44)
        return
      }
      case 'paso_secreto': {
        this.m.aplicar(ev)
        // Un bote cruza tranquilo, de lado a lado.
        await this.navegar([[this.enZona(0.22, 0.62), this.enZona(0.5, 0.54), this.enZona(0.78, 0.6)]], 0, casa, largo, 1.3 / cam.encuadre.k, 1)
        return
      }
      case 'doble_marcha': {
        const c = this.crear('galones', galones, casa)
        await this.animar(c, [{ transform: centro(-260, 0, 1.1), opacity: 0 }, { transform: centro(-14, 0, 1.3), opacity: 1, offset: 0.4 }, { transform: centro(14, 0, 1.3), opacity: 1, offset: 0.62 }, { transform: centro(260, 0, 1.1), opacity: 0 }], largo, { easing: 'linear' })
        return
      }
      case 'moral_alta': {
        const luz = this.crear('sol', sol, casa), palo = this.crear('estandarte-nuevo', bandera(casa), casa)
        void this.animar(luz, [{ transform: `${centro(0, 0, 0.3)} rotate(0deg)`, opacity: 0 }, { transform: `${centro(0, 0, 1.5)} rotate(28deg)`, opacity: 1, offset: 0.4 }, { transform: `${centro(0, 0, 1.6)} rotate(56deg)`, opacity: 0 }], largo)
        await this.animar(palo, [{ transform: centro(0, 110, 1.6), opacity: 0 }, { transform: centro(0, 34, 1.8), opacity: 1, offset: 0.35 }, { transform: centro(0, 44, 1.7), opacity: 1, offset: 0.8 }, { transform: centro(0, 44, 1.7), opacity: 0 }], largo)
        return
      }
      case 'espia': {
        const o = this.crear('ojo', ojo, casa)
        await this.animar(o, [
          { transform: centro(0, 0, 1.5, 0.04), opacity: 0 }, { transform: centro(0, 0, 1.5, 1.5), opacity: 1, offset: 0.26 }, { transform: centro(-10, 0, 1.5, 1.5), opacity: 1, offset: 0.5 },
          { transform: centro(10, 0, 1.5, 1.5), opacity: 1, offset: 0.74 }, { transform: centro(0, 0, 1.5, 0.04), opacity: 1, offset: 0.94 }, { transform: centro(0, 0, 1.5, 0.04), opacity: 0 },
        ], largo, { easing: 'ease-in-out' })
      }
    }
  }

  /** El mapa se tiñe de a tandas desde el centro del dominio, y se planta la bandera. */
  private async victoria(ganador: number): Promise<void> {
    const casa = this.m.casaDe(ganador), ms = TIEMPOS.victoria, ganan = this.m.equipoDe(ganador), ids = ganan.flatMap(this.m.deJugador)
    this.m.camara.todo(420 * this.factor)
    await this.espera(460)
    if (this.saltado) return
    sonar('victoria')
    vibrar(30, 70, 30, 70, 90)
    const f = (id: string): P => territorio(id).ficha
    const c: P = [ids.reduce((s, id) => s + f(id)[0], 0) / ids.length, ids.reduce((s, id) => s + f(id)[1], 0) / ids.length]
    const orden = [...ids].sort((a, b) => Math.hypot(f(a)[0] - c[0], f(a)[1] - c[1]) - Math.hypot(f(b)[0] - c[0], f(b)[1] - c[1]))
    const tandas = 6
    for (let i = 0; i < tandas; i++) {
      for (const g of ganan) {
        const suyos = this.m.deJugador(g), paths = orden.filter((id, n) => suyos.includes(id) && Math.floor((n * tandas) / orden.length) === i).map((id) => territorio(id).path)
        if (paths.length) void this.animar(this.dibujo('tinte', paths, this.m.casaDe(g)), [{ opacity: 0 }, { opacity: 1 }], 420, { delay: i * 150, fill: 'both' })
      }
    }
    const k = this.m.camara.encuadre.k, p = this.enZona(0.5, 0.6), e = Math.min(1, this.m.camara.zona().h / 620) / k
    const palo = this.crear('estandarte-nuevo gigante', bandera(casa), casa)
    const en = (x: number, y: number, s: number): string => `translate(${p[0] + x * e}px, ${p[1] + y * e}px) scale(${s * e})`
    void this.animar(palo, [{ transform: en(0, -260, 3), opacity: 0 }, { transform: en(0, 8, 3), opacity: 1, offset: 0.7 }, { transform: en(0, 0, 3), opacity: 1 }], 620, { delay: 420, fill: 'both', easing: 'cubic-bezier(0.4, 0, 0.7, 1)' })
    for (let i = 0; i < 5; i++) {
      const s = this.crear('soldado gigante', soldado(false), this.m.casaDe(ganan[i % ganan.length]!)), x = (i - 2) * 58 + (i < 2 ? -26 : 34)
      this.pose(s, 'festejo')
      void this.animar(s, [{ transform: en(x, 40, 1), opacity: 0 }, { transform: en(x, 14, 1.3), opacity: 1 }], 320, { delay: 900 + i * 70, fill: 'both' })
    }
    await this.espera(ms - 460)
  }
}

const ESCUDITO = '<svg class="escudito" viewBox="0 0 24 26"><path d="M12 2c4 2.500 7 3 10 3 0 9-3 15-10 19C5 20 2 14 2 5c3 0 6-.5 10-3z"/></svg>'
const DORSO = '<div class="cara dorso"><svg viewBox="0 0 40 56"><use href="#dorso"/></svg></div>'
const frente = (c: Carta): string => `<div class="cara"><svg viewBox="0 0 24 24"><use href="#simbolo-${c.simbolo}"/></svg><b>${nombre(c.pais)}</b></div>`

// ---------- Geometría ----------

const leer = (s: string): P[] => s.split('L').map((q) => q.trim().split(' ').map(Number) as unknown as P)
const largoDe = (t: P[]): number => t.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - t[i]![0], p[1] - t[i]![1]), 0)

/** Los tramos de una ruta en puntos seguidos, en el sentido del viaje. */
export function puntosDeRuta(path: string, alReves: boolean): P[][] {
  const tramos = path.split('M').filter(Boolean).map((s): P[] => {
    const [a, c, b] = s.includes('Q') ? [s.split('Q')[0]!, ...partir(s.split('Q')[1]!)] : [null, null, null]
    if (!a || !c || !b) return leer(s)
    const [p, q, r] = [leer(a)[0]!, c, b]
    return Array.from({ length: 13 }, (_, i): P => {
      const t = i / 12, u = 1 - t
      return [u * u * p[0] + 2 * u * t * q[0] + t * t * r[0], u * u * p[1] + 2 * u * t * q[1] + t * t * r[1]]
    })
  })
  return alReves ? tramos.reverse().map((t) => [...t].reverse()) : tramos
}
const partir = (s: string): [P, P] => { const n = s.trim().split(/\s+/).map(Number); return [[n[0]!, n[1]!], [n[2]!, n[3]!]] }

/** De dónde se ve llegar a las tropas: si dan la vuelta al mapa, del borde por el que entran. */
function salidaHacia(desde: string, hacia: string): P {
  const r = MAPA.rutas.find((x) => x.borde !== undefined && x.entre.includes(desde) && x.entre.includes(hacia))
  return r ? puntosDeRuta(r.path, r.entre[0] !== desde)[1]![0]! : territorio(desde).ficha
}
/** El punto de la frontera común que queda más de paso entre las dos fichas. */
function puntoDeFrontera(a: string, b: string, A: P, B: P): P {
  const f = MAPA.fronteras.find((x) => x.entre.includes(a) && x.entre.includes(b))
  if (!f) return [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]
  const puntos = f.path.split('M').filter(Boolean).flatMap(leer)
  const costo = (p: P): number => Math.hypot(p[0] - A[0], p[1] - A[1]) + Math.hypot(p[0] - B[0], p[1] - B[1]) + Math.abs(Math.hypot(p[0] - A[0], p[1] - A[1]) - Math.hypot(p[0] - B[0], p[1] - B[1])) * 0.25
  return puntos.reduce((m, p) => (costo(p) < costo(m) ? p : m))
}
