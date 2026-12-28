/**
 * Simulador de balance.
 *   npm run simular                      2.000 partidas por cantidad de jugadores
 *   npm run simular -- 5000              más partidas
 *   npm run simular -- 5000 --doc        además escribe docs/balance.md
 *   npm run simular -- 1000 --solo=2     una sola cantidad de jugadores
 *   npm run simular -- 1000 --nivel=tranquilo
 *   npm run simular -- 1000 --cfg=refuerzoDivisor=3;dominio.2=26   prueba valores sin tocar config.ts
 *   npm run simular -- 1000 --breve      sin la tabla de objetivos
 *   npm run simular -- 1000 --completo    con tácticas y comandante (sin esto, modo tranquilo)
 *   npm run simular -- 1000 --llano       sin condiciones del terreno
 *   npm run simular -- 1000 --sin-obras   sin catapultas ni castillos
 *   npm run simular -- 1000 --duelo        la mitad de la mesa no construye: cuánto gana la otra mitad
 *   npm run simular -- 1000 --equipos     solo 2 contra 2 (sin esto, --doc lo suma al final)
 *   npm run simular -- 1000 --sin-pactos
 *   npm run simular -- 1000 --azar        con el reparto rápido al azar
 */
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import type { Nivel } from '../src/bots.ts'
import { CONFIG, IDS_OBJETIVOS, objetivo, textoObjetivo, type MotivoVictoria } from '../src/index.ts'
import { jugar } from './partida.ts'

interface Tanda { n: number; desde: number; hasta: number; nivel: Nivel; cfg: string; completo: boolean; azar: boolean; llano: boolean; obras: boolean; duelo: boolean; equipos: boolean; pactos: boolean }
/** Pisa valores de CONFIG solo en este proceso, para explorar. */
function probar(cfg: string): void {
  for (const par of cfg.split(';').filter(Boolean)) {
    const [ruta, valor] = par.split('=') as [string, string]
    const partes = ruta.split('.')
    const fin = partes.pop()!
    const obj = partes.reduce<Record<string, unknown>>((o, k) => o[k] as Record<string, unknown>, CONFIG)
    if (!(fin in obj)) throw new Error(`No existe CONFIG.${ruta}`)
    obj[fin] = JSON.parse(valor)
  }
}
interface Fila { puesto: number; motivo: MotivoVictoria; rondas: number; ganador: string; objetivos: string[]; uso: Uso }
interface Uso { catapulta: number; castillo: number; disparos: number; alCastillo: number; tomadas: number; perdidos: number; ganador: number; pactos: number; rotos: number; tropasDadas: number; cartasDadas: number }
interface Salida { n: number; filas: Fila[]; trabadas: number }

if (!isMainThread) {
  const { n, desde, hasta, nivel, cfg, completo, azar, llano, obras, duelo, equipos, pactos } = workerData as Tanda
  probar(cfg)
  const filas: Fila[] = []
  let trabadas = 0
  for (let s = desde; s < hasta; s++) {
    const uso: Uso = { catapulta: 0, castillo: 0, disparos: 0, alCastillo: 0, tomadas: 0, perdidos: 0, ganador: 0, pactos: 0, rotos: 0, tropasDadas: 0, cartasDadas: 0 }, hizo = new Set<number>()
    const { estado: e, trabada } = jugar(s * 7919 + n, Array<Nivel>(n).fill(nivel), { repartoAlAzar: azar, terreno: !llano, obras, equipos, pactos, tacticas: completo, comandante: completo }, (_, ev) => {
      for (const x of ev) {
        if (x.tipo === 'obra_construida') { uso[x.obra]++; hizo.add(x.jugador) }
        if (x.tipo === 'pacto_firmado') uso.pactos++
        if (x.tipo === 'pacto_roto') uso.rotos++
        if (x.tipo === 'carta_dada') uso.cartasDadas++
        if (x.tipo === 'tropas_movidas' && x.para !== undefined) uso.tropasDadas++
        if (x.tipo === 'catapulta_disparada') { uso.disparos++; if (x.blanco === 'castillo') uso.alCastillo++ }
        if (x.tipo === 'territorio_conquistado') { if (x.catapulta === 'tomada') uso.tomadas++; if (x.castillo) uso.perdidos++ }
      }
    }, 80, (j) => duelo && j % 2 === s % 2)
    if (trabada || !e.resultado) { trabadas++; continue }
    const g = e.resultado.ganador
    if (duelo) { uso.ganador = +(g % 2 !== s % 2) }
    filas.push({
      puesto: e.orden.indexOf(g), motivo: e.resultado.motivo, rondas: e.ronda,
      ganador: e.jugadores[g]!.objetivo, objetivos: e.jugadores.map((j) => j.objetivo), uso: { ...uso, ganador: duelo ? uso.ganador : +hizo.has(g) },
    })
  }
  parentPort!.postMessage({ n: equipos ? 22 : n, filas, trabadas } satisfies Salida)
} else {
  const arg = (k: string): string | undefined => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1]
  const partidas = Number(process.argv[2]) || 2000
  const nivel = (arg('nivel') ?? 'picante') as Nivel
  const cfg = process.argv.find((a) => a.startsWith('--cfg='))?.slice(6) ?? ''
  probar(cfg)
  const completo = process.argv.includes('--completo')
  const azar = process.argv.includes('--azar')
  const llano = process.argv.includes('--llano')
  const obras = !process.argv.includes('--sin-obras')
  const duelo = process.argv.includes('--duelo')
  const breve = process.argv.includes('--breve')
  const equipos = process.argv.includes('--equipos'), pactos = !process.argv.includes('--sin-pactos')
  /** Cantidad de jugadores; 22 es 2 contra 2. */
  const DOS = 22
  const cantidades = equipos ? [DOS] : arg('solo') ? [Number(arg('solo'))] : [2, 3, 4, 5, 6, ...(process.argv.includes('--doc') ? [DOS] : [])]
  const hilos = Math.max(1, availableParallelism() - 2)
  const t0 = performance.now()

  const paso = Math.ceil(partidas / hilos)
  const cola: Tanda[] = cantidades.flatMap((n) =>
    Array.from({ length: Math.ceil(partidas / paso) }, (_, i) => ({ n: n === DOS ? 4 : n, equipos: n === DOS, pactos, desde: i * paso, hasta: Math.min(partidas, (i + 1) * paso), nivel, cfg, completo, azar, llano, obras, duelo })))
  const salidas: Salida[] = []
  const trabajar = async (): Promise<void> => {
    for (let t = cola.shift(); t; t = cola.shift())
      salidas.push(await new Promise<Salida>((ok, mal) => {
        const w = new Worker(new URL(import.meta.url), { workerData: t })
        w.once('message', ok)
        w.once('error', mal)
      }))
  }
  await Promise.all(Array.from({ length: hilos }, trabajar))

  const pct = (x: number, decimales = 1): string => `${(x * 100).toFixed(decimales)} %`
  const doc: string[] = []
  const decir = (s = ''): void => { doc.push(s); console.log(s) }
  let todoBien = true
  const meta = (ok: boolean): string => { todoBien &&= ok; return ok ? 'cumple' : '**NO CUMPLE**' }

  for (const cual of cantidades) {
    const dupla = cual === DOS, n = dupla ? 4 : cual
    const mias = salidas.filter((s) => s.n === cual)
    const filas = mias.flatMap((s) => s.filas)
    const trabadas = mias.reduce((s, x) => s + x.trabadas, 0)
    const total = filas.length
    const rondas = filas.map((f) => f.rondas).sort((a, b) => a - b)
    const media = rondas.reduce((s, x) => s + x, 0) / total
    const q = (p: number): number => rondas[Math.floor(p * (total - 1))]!
    const primera = filas.filter((f) => f.rondas === 1).length / total
    const puestos = Array.from({ length: n }, (_, p) => filas.filter((f) => f.puesto === p).length / total)
    const motivos = Map.groupBy(filas, (f) => f.motivo)
    decir(dupla ? `## 2 contra 2 (Dominio conjunto: ${CONFIG.equipos.dominio})` : `## ${n} jugadores`)
    if (duelo) { decir(`Gana alguien que construye: ${pct(filas.filter((f) => f.uso.ganador).length / total)} (parejo: 50 %).`); continue }
    decir()
    decir(`- Partidas: ${total + trabadas}. Sin terminar en 80 rondas: ${trabadas}.`)
    decir(`- Rondas: mediana ${q(0.5)}, promedio ${media.toFixed(1)}, 80 % entre ${q(0.1)} y ${q(0.9)}. Terminan en la ronda 2 o antes: ${pct(filas.filter((f) => f.rondas <= 2).length / total)}; en la primera: ${pct(primera, 2)} (meta < 0,5 %): ${meta(primera < 0.005)}.${n === 2 ? ` Meta 8 a 14: ${meta(q(0.5) >= 8 && q(0.5) <= 14)}.` : ''}`)
    // En equipos, el que arranca tiene los puestos 1 y 3.
    const ventaja = dupla ? puestos[0]! + puestos[2]! - 0.5 : puestos[0]! - 1 / n
    decir(`- Victorias por puesto: ${puestos.map((x) => pct(x)).join(' / ')}. Ventaja del ${dupla ? 'equipo que empieza' : 'primero'}: ${(ventaja * 100).toFixed(1)} puntos (meta < 5): ${meta(ventaja < 0.05)}.`)
    decir(`- Cómo se gana: ${[...motivos].sort((a, b) => b[1].length - a[1].length).map(([m, f]) => `${m} ${pct(f.length / total)}`).join(', ')}.`)
    if (obras) {
      const prom = (k: keyof Uso): string => (filas.reduce((s, f) => s + f.uso[k], 0) / total).toFixed(1), con = (k: keyof Uso): number => filas.filter((f) => f.uso[k] > 0).length / total
      decir(`- Por partida: ${prom('catapulta')} catapultas, ${prom('disparos')} disparos (${prom('alCastillo')} a castillos), ${prom('castillo')} castillos; cambian de manos ${prom('tomadas')} catapultas y caen ${prom('perdidos')} castillos. Hay catapultas en ${pct(con('catapulta'), 0)} de las partidas y castillos en ${pct(con('castillo'), 0)} (meta > 50 %): ${meta(con('catapulta') > 0.5 && con('castillo') > 0.5)}. Quien gana construyó algo en ${pct(con('ganador'), 0)}.`)
    }
    const media1 = (k: keyof Uso): string => (filas.reduce((s, f) => s + f.uso[k], 0) / total).toFixed(1), hubo = (k: keyof Uso): number => filas.filter((f) => f.uso[k] > 0).length / total
    if (dupla) decir(`- Entre compañeros, por partida: ${media1('tropasDadas')} pases de tropas y ${media1('cartasDadas')} cartas. Hay pases en ${pct(hubo('tropasDadas'), 0)} de las partidas y cartas en ${pct(hubo('cartasDadas'), 0)} (meta > 50 %): ${meta(hubo('tropasDadas') > 0.5 && hubo('cartasDadas') > 0.5)}.`)
    else if (n >= CONFIG.pactos.jugadoresMin && pactos) decir(`- Pactos por partida: ${media1('pactos')} firmados y ${media1('rotos')} rotos. Hay alguno en ${pct(hubo('pactos'), 0)} de las partidas (meta > 50 %): ${meta(hubo('pactos') > 0.5)}.`)
    decir()
    if (dupla) continue
    const tasas = IDS_OBJETIVOS.map((id) => {
      const asignado = filas.reduce((s, f) => s + (f.objetivos.includes(id) ? 1 : 0), 0)
      return { id, tasa: filas.filter((f) => f.motivo === 'objetivo' && f.ganador === id).length / asignado }
    })
    const prom = tasas.reduce((s, x) => s + x.tasa, 0) / tasas.length
    const max = Math.max(...tasas.map((x) => x.tasa))
    decir(`Objetivos: promedio ${pct(prom)}, máximo ${(max / prom).toFixed(2)} veces el promedio (meta < 2): ${meta(max <= 2 * prom)}.`)
    decir()
    if (breve) {
      decir(tasas.sort((a, b) => b.tasa - a.tasa).map((x) => `${x.id} ${(x.tasa / prom).toFixed(2)}`).join(', '))
      continue
    }
    decir('| Objetivo | Condición | Gana cuando toca | vs. promedio |')
    decir('|---|---|---|---|')
    for (const x of tasas.sort((a, b) => b.tasa - a.tasa)) {
      const o = objetivo(x.id, n)
      decir(`| ${o.titulo} | ${textoObjetivo(o)} | ${pct(x.tasa)} | ${(x.tasa / prom).toFixed(2)} |`)
    }
    decir()
  }
  const seg = ((performance.now() - t0) / 1000).toFixed(1)
  console.log(`${seg} s con ${hilos} hilos. ${todoBien ? 'Todas las metas cumplidas.' : 'Hay metas sin cumplir.'}`)
  if (process.argv.includes('--doc')) {
    const intro = [
      '# Balance', '',
      `Generado con \`npm run simular -- ${partidas} --doc\`. No editar a mano.`, '',
      `${partidas} partidas por cantidad de jugadores, todas entre bots de nivel "${nivel}" que solo ven lo que vería una persona en su lugar. ${completo ? 'Con tácticas y comandante' : 'Opciones de fábrica: sin tácticas ni comandante'}, ${llano ? 'sin' : 'con'} condiciones del terreno, ${obras ? 'con' : 'sin'} catapultas y castillos, ${pactos ? 'con' : 'sin'} pactos desde cuatro jugadores. Semillas fijas: el resultado se puede repetir.`, '',
      `Compensación por jugar después: ${Object.entries(CONFIG.compensacionPorPuesto).map(([n, c]) => `${c} (${n} jug.)`).join(', ')} tropas por puesto. "Gana cuando toca" es la proporción de partidas ganadas *por cumplir ese objetivo* entre las partidas en las que alguien lo tuvo.`, '',
    ]
    writeFileSync(new URL('../../../docs/balance.md', import.meta.url), [...intro, ...doc].join('\n'))
  }
  if (!todoBien) process.exitCode = 1
}
