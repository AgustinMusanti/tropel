/** Página de prueba `/demo-combate`: cada botón arma una mesa, busca una tirada con ese final y la muestra. */
import {
  aplicar, crearMazo, crearPartida, IDS, NEUTRAL, region, type Accion, type Estado, type Evento,
} from '@vendaval/engine'
import type { ReactNode } from 'react'
import { NOMBRES, ORDEN } from './nombres.ts'
import type { Velocidad } from './animacion/escenario.ts'
import { cambiarVelocidad, jugar, ponerEscena, saltear, usarJuego } from './juego.ts'

type Puesta = Record<string, [dueno: number, tropas: number]>
/** Mesa llena, siempre la misma, con los países que importan puestos a mano. */
function mesa(puesta: Puesta, n = 3): Estado {
  const { estado: e } = crearPartida({ semilla: 12, jugadores: ORDEN.slice(0, n).map((casa, i) => ({ nombre: NOMBRES[i]!, casa, control: 'humano' })) })
  e.orden = e.jugadores.map((j) => j.id)
  e.fase = 'ataque'
  for (const [i, id] of IDS.entries()) Object.assign(e.territorios[id]!, { dueno: (i * 5) % (n + 1) - 1, tropas: 1 + ((i * 7) % 4) })
  for (const [id, [dueno, tropas]] of Object.entries(puesta)) Object.assign(e.territorios[id]!, { dueno, tropas })
  for (const j of e.jugadores) Object.assign(j, { listo: true, porUbicar: 0 })
  return e
}
interface Caso { nombre: string; estado: () => Estado; accion: Accion; vale?: (ev: Evento[], e: Estado) => boolean }
const atacar = (desde: string, hacia: string, modo: 'asalto' | 'a_fondo' = 'asalto'): Accion => ({ tipo: 'atacar', jugador: 0, desde, hacia, modo })
const dados = (ev: Evento[]): Extract<Evento, { tipo: 'dados_tirados' }>[] => ev.filter((x) => x.tipo === 'dados_tirados')
const conquista = (ev: Evento[]): boolean => ev.some((x) => x.tipo === 'territorio_conquistado')
const soloDe = (r: string, dueno: number, tropas: number): Puesta => Object.fromEntries(region(r).territorios.map((t) => [t, [dueno, tropas]]))

const COMBATES: Caso[] = [
  { nombre: 'Gana el ataque', estado: () => mesa({ francia: [0, 7], espana: [1, 2], italia: [2, 3] }), accion: atacar('francia', 'espana'), vale: (ev) => conquista(ev) && dados(ev)[0]!.bajasDefensa === 2 },
  { nombre: 'Gana la defensa', estado: () => mesa({ francia: [0, 7], alemania: [1, 5] }), accion: atacar('francia', 'alemania'), vale: (ev) => dados(ev)[0]!.bajasAtaque === 2 },
  { nombre: 'Combate parejo', estado: () => mesa({ egipto: [0, 6], arabia_saudita: [2, 4] }), accion: atacar('egipto', 'arabia_saudita'), vale: (ev) => dados(ev)[0]!.bajasAtaque === 1 && dados(ev)[0]!.bajasDefensa === 1 },
  { nombre: 'Por mar', estado: () => mesa({ brasil: [0, 8], nigeria: [1, 2] }), accion: atacar('brasil', 'nigeria'), vale: (ev) => conquista(ev) },
  { nombre: 'A fondo', estado: () => mesa({ china: [0, 13], india: [1, 8] }), accion: atacar('china', 'india', 'a_fondo'), vale: (ev) => conquista(ev) && dados(ev).length >= 5 },
]
const OTROS: Caso[] = [
  { nombre: 'Por Bering', estado: () => mesa({ estados_unidos: [0, 8], rusia: [2, 2] }), accion: atacar('estados_unidos', 'rusia'), vale: (ev) => conquista(ev) },
  { nombre: 'Continente completo', estado: () => mesa({ ...soloDe('africa', 0, 3), rd_congo: [0, 7], nigeria: [1, 1] }), accion: atacar('rd_congo', 'nigeria'), vale: (ev) => conquista(ev) },
  {
    nombre: 'Jugador eliminado', accion: atacar('australia', 'nueva_zelanda'), vale: (ev) => conquista(ev),
    estado: () => { const e = mesa({}); for (const id of IDS) if (e.territorios[id]!.dueno === 2) e.territorios[id]!.dueno = NEUTRAL; Object.assign(e.territorios.nueva_zelanda!, { dueno: 2, tropas: 1 }); Object.assign(e.territorios.australia!, { dueno: 0, tropas: 7 }); return e },
  },
  { nombre: 'Refuerzos', estado: () => { const e = mesa({ canada: [0, 2] }); e.fase = 'refuerzos'; e.jugadores[0]!.porUbicar = 5; return e }, accion: { tipo: 'ubicar', jugador: 0, territorio: 'canada', cantidad: 3 } },
  { nombre: 'Reagrupar', estado: () => { const e = mesa({ argentina: [0, 6], brasil: [0, 1] }); e.fase = 'reagrupar'; return e }, accion: { tipo: 'reagrupar', jugador: 0, desde: 'argentina', hacia: 'brasil', tropas: 5, comandante: false } },
  {
    nombre: 'Canje', accion: { tipo: 'canjear', jugador: 0, cartas: [0, 1, 2] },
    estado: () => { const e = mesa({}); e.fase = 'refuerzos'; e.jugadores[0]!.mano = crearMazo().slice(0, 3); e.mazo = e.mazo.filter((c) => c.id > 2); return e },
  },
]
export const CASOS: readonly Caso[] = [...COMBATES, ...OTROS]

let vez = 0
/** El resultado lo decide el motor: se prueban semillas hasta que una da el final pedido. */
function mostrarCaso(c: Caso): void {
  if (usarJuego.getState().animando) return saltear()
  const base = c.estado()
  for (let azar = 1 + vez++ * 977, i = 0; i < 20_000; i++, azar++) {
    const e = { ...base, azar }
    const r = aplicar(e, c.accion)
    if (c.vale && !c.vale(r.eventos, r.estado)) continue
    ponerEscena(e, null, null)
    // Un respiro para que se vea la mesa antes de empezar.
    setTimeout(() => void jugar(c.accion), 350)
    return
  }
}

export function BarraDemo(): ReactNode {
  const animando = usarJuego((j) => j.animando), duracion = usarJuego((j) => j.duracion), velocidad = usarJuego((j) => j.velocidad)
  return (
    <section className="papel barra-demo" aria-label="Prueba de combates">
      <div className="botones">{COMBATES.map((c) => <button key={c.nombre} type="button" className="boton principal" onClick={() => mostrarCaso(c)}>{c.nombre}</button>)}</div>
      <div className="botones otros">{OTROS.map((c) => <button key={c.nombre} type="button" className="boton" onClick={() => mostrarCaso(c)}>{c.nombre}</button>)}</div>
      <p>
        <label>Velocidad <select value={velocidad} onChange={(ev) => cambiarVelocidad(ev.target.value as Velocidad)}><option value="normal">Normal</option><option value="rapida">Rápida</option><option value="instantanea">Instantánea</option></select></label>
        <span>{animando ? 'Tocá para saltear.' : duracion ? `Duró ${(duracion / 1000).toFixed(1).replace('.', ',')} s.` : 'Elegí una prueba.'}</span>
        <a href="/">Ir al inicio</a>
      </p>
    </section>
  )
}
ponerEscena(mesa({ francia: [0, 7], espana: [1, 2] }), null, null)
