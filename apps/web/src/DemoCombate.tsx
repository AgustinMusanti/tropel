/** Página de prueba `/demo-combate`: cada botón arma una mesa, busca una tirada con ese final y la muestra. */
import {
  aplicar, crearMazo, crearPartida, IDS, NEUTRAL, region, type Accion, type Estado, type Evento, type Tactica, type Terreno,
} from '@vendaval/engine'
import type { ReactNode } from 'react'
import { NOMBRES, ORDEN } from './nombres.ts'
import type { Velocidad } from './animacion/escenario.ts'
import { cambiarVelocidad, jugar, ponerEscena, saltear, usarJuego } from './juego.ts'

type Puesta = Record<string, [dueno: number, tropas: number]>
/** Mesa llena, siempre la misma, con los países que importan puestos a mano. */
function mesa(puesta: Puesta, n = 3, equipos = false): Estado {
  const { estado: e } = crearPartida({ semilla: 12, opciones: { equipos }, jugadores: ORDEN.slice(0, n).map((casa, i) => ({ nombre: NOMBRES[i]!, casa, control: 'humano', ...(equipos && { equipo: i % 2 }) })) })
  e.orden = e.jugadores.map((j) => j.id)
  e.fase = 'ataque'
  e.terreno = 'despejado'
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
  { nombre: 'Por Bering', estado: () => mesa({ estados_unidos: [0, 8], kamchatka: [2, 2] }), accion: atacar('estados_unidos', 'kamchatka'), vale: (ev) => conquista(ev) },
  { nombre: 'Por el Pacífico', estado: () => mesa({ chile: [0, 8], nueva_zelanda: [1, 2] }), accion: atacar('chile', 'nueva_zelanda'), vale: (ev) => conquista(ev) },
  { nombre: 'Continente completo', estado: () => mesa({ ...soloDe('africa', 0, 3), rd_congo: [0, 7], nigeria: [1, 1] }), accion: atacar('rd_congo', 'nigeria'), vale: (ev) => conquista(ev) },
  {
    nombre: 'Jugador eliminado', accion: atacar('australia', 'nueva_zelanda'), vale: (ev) => conquista(ev),
    estado: () => { const e = mesa({}); for (const id of IDS) if (e.territorios[id]!.dueno === 2) e.territorios[id]!.dueno = NEUTRAL; Object.assign(e.territorios.nueva_zelanda!, { dueno: 2, tropas: 1 }); Object.assign(e.territorios.australia!, { dueno: 0, tropas: 7 }); return e },
  },
  { nombre: 'Refuerzos', estado: () => { const e = mesa({ canada: [0, 2] }); e.fase = 'refuerzos'; e.jugadores[0]!.porUbicar = 5; return e }, accion: { tipo: 'ubicar', jugador: 0, territorio: 'canada', cantidad: 3 } },
  { nombre: 'Reagrupar', estado: () => { const e = mesa({ argentina: [0, 6], brasil: [0, 1] }); e.fase = 'reagrupar'; return e }, accion: { tipo: 'reagrupar', jugador: 0, desde: 'argentina', hacia: 'brasil', tropas: 5, comandante: false } },
  {
    nombre: 'Levantar carta', accion: { tipo: 'levantar_carta', jugador: 0 },
    estado: () => { const e = mesa({}); e.fase = 'carta'; e.turno.conquistas = 1; return e },
  },
  {
    nombre: 'Tropas de país', accion: { tipo: 'usar_bono', jugador: 0, carta: crearMazo().find((c) => c.pais === 'brasil')!.id },
    estado: () => { const e = mesa({ brasil: [0, 2] }), c = e.mazo.find((x) => x.pais === 'brasil')!; e.fase = 'refuerzos'; e.jugadores[0]!.mano = [c]; e.mazo = e.mazo.filter((x) => x !== c); return e },
  },
  {
    nombre: 'Canje', accion: { tipo: 'canjear', jugador: 0, cartas: [0, 1, 2] },
    estado: () => { const e = mesa({}); e.fase = 'refuerzos'; e.jugadores[0]!.mano = crearMazo().slice(0, 3); e.mazo = e.mazo.filter((c) => c.id > 2); return e },
  },
]
const tactica = (nombre: string, id: Tactica, mas: Partial<Extract<Accion, { tipo: 'jugar_tactica' }>> = {}): Caso => {
  const carta = crearMazo().find((c) => c.tactica === id)!
  return {
    nombre, accion: { tipo: 'jugar_tactica', jugador: 0, carta: carta.id, ...mas },
    estado: () => { const e = mesa({ francia: [0, 4], espana: [1, 5], brasil: [0, 3], nigeria: [1, 3] }); e.opciones.tacticas = true; if (id === 'paso_secreto') e.terreno = 'mar_bravo'; e.jugadores[0]!.mano = [carta]; e.mazo = e.mazo.filter((c) => c.id !== carta.id); return e },
  }
}
const cambio = (nombre: string, de: Terreno, a: Terreno): Caso => ({
  nombre, accion: { tipo: 'terminar_turno', jugador: 2 },
  estado: () => { const e = mesa({}); e.puesto = 2; e.ronda = 3; e.terreno = de; e.pronostico = a; return e },
})
const con = (nombre: string, terreno: Terreno, desde: string, hacia: string): Caso => ({ nombre, estado: () => ({ ...mesa({ [desde]: [0, 7], [hacia]: [1, 4] }), terreno }), accion: atacar(desde, hacia) })
const TACTICAS: Caso[] = [
  tactica('Niebla', 'niebla', { territorio: 'francia' }), tactica('Muralla', 'muralla', { territorio: 'francia' }), tactica('Leva', 'leva', { territorio: 'francia' }), tactica('Sabotaje', 'sabotaje', { territorio: 'espana' }),
  tactica('Paso secreto', 'paso_secreto'), tactica('Doble marcha', 'doble_marcha'), tactica('Moral alta', 'moral_alta'), tactica('Espía', 'espia', { rival: 1 }),
]
const obra = (nombre: string, accion: Accion, castillo: string | null, vale?: Caso['vale']): Caso => ({
  nombre, accion, ...(vale && { vale }),
  estado: () => {
    const e = mesa({ francia: [0, 7], alemania: [1, 4], polonia: [1, 5], espana: [2, 1], estados_unidos: [0, 5], kamchatka: [2, 4], italia: [2, 3] })
    e.territorios.francia!.catapulta = e.territorios.estados_unidos!.catapulta = accion.tipo !== 'construir'
    if (castillo) e.territorios[castillo]!.castillo = true
    if (accion.tipo === 'construir') e.fase = 'refuerzos'
    return e
  },
})
const OBRAS: Caso[] = [
  obra('Levantar castillo', { tipo: 'construir', jugador: 0, territorio: 'francia', obra: 'castillo' }, null),
  obra('Levantar catapulta', { tipo: 'construir', jugador: 0, territorio: 'francia', obra: 'catapulta' }, null),
  obra('Disparo a tropas', { tipo: 'disparar', jugador: 0, desde: 'francia', hacia: 'polonia', blanco: 'tropas' }, null),
  obra('Disparo al castillo', { tipo: 'disparar', jugador: 0, desde: 'francia', hacia: 'polonia', blanco: 'castillo' }, 'polonia'),
  obra('Disparo por el borde', { tipo: 'disparar', jugador: 0, desde: 'estados_unidos', hacia: 'kamchatka', blanco: 'tropas' }, null),
  obra('Toma de un castillo', atacar('francia', 'espana'), 'espana', (ev) => conquista(ev)),
  obra('Ataque a un castillo', atacar('francia', 'alemania'), 'alemania', (ev) => dados(ev)[0]!.bajasAtaque === 1),
]
const enPacto = (e: Estado, de: number, a: number, estado: 'propuesto' | 'firme'): Estado => { e.pactos = [{ de, a, estado, ronda: e.ronda }]; return e }
const ALIANZAS: Caso[] = [
  { nombre: 'Pacto firmado', accion: { tipo: 'responder_pacto', jugador: 0, rival: 2, acepta: true }, estado: () => enPacto(mesa({}, 4), 2, 0, 'propuesto') },
  { nombre: 'Pacto roto', accion: { tipo: 'romper_pacto', jugador: 0 }, estado: () => enPacto(mesa({}, 4), 0, 2, 'firme') },
  { nombre: 'Tropas al compañero', accion: { tipo: 'reagrupar', jugador: 0, desde: 'argentina', hacia: 'brasil', tropas: 5, comandante: false }, estado: () => ({ ...mesa({ argentina: [0, 6], brasil: [2, 1] }, 4, true), fase: 'reagrupar' }) },
  { nombre: 'Carta al compañero', accion: { tipo: 'dar_carta', jugador: 0, carta: 0 }, estado: () => { const e = mesa({}, 4, true); e.jugadores[0]!.mano = [crearMazo()[0]!]; e.mazo = e.mazo.filter((c) => c.id > 0); return e } },
]
const MOMENTOS: Caso[] = [
  ...OBRAS, ...ALIANZAS,
  cambio('Llega: despejado', 'nieve', 'despejado'), cambio('Llega: nieve', 'despejado', 'nieve'), cambio('Llega: barro', 'nieve', 'barro'), cambio('Llega: arena', 'barro', 'arena'), cambio('Llega: mar bravo', 'arena', 'mar_bravo'), cambio('Llega: cosecha', 'mar_bravo', 'cosecha'),
  con('Ataque con nieve', 'nieve', 'estados_unidos', 'canada'), con('Ataque con mar bravo', 'mar_bravo', 'brasil', 'nigeria'),
  {
    nombre: 'Cae un comandante', accion: atacar('francia', 'espana', 'a_fondo'), vale: (ev) => conquista(ev),
    estado: () => { const e = mesa({ francia: [0, 7], espana: [1, 1] }); e.opciones.comandante = true; e.jugadores[1]!.comandante.territorio = 'espana'; return e },
  },
  { nombre: 'Victoria en equipo', accion: { tipo: 'terminar_turno', jugador: 0 }, estado: () => mesa(Object.fromEntries(IDS.slice(0, 31).map((id, i) => [id, [i % 2 * 2, 1 + (i % 4)]])), 4, true) },
  { nombre: 'Victoria', accion: { tipo: 'terminar_turno', jugador: 0 }, estado: () => mesa(Object.fromEntries(IDS.slice(0, 26).map((id, i) => [id, [0, 1 + (i % 4)]]))) },
]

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
  const mas = new URLSearchParams(location.search).has('mas'), [arriba, abajo] = mas ? [TACTICAS, MOMENTOS] : [COMBATES, OTROS]
  return (
    <section className="papel barra-demo" aria-label="Prueba de combates">
      <div className="botones">{arriba.map((c) => <button key={c.nombre} type="button" className="boton principal" onClick={() => mostrarCaso(c)}>{c.nombre}</button>)}</div>
      <div className="botones otros">{abajo.map((c) => <button key={c.nombre} type="button" className="boton" onClick={() => mostrarCaso(c)}>{c.nombre}</button>)}</div>
      <p>
        <label>Velocidad <select value={velocidad} onChange={(ev) => cambiarVelocidad(ev.target.value as Velocidad)}><option value="normal">Normal</option><option value="rapida">Rápida</option><option value="instantanea">Instantánea</option></select></label>
        <span>{animando ? 'Un toque pasa los dados.' : duracion ? `Duró ${(duracion / 1000).toFixed(1).replace('.', ',')} s.` : 'Elegí una prueba.'}</span>
        <a href={mas ? '/demo-combate' : '/demo-combate?mas'}>{mas ? 'Combates' : 'Tácticas y terreno'}</a>
        <a href="/">Ir al inicio</a>
      </p>
    </section>
  )
}
ponerEscena(mesa({ francia: [0, 7], espana: [1, 2] }), null, null)
