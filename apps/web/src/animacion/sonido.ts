/** Sonidos cortos hechos con Web Audio: no hay archivos. */
type Ruido = 'paso' | 'dado' | 'choque' | 'defensa' | 'conquista' | 'refuerzo' | 'continente' | 'caida'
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
}

function soplo(c: AudioContext, t: number, dura: number, frec: number, vol: number, q = 1): void {
  if (!ruido) {
    ruido = c.createBuffer(1, c.sampleRate / 2, c.sampleRate)
    const d = ruido.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const f = c.createBufferSource(), filtro = c.createBiquadFilter(), g = c.createGain()
  f.buffer = ruido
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
    case 'refuerzo': nota(c, t, 330, 0.1, 0.13, 'sine', 210); break
    case 'continente': [392, 523, 659, 784, 1047].forEach((f, i) => nota(c, t + i * 0.1, f, 0.55, 0.14)); break
  }
}
