/**
 * La música de fondo: compuesta para el juego y tocada con osciladores, sin archivos.
 * Va por compases. Un ciclo dura 40 (algo más de dos minutos) y cada vuelta cambia acordes y motivo.
 * En un celular (`chico`) suena la misma partitura con más armónicos: su parlante casi no reproduce nada por debajo de 500 Hz,
 * y el arreglo de la compu, que vive entre 50 y 450, ahí no se oía.
 * Tres capas: la base suena siempre; el pulso entra en el ataque; la tensión, cuando alguien está cerca de ganar por Dominio.
 */
export type Nivel = 'calma' | 'ataque' | 'tension'

const NEGRA = 60 / 76
export const COMPAS = 4 * NEGRA
export const CICLO = 40
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12)

/** Acordes en re menor, abiertos y graves: [bajo, voces…] en notas midi. */
const ACORDES = {
  i: [38, 50, 57, 65], VI: [34, 50, 58, 65], iv: [31, 50, 55, 62], VII: [36, 52, 55, 64], v: [33, 52, 57, 64], II: [39, 51, 58, 67], sus: [38, 50, 57, 62],
} as const
type Acorde = keyof typeof ACORDES
/** Uno cada dos compases. `null`: silencio. Cada parte tiene dos versiones, que se alternan de una vuelta a la otra. */
const PARTES: { acordes: (Acorde | null)[][]; motivo: 'no' | 'corno' | 'cuerda' }[] = [
  { acordes: [['i', 'VI', 'iv', 'v'], ['i', 'iv', 'VII', 'i']], motivo: 'no' },
  { acordes: [['i', 'VII', 'VI', 'iv'], ['VI', 'VII', 'i', 'v']], motivo: 'corno' },
  { acordes: [['sus', null], [null, 'sus']], motivo: 'no' },
  { acordes: [['iv', 'i', 'VI', 'II'], ['VI', 'iv', 'II', 'v']], motivo: 'cuerda' },
  { acordes: [['i', 'VII', 'iv', 'v'], ['iv', 'VII', 'VI', 'sus']], motivo: 'corno' },
  { acordes: [['i', null], ['sus', null]], motivo: 'no' },
]
/** El motivo: [negra en la que entra, cuánto dura, semitonos desde re]. Baja un paso, salta una cuarta y vuelve a caer. */
const MOTIVO: readonly (readonly [number, number, number])[] = [[0, 1.5, 0], [1.5, 0.5, -2], [2, 1, 5], [3, 1, 3], [4, 3, -5]]
/** Cómo cambia en cada aparición: entero, solo el arranque, espejado, o estirado al doble. */
const VARIANTES: ((m: typeof MOTIVO) => typeof MOTIVO)[] = [
  (m) => m, (m) => m.slice(0, 3), (m) => m.map(([a, d, n]) => [a, d, n === 5 ? -4 : n === 3 ? -5 : n === -5 ? 0 : n] as const), (m) => m.slice(0, 4).map(([a, d, n]) => [a * 2, d * 2, n] as const),
]
/** Volumen del arreglo para celular: por su parlante sale el mismo nivel que en la compu. */
const GANANCIA_CHICA = 4
/** Azar de la partitura: la misma vuelta suena siempre igual en todos los dispositivos. */
const suerte = (n: number): number => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }

export class Musica {
  private readonly c: BaseAudioContext
  /** Lo que se escucha: volumen elegido, y aparte lo que baja cuando suenan los dados. */
  private readonly volumen: GainNode
  private readonly agache: GainNode
  private readonly capas: Record<'base' | 'pulso' | 'tension' | 'cierre', GainNode>
  private readonly cuerdas: BiquadFilterNode
  private readonly golpe: AudioBuffer
  private readonly chico: boolean
  private nivel: Nivel | null = null
  private compas = 0
  private proximo = 0
  /** Compases seguidos pidiendo menos intensidad: baja recién al segundo, para que los turnos cortos no la hagan saltar. */
  private bajando = 0
  private suena: Nivel = 'calma'

  constructor(c: BaseAudioContext, ruido: AudioBuffer, chico = false) {
    this.c = c
    this.chico = chico
    this.golpe = ruido
    this.volumen = c.createGain()
    this.agache = c.createGain()
    this.agache.connect(this.volumen)
    if (chico) {
      // Lo que el parlante no puede dar solo gasta recorrido: se saca, y un tope evita que sature.
      const grave = c.createBiquadFilter(), tope = c.createDynamicsCompressor()
      grave.type = 'highpass'
      grave.frequency.value = 210
      tope.threshold.value = -14
      tope.ratio.value = 6
      this.volumen.connect(grave).connect(tope).connect(c.destination)
    } else this.volumen.connect(c.destination)
    const capa = (v: number): GainNode => { const g = c.createGain(); g.gain.value = v; g.connect(this.agache); return g }
    this.capas = { base: capa(0), pulso: capa(0), tension: capa(0), cierre: capa(1) }
    this.cuerdas = c.createBiquadFilter()
    this.cuerdas.type = 'lowpass'
    this.cuerdas.frequency.value = chico ? 2300 : 720
    this.cuerdas.Q.value = 0.4
    this.cuerdas.connect(this.capas.base)
    // Un eco corto y apagado da aire por mucho menos que una reverberación.
    const eco = c.createDelay(1), vuelve = c.createGain(), opaco = c.createBiquadFilter(), entra = c.createGain()
    eco.delayTime.value = NEGRA * 0.75
    vuelve.gain.value = 0.34
    entra.gain.value = 0.26
    opaco.type = 'lowpass'
    opaco.frequency.value = chico ? 2000 : 900
    this.capas.base.connect(entra)
    this.capas.pulso.connect(entra)
    this.capas.cierre.connect(entra)
    entra.connect(eco).connect(opaco).connect(vuelve).connect(eco)
    opaco.connect(this.agache)
  }

  /** De 0 a 1. */
  ponerVolumen(v: number): void { this.volumen.gain.setTargetAtTime(v * v * (this.chico ? GANANCIA_CHICA : 1.5), this.c.currentTime, 0.12) }
  /** Qué tiene que sonar; null la apaga de a poco. */
  pedir(nivel: Nivel | null): void {
    if (nivel === this.nivel) return
    const t = this.c.currentTime
    if (nivel && !this.nivel) {
      this.compas = 0
      this.proximo = t + 0.3
      this.suena = nivel
      this.mezclar(t)
    }
    this.nivel = nivel
    if (!nivel) for (const g of [this.capas.base, this.capas.pulso, this.capas.tension]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.9) }
  }
  private mezclar(t: number): void {
    const va = (g: GainNode, v: number): void => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, v > g.gain.value ? 1.6 : 2.4) }
    va(this.capas.base, 1)
    va(this.capas.pulso, this.suena === 'calma' ? 0 : this.suena === 'ataque' ? 0.85 : 1)
    va(this.capas.tension, this.suena === 'tension' ? 1 : 0)
  }
  /** Se llama seguido: deja anotado lo que viene un rato antes, así un tirón de la pantalla no la corta. */
  avanzar(hasta = this.c.currentTime + 1.6): void {
    if (!this.nivel) return
    if (this.proximo < this.c.currentTime - 0.05) this.proximo = this.c.currentTime + 0.1
    while (this.proximo < hasta) {
      const orden: Nivel[] = ['calma', 'ataque', 'tension'], quiere = this.nivel
      this.bajando = orden.indexOf(quiere) < orden.indexOf(this.suena) ? this.bajando + 1 : 0
      if (quiere !== this.suena && (this.bajando === 0 || this.bajando > 2)) { this.suena = quiere; this.bajando = 0; this.mezclar(this.proximo) }
      this.tocar(this.compas++, this.proximo)
      this.proximo += COMPAS
    }
  }
  /** Mientras suenan los dados y los combates queda atrás. */
  agachar(): void {
    const g = this.agache.gain, t = this.c.currentTime
    g.cancelScheduledValues(t)
    g.setTargetAtTime(0.42, t, 0.1)
    g.setTargetAtTime(1, t + 1.5, 0.8)
  }
  /** La victoria: tres acordes que suben y se quedan en mayor. */
  cerrar(): void {
    this.pedir(null)
    const t = this.c.currentTime + 0.12, g = this.capas.cierre
    this.agache.gain.cancelScheduledValues(t)
    this.agache.gain.setTargetAtTime(1, t, 0.1)
    const acordes: [number, number, number[]][] = [[0, 1.6, [34, 53, 58, 62]], [1.5, 1.6, [36, 55, 60, 64]], [3, 5, [38, 57, 62, 66, 69]]]
    for (const [a, d, notas] of acordes) {
      this.tambor(t + a * NEGRA, 0.5, g)
      for (const n of notas) this.corno(t + a * NEGRA, d * NEGRA, n, 0.075, g)
    }
    this.tambor(t + 2.5 * NEGRA, 0.28, g)
    for (const [a, d, n] of [[0, 1.5, 65], [1.5, 1.5, 67], [3, 1, 69], [4, 3.5, 74]] as const) this.corno(t + a * NEGRA, d * NEGRA, n, 0.12, g)
  }

  // ---------- La partitura ----------

  private tocar(n: number, t: number): void {
    const vuelta = Math.floor(n / CICLO), dentro = n % CICLO
    let resto = dentro, k = 0
    for (; resto >= PARTES[k]!.acordes[0]!.length * 2; k++) resto -= PARTES[k]!.acordes[0]!.length * 2
    const parte = PARTES[k]!, version = parte.acordes[suerte(vuelta * 9 + k) < 0.5 ? 0 : 1]!, acorde = version[resto >> 1]!, primero = resto % 2 === 0, azar = suerte(n)
    if (acorde && primero) {
      const [bajo, ...voces] = ACORDES[acorde]
      this.arco(t, 2 * COMPAS, bajo, 0.085)
      voces.forEach((v, i) => this.arco(t + i * 0.09, 2 * COMPAS, v, 0.036))
    }
    // Percusión grave: una cada dos compases, y a veces un anticipo.
    if (acorde && primero) this.tambor(t, 0.42, this.capas.base)
    if (acorde && !primero && azar > 0.55) this.tambor(t + 3 * NEGRA, 0.2, this.capas.base)
    if (parte.motivo !== 'no' && acorde && resto % 4 === 0) {
      const v = VARIANTES[Math.floor(suerte(n + 5) * VARIANTES.length)]!(MOTIVO)
      for (const [a, d, s] of v) this.corno(t + a * NEGRA, d * NEGRA, (parte.motivo === 'corno' ? 62 : 74) + s, parte.motivo === 'corno' ? 0.085 : 0.034, this.capas.base)
    }
    if (this.suena === 'calma') return
    // En el silencio queda solo el tambor: el pulso no se pierde del todo.
    this.tambor(t, 0.34, this.capas.pulso)
    this.tambor(t + 1.5 * NEGRA, 0.2, this.capas.pulso)
    if (azar > 0.3) this.tambor(t + 2.5 * NEGRA, 0.26, this.capas.pulso)
    if (acorde) {
      const raiz = ACORDES[acorde][0] + 12
      for (let i = 0; i < 8; i++) if (i !== 3 && !(i === 6 && azar < 0.4)) this.pellizco(t + i * NEGRA / 2, raiz + (i === 2 || i === 5 ? 7 : i === 7 ? 10 : 0), i % 4 === 0 ? 0.1 : 0.065, this.capas.pulso)
    }
    if (this.suena !== 'tension') return
    this.tambor(t + 3.5 * NEGRA, 0.24, this.capas.tension)
    this.tremolo(t, COMPAS, primero ? 69 : 70, 0.02)
    if (acorde) for (let i = 0; i < 8; i += 2) this.pellizco(t + (i + 1) * NEGRA / 2, ACORDES[acorde][0] + 24, 0.045, this.capas.tension)
  }

  // ---------- Los instrumentos ----------

  private voz(t: number, dura: number, midi: number, tipo: OscillatorType, desafina: number, hacia: AudioNode): OscillatorNode {
    const o = this.c.createOscillator()
    o.type = tipo
    o.frequency.value = hz(midi)
    o.detune.value = desafina
    o.connect(hacia)
    o.start(t)
    o.stop(t + dura)
    return o
  }
  /** Cuerda sostenida: entra y se va despacio, encimada con la siguiente. */
  private arco(t: number, dura: number, midi: number, vol: number): void {
    const g = this.c.createGain(), fin = t + dura + 1.2
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + 1.7)
    g.gain.setValueAtTime(vol, t + dura - 0.6)
    g.gain.linearRampToValueAtTime(0, fin)
    g.connect(this.cuerdas)
    // El bajo sube una octava: la nota es la misma y se llega a oír.
    if (this.chico && midi < 46) midi += 12
    this.voz(t, fin - t, midi, 'sawtooth', -6, g)
    this.voz(t, fin - t, midi, 'sawtooth', 7, g)
  }
  /** Bronce suave: el brillo entra después que la nota. */
  private corno(t: number, dura: number, midi: number, vol: number, hacia: AudioNode): void {
    const g = this.c.createGain(), f = this.c.createBiquadFilter(), fin = t + dura + 0.35, brillo = this.chico ? 1.7 : 1
    f.type = 'lowpass'
    f.frequency.setValueAtTime(hz(midi) * 1.2 * brillo, t)
    f.frequency.linearRampToValueAtTime(hz(midi) * 3 * brillo, t + Math.min(0.3, dura * 0.5))
    f.frequency.linearRampToValueAtTime(hz(midi) * 1.5 * brillo, fin)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.09)
    g.gain.linearRampToValueAtTime(vol * 0.7, t + Math.max(0.12, dura * 0.8))
    g.gain.linearRampToValueAtTime(0, fin)
    f.connect(g).connect(hacia)
    this.voz(t, fin - t, midi, 'sawtooth', 0, f)
    this.voz(t, fin - t, midi, 'triangle', 5, f)
  }
  /** Parche grande y grave. El segundo tono es para los parlantes de celular, que no llegan al primero. */
  private tambor(t: number, vol: number, hacia: AudioNode): void {
    for (const [de, a, v, dura] of [[92, 46, vol, 0.75], [188, 118, vol * 0.3, 0.28], [540, 330, vol * 0.42, 0.16]].slice(0, this.chico ? 3 : 2) as [number, number, number, number][]) {
      const g = this.c.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(v, t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
      g.connect(hacia)
      const o = this.voz(t, dura + 0.02, 40, 'sine', 0, g)
      o.frequency.setValueAtTime(de, t)
      o.frequency.exponentialRampToValueAtTime(a, t + dura * 0.35)
    }
    const s = this.c.createBufferSource(), f = this.c.createBiquadFilter(), g = this.c.createGain()
    s.buffer = this.golpe
    f.type = 'lowpass'
    f.frequency.value = this.chico ? 1300 : 420
    g.gain.setValueAtTime(vol * 0.5, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
    s.connect(f).connect(g).connect(hacia)
    s.start(t, 0, 0.1)
  }
  private pellizco(t: number, midi: number, vol: number, hacia: AudioNode): void {
    const g = this.c.createGain(), f = this.c.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(this.chico ? 2600 : 1100, t)
    f.frequency.exponentialRampToValueAtTime(this.chico ? 700 : 260, t + 0.2)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)
    f.connect(g).connect(hacia)
    this.voz(t, 0.28, midi, 'sawtooth', 0, f)
  }
  private tremolo(t: number, dura: number, midi: number, vol: number): void {
    const g = this.c.createGain(), f = this.c.createBiquadFilter(), tiembla = this.c.createGain(), vaiven = this.c.createGain()
    f.type = 'lowpass'
    f.frequency.value = 1300
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.8)
    g.gain.linearRampToValueAtTime(0, t + dura + 0.2)
    vaiven.gain.value = 0.4
    this.voz(t, dura + 0.2, 0, 'sine', 0, vaiven).frequency.value = 6.3
    vaiven.connect(tiembla.gain)
    f.connect(tiembla).connect(g).connect(this.capas.tension)
    this.voz(t, dura + 0.2, midi, 'sawtooth', -5, f)
    this.voz(t, dura + 0.2, midi, 'sawtooth', 6, f)
  }
}
