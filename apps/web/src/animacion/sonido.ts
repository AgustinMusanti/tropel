/** Sonidos cortos hechos con Web Audio: no hay archivos. */
import type { Terreno } from '@vendaval/engine'
import { create } from 'zustand'
import { esCelular } from '../pantalla.ts'
import { Musica, type Nivel } from './musica.ts'

type Ruido = 'turno' | 'carta' | 'paso' | 'dado' | 'choque' | 'defensa' | 'conquista' | 'refuerzo' | 'continente' | 'caida' | 'rafaga' | 'ola' | 'campo' | 'tactica' | 'victoria' | 'tic' | 'obra' | 'catapulta' | 'impacto' | 'pacto' | 'corte' | 'derrumbe'
let ctx: AudioContext | null = null
let ruido: AudioBuffer | null = null
/** Por acá pasa todo lo que no es música. */
let efectos: GainNode | null = null
let musica: Musica | null = null
let nivel: Nivel | null = null

// ---------- Lo que eligió cada uno, guardado en este dispositivo ----------

export interface Canal { si: boolean; volumen: number }
export interface Audio { musica: Canal; efectos: Canal }
const AUDIO = 'vendaval.audio'
function leerAudio(): Audio {
  // Quien ya tenía todo en silencio lo sigue teniendo.
  let si = true, g: Partial<Audio> | null = null
  try { si = localStorage.getItem('vendaval.sonido') !== 'no'; g = JSON.parse(localStorage.getItem(AUDIO) ?? 'null') as Partial<Audio> | null } catch { /* con lo de siempre */ }
  const canal = (c: Partial<Canal> | undefined, volumen: number): Canal => ({ si: typeof c?.si === 'boolean' ? c.si : si, volumen: typeof c?.volumen === 'number' && c.volumen >= 0 && c.volumen <= 1 ? c.volumen : volumen })
  return { musica: canal(g?.musica, 0.5), efectos: canal(g?.efectos, 0.8) }
}
let audio = leerAudio()
export const audioGuardado = (): Audio => audio
export function ponerAudio(a: Audio): void {
  audio = a
  try { localStorage.setItem(AUDIO, JSON.stringify(a)) } catch { /* vale solo por esta vez */ }
  mezclar()
}
const cuanto = (c: Canal): number => (c.si ? c.volumen : 0)
function mezclar(): void {
  if (!ctx) return
  // En 0,8 los efectos suenan como sonaron siempre.
  efectos!.gain.setTargetAtTime(cuanto(audio.efectos) ** 2 / 0.64, ctx.currentTime, 0.05)
  musica!.ponerVolumen(cuanto(audio.musica))
  musicar(nivel)
  porElParlante()
  vigilar()
}
// ---------- Conseguir que suene ----------

/** `frenado`: tendría que estar sonando y el navegador no lo deja. */
export const usarSonido = create<{ frenado: boolean }>()(() => ({ frenado: false }))
const quiereSonar = (): boolean => cuanto(audio.musica) > 0 || cuanto(audio.efectos) > 0
/** Un contexto puede decir que anda y tener el reloj clavado: pasa en iPhone después de una llamada. */
let marca = { t: -1, en: 0 }, clavado = false
const suena = (): boolean => ctx?.state === 'running' && !clavado

function armar(): void {
  ctx = new AudioContext()
  marca = { t: -1, en: 0 }
  clavado = false
  ruido = null
  fondo = null
  efectos = ctx.createGain()
  efectos.gain.value = 0
  efectos.connect(ctx.destination)
  musica = new Musica(ctx, ruidoBlanco(ctx), esCelular())
  ctx.onstatechange = vigilar
  mezclar()
}
/** Los navegadores solo dejan sonar después de un toque: esto se llama siempre desde uno. */
export function despertarSonido(): void {
  if (document.hidden) return
  if (ctx && clavado) { ctx.onstatechange = null; void ctx.close().catch(() => undefined); ctx = null }
  if (!ctx) armar()
  porElParlante()
  // En iPhone, además de "suspended" existe "interrupted": se sale igual.
  if (ctx!.state !== 'running') void ctx!.resume().then(vigilar, vigilar)
  soplar()
}

/**
 * En iPhone el sonido de una página obedece al interruptor de silencio, salvo que se declare como reproducción.
 * Donde no se puede declarar, un audio mudo en bucle logra lo mismo.
 */
let mudo: HTMLAudioElement | null = null
const esApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
function porElParlante(): void {
  const sesion = (navigator as Navigator & { audioSession?: { type: string } }).audioSession, si = quiereSonar()
  // Con todo callado se suelta: si alguien escucha su propia música, no se la corta.
  if (sesion) { try { sesion.type = si ? 'playback' : 'auto' } catch { /* queda como estaba */ } return }
  if (!esApple) return
  if (!si) return mudo?.pause()
  mudo ??= Object.assign(new Audio(silencio()), { loop: true })
  if (mudo.paused) void mudo.play().catch(() => undefined)
}
/** Medio segundo de nada, en WAV. */
function silencio(): string {
  const n = 4000, v = new DataView(new ArrayBuffer(44 + n)), letras = (i: number, x: string): void => [...x].forEach((l, k) => v.setUint8(i + k, l.charCodeAt(0)))
  letras(0, 'RIFF'); v.setUint32(4, 36 + n, true); letras(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); letras(36, 'data'); v.setUint32(40, n, true)
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128)
  return URL.createObjectURL(new Blob([v], { type: 'audio/wav' }))
}

function vigilar(): void {
  const ahora = performance.now()
  if (ctx?.state !== 'running') { marca = { t: -1, en: 0 }; clavado = false }
  else if (ctx.currentTime !== marca.t) { marca = { t: ctx.currentTime, en: ahora }; clavado = false }
  else if (ahora - marca.en > 1500) clavado = true
  const frenado = !document.hidden && quiereSonar() && !suena()
  if (usarSonido.getState().frenado !== frenado) usarSonido.setState({ frenado })
}
setInterval(() => { vigilar(); if (suena()) musica!.avanzar() }, 400)

// En segundo plano no suena nada. Al volver, algunos celulares piden otro toque.
function alCambiarDePlano(): void {
  marca = { t: -1, en: 0 }
  if (document.hidden) { mudo?.pause(); void ctx?.suspend().catch(() => undefined); return }
  if (!ctx) return
  porElParlante()
  void ctx.resume().then(vigilar, vigilar)
}
document.addEventListener('visibilitychange', alCambiarDePlano)
addEventListener('pageshow', alCambiarDePlano)
// Cada navegador toma un gesto distinto como permiso: se prueba con todos hasta que suene.
for (const ev of ['pointerup', 'touchend', 'click', 'keydown'] as const) addEventListener(ev, () => { if (!suena()) despertarSonido() }, { capture: true, passive: true })

/** El botón "Probar sonido": tres notas que cualquier parlante reproduce. Dice si salieron. */
export async function probarSonido(): Promise<'callado' | 'frenado' | 'salio'> {
  if (!quiereSonar()) return 'callado'
  despertarSonido()
  for (let i = 0; i < 12 && ctx?.state !== 'running'; i++) await new Promise((ok) => setTimeout(ok, 60))
  const c = ctx
  if (c?.state !== 'running') return 'frenado'
  const t0 = c.currentTime, g = c.createGain()
  g.gain.value = Math.max(cuanto(audio.musica), cuanto(audio.efectos))
  g.connect(c.destination)
  for (const [i, f] of [659, 784, 1047].entries()) nota(c, t0 + 0.05 + i * 0.16, f, 0.4, 0.5, 'triangle', f, g)
  await new Promise((ok) => setTimeout(ok, 350))
  return c.currentTime > t0 ? 'salio' : 'frenado'
}

/** La música de fondo según lo que pasa; null, sin música. Apagada no se toca nada: tampoco gasta. */
export function musicar(n: Nivel | null): void { nivel = n; musica?.pedir(cuanto(audio.musica) > 0 ? n : null) }

/** Terminó la partida: si venía sonando, cierra con lo suyo en vez de apagarse. */
export function cerrarMusica(): void {
  if (nivel && ctx?.state === 'running' && cuanto(audio.musica) > 0) musica!.cerrar()
  nivel = null
}

/** Muy bajo: acompaña, no tapa la música. Lo que no está, no suena. */
const AMBIENTE: Partial<Record<Terreno, [volumen: number, frecuencia: number, vaiven: number]>> = {
  nieve: [0.014, 420, 0.07], barro: [0.012, 1500, 0.05], arena: [0.02, 640, 0.18], mar_bravo: [0.026, 280, 0.16],
}
let clima: Terreno | null = null
let fondo: { filtro: BiquadFilterNode; volumen: GainNode; lento: OscillatorNode; ola: GainNode } | null = null
/** Sonido de fondo del terreno; null lo apaga. */
export function ambientar(t: Terreno | null): void { clima = t; soplar() }
function soplar(): void {
  if (!ctx || (!fondo && !(clima && AMBIENTE[clima]))) return
  const c = ctx
  if (!fondo) {
    const f = c.createBufferSource(), filtro = c.createBiquadFilter(), volumen = c.createGain(), lento = c.createOscillator(), ola = c.createGain()
    f.buffer = ruidoBlanco(c)
    f.loop = true
    filtro.type = 'bandpass'
    filtro.Q.value = 1.4
    volumen.gain.value = 0
    lento.connect(ola).connect(volumen.gain)
    f.connect(filtro).connect(volumen).connect(efectos!)
    f.start()
    lento.start()
    fondo = { filtro, volumen, lento, ola }
  }
  const [vol, frec, vaiven] = (clima && AMBIENTE[clima]) ?? [0, 300, 0.1]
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
  f.connect(filtro).connect(g).connect(efectos!)
  f.start(t, Math.random() * 0.2, dura)
}
function nota(c: AudioContext, t: number, frec: number, dura: number, vol: number, tipo: OscillatorType = 'triangle', hasta = frec, salida: AudioNode = efectos!): void {
  const o = c.createOscillator(), g = c.createGain()
  o.type = tipo
  o.frequency.setValueAtTime(frec, t)
  if (hasta !== frec) o.frequency.exponentialRampToValueAtTime(hasta, t + dura)
  g.gain.setValueAtTime(0.0008, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0008, t + dura)
  o.connect(g).connect(salida)
  o.start(t)
  o.stop(t + dura + 0.02)
}

/** Los que tienen que oírse por encima de la música. */
const COMBATE: ReadonlySet<Ruido> = new Set(['paso', 'dado', 'choque', 'defensa', 'conquista', 'caida', 'rafaga', 'ola', 'campo', 'continente', 'obra', 'catapulta', 'impacto', 'derrumbe'])
export function sonar(r: Ruido): void {
  if (ctx?.state !== 'running') return
  if (r === 'victoria' && nivel && cuanto(audio.musica) > 0) return cerrarMusica()
  if (!cuanto(audio.efectos)) return
  const c = ctx, t = c.currentTime
  if (COMBATE.has(r)) musica!.agachar()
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
    case 'ola': soplo(c, t, 0.9, 260, 0.4, 0.8); soplo(c, t + 0.5, 0.9, 420, 0.3, 0.8); break
    case 'campo': for (const [i, f] of [392, 494, 587].entries()) nota(c, t + i * 0.12, f, 0.5, 0.16, 'triangle'); break
    case 'rafaga': soplo(c, t, 1.3, 620, 0.32, 0.9); soplo(c, t + 0.25, 1, 940, 0.18, 1.4); break
    // Martillazos; la soga que cruje, el brazo que pega y el silbido; el golpe; las piedras que ruedan.
    case 'obra': for (let i = 0; i < 4; i++) { soplo(c, t + i * 0.15, 0.05, i % 2 ? 1500 : 1150, 0.3, 7); nota(c, t + i * 0.15, i % 2 ? 300 : 250, 0.06, 0.12, 'triangle', 180) } break
    case 'catapulta': nota(c, t, 95, 0.16, 0.12, 'sawtooth', 150); soplo(c, t + 0.17, 0.08, 480, 0.42, 2); soplo(c, t + 0.2, 0.5, 1250, 0.2, 2.500); break
    case 'impacto': soplo(c, t, 0.32, 300, 0.55, 0.7); nota(c, t, 118, 0.3, 0.36, 'sine', 44); soplo(c, t + 0.05, 0.2, 1500, 0.14); break
    case 'derrumbe': for (let i = 0; i < 7; i++) soplo(c, t + i * 0.055, 0.1, 620 - i * 60, 0.34 - i * 0.03, 1.600); nota(c, t + 0.04, 90, 0.42, 0.26, 'sine', 40); break
    // La soga que se ajusta y dos notas que se encuentran; la soga que revienta y cae.
    case 'pacto': soplo(c, t, 0.16, 760, 0.2, 5); soplo(c, t + 0.16, 0.12, 980, 0.18, 6); nota(c, t + 0.2, 330, 0.5, 0.15, 'triangle'); nota(c, t + 0.34, 494, 0.6, 0.15, 'triangle'); break
    case 'corte': soplo(c, t, 0.05, 2600, 0.45, 3); nota(c, t, 520, 0.22, 0.2, 'sawtooth', 110); soplo(c, t + 0.12, 0.25, 420, 0.25, 1.4); break
    case 'tactica': nota(c, t, 440, 0.12, 0.12, 'triangle', 660); nota(c, t + 0.1, 660, 0.24, 0.12); break
    case 'victoria': [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => nota(c, t + i * 0.13, f, i === 6 ? 1.1 : 0.32, 0.17)); break
    case 'tic': soplo(c, t, 0.03, 2400, 0.12, 6); nota(c, t, 880, 0.045, 0.035, 'sine'); break
    case 'continente': [392, 523, 659, 784, 1047].forEach((f, i) => nota(c, t + i * 0.1, f, 0.55, 0.14)); break
  }
}

/** Vibración corta, solo donde el dispositivo la tiene y con los efectos prendidos. */
export const vibrar = (...ms: number[]): void => { if (audio.efectos.si) navigator.vibrate?.(ms) }
