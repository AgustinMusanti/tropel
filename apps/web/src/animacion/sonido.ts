/** Sonidos cortos hechos con Web Audio: no hay archivos. */
import type { Viento } from '@vendaval/engine'

type Ruido = 'turno' | 'carta' | 'paso' | 'dado' | 'choque' | 'defensa' | 'conquista' | 'refuerzo' | 'continente' | 'caida' | 'rafaga' | 'tactica' | 'victoria' | 'tic'
let ctx: AudioContext | null = null
let ruido: AudioBuffer | null = null
let activo = localStorage.getItem('vendaval.sonido') !== 'no'

export const haySonido = (): boolean => activo
export function ponerSonido(si: boolean): void {
  activo = si
  localStorage.setItem('vendaval.sonido', si ? 'si' : 'no')
}
/** Los navegadores solo dejan sonar después de un toque. */
export function despertarSonido(): void {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  soplar()
}
// En segundo plano no suena nada.
document.addEventListener('visibilitychange', () => { if (document.hidden) void ctx?.suspend(); else void ctx?.resume() })

const AMBIENTE: Record<Viento, [volumen: number, frecuencia: number, vaiven: number]> = {
  calma: [0.012, 260, 0.08], sudestada: [0.03, 420, 0.16], pampero: [0.034, 560, 0.2], popa: [0.026, 380, 0.12], vendaval: [0.06, 760, 0.33],
}
let viento: Viento | null = null
let fondo: { filtro: BiquadFilterNode; volumen: GainNode; lento: OscillatorNode; ola: GainNode } | null = null
/** Viento de fondo; null lo apaga. */
export function ambientar(v: Viento | null): void { viento = v; soplar() }
function soplar(): void {
  if (!ctx || (!fondo && !viento)) return
  const c = ctx
  if (!fondo) {
    const f = c.createBufferSource(), filtro = c.createBiquadFilter(), volumen = c.createGain(), lento = c.createOscillator(), ola = c.createGain()
    f.buffer = ruidoBlanco(c)
    f.loop = true
    filtro.type = 'bandpass'
    filtro.Q.value = 1.4
    volumen.gain.value = 0
    lento.connect(ola).connect(volumen.gain)
    f.connect(filtro).connect(volumen).connect(c.destination)
    f.start()
    lento.start()
    fondo = { filtro, volumen, lento, ola }
  }
  const [vol, frec, vaiven] = viento ? AMBIENTE[viento] : [0, 300, 0.1]
  fondo.volumen.gain.setTargetAtTime(vol, c.currentTime, 0.7)
  fondo.ola.gain.setTargetAtTime(vol * 0.55, c.currentTime, 0.7)
  fondo.filtro.frequency.setTargetAtTime(frec, c.currentTime, 0.7)
  fondo.lento.frequency.setTargetAtTime(vaiven, c.currentTime, 0.7)
}
function ruidoBlanco(c: AudioContext): AudioBuffer {
  if (!ruido) {
    ruido = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const d = ruido.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  return ruido
}

function soplo(c: AudioContext, t: number, dura: number, frec: number, vol: number, q = 1): void {
  const f = c.createBufferSource(), filtro = c.createBiquadFilter(), g = c.createGain()
  f.buffer = ruidoBlanco(c)
  filtro.type = 'bandpass'
  filtro.frequency.value = frec
  filtro.Q.value = q
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0008, t + dura)
  f.connect(filtro).connect(g).connect(c.destination)
  f.start(t, Math.random() * 0.2, dura)
}
function nota(c: AudioContext, t: number, frec: number, dura: number, vol: number, tipo: OscillatorType = 'triangle', hasta = frec): void {
  const o = c.createOscillator(), g = c.createGain()
  o.type = tipo
  o.frequency.setValueAtTime(frec, t)
  if (hasta !== frec) o.frequency.exponentialRampToValueAtTime(hasta, t + dura)
  g.gain.setValueAtTime(0.0008, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0008, t + dura)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + dura + 0.02)
}

export function sonar(r: Ruido): void {
  if (!activo || ctx?.state !== 'running') return
  const c = ctx, t = c.currentTime
  switch (r) {
    case 'paso': for (let i = 0; i < 4; i++) soplo(c, t + i * 0.11, 0.05, i % 2 ? 420 : 340, 0.22, 2); break
    case 'dado': for (let i = 0; i < 6; i++) soplo(c, t + i * i * 0.014, 0.035, 1700 + (i % 3) * 420, 0.3, 5); break
    case 'choque': soplo(c, t, 0.13, 900, 0.4); nota(c, t, 150, 0.13, 0.3, 'sine', 62); break
    case 'caida': nota(c, t, 260, 0.28, 0.12, 'triangle', 90); break
    case 'defensa': nota(c, t, 196, 0.2, 0.2); nota(c, t + 0.13, 294, 0.34, 0.2); soplo(c, t, 0.09, 520, 0.3, 3); break
    case 'conquista': [392, 494, 587, 784].forEach((f, i) => nota(c, t + i * 0.085, f, 0.3, 0.17)); break
    case 'turno': nota(c, t, 587, 0.16, 0.16, 'triangle'); nota(c, t + 0.14, 784, 0.32, 0.16, 'triangle'); break
    case 'carta': soplo(c, t, 0.12, 2100, 0.2, 1.6); soplo(c, t + 0.07, 0.05, 1300, 0.16, 4); break
    case 'refuerzo': nota(c, t, 330, 0.1, 0.13, 'sine', 210); break
    case 'rafaga': soplo(c, t, 1.3, 620, 0.32, 0.9); soplo(c, t + 0.25, 1, 940, 0.18, 1.4); break
    case 'tactica': nota(c, t, 440, 0.12, 0.12, 'triangle', 660); nota(c, t + 0.1, 660, 0.24, 0.12); break
    case 'victoria': [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => nota(c, t + i * 0.13, f, i === 6 ? 1.1 : 0.32, 0.17)); break
    case 'tic': soplo(c, t, 0.03, 2400, 0.12, 6); nota(c, t, 880, 0.045, 0.035, 'sine'); break
    case 'continente': [392, 523, 659, 784, 1047].forEach((f, i) => nota(c, t + i * 0.1, f, 0.55, 0.14)); break
  }
}

/** Vibración corta, solo donde el dispositivo la tiene y con el sonido prendido. */
export const vibrar = (...ms: number[]): void => { if (activo) navigator.vibrate?.(ms) }
