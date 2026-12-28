/** Cada sala es un archivo. Se escribe antes de avisarle a nadie: si el servidor se corta, nadie vio algo que no quedó guardado. */
import { seActualiza, type Casa, type Control, type Estado, type Estilo, type Evento, type Opciones } from '@vendaval/engine'
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export interface LugarGuardado { nombre: string; casa: Casa; control: Control; llave: string | null; suplente: boolean; /** En las salas de antes no estaba. */ equipo?: number; estilo?: Estilo | null }
export interface SalaGuardada {
  v: 1
  codigo: string
  tocada: number
  lugares: LugarGuardado[]
  opciones: Opciones
  n: number
  estado: Estado | null
  eventos: Evento[]
  /** Lo que le quedaba al turno, en milisegundos. */
  reloj?: { clave: string; resta: number } | null
}
const VENCE = 7 * 24 * 3600_000

export class Deposito {
  private readonly carpeta: string
  /** Salas de antes de un cambio de mapa o de reglas: no se pueden seguir, pero se le avisa a quien vuelva. */
  readonly viejas = new Set<string>()
  constructor(carpeta: string) {
    this.carpeta = carpeta
    mkdirSync(carpeta, { recursive: true })
  }
  private archivo(codigo: string): string { return join(this.carpeta, `${codigo}.json`) }
  guardar(s: SalaGuardada): void {
    const final = this.archivo(s.codigo), previo = `${final}.nuevo`
    writeFileSync(previo, JSON.stringify(s))
    // En Windows un antivirus puede tener el archivo tomado un instante.
    for (let i = 0; ; i++) try { return renameSync(previo, final) } catch (err) { if (i === 20) throw err; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10) }
  }
  borrar(codigo: string): void { rmSync(this.archivo(codigo), { force: true }) }
  /** Las salas que siguen vivas. Las de hace más de una semana se borran. */
  leer(): SalaGuardada[] {
    return readdirSync(this.carpeta).filter((f) => /^[A-Z]{4}\.json$/.test(f)).flatMap((f) => {
      try {
        const s = JSON.parse(readFileSync(join(this.carpeta, f), 'utf8')) as SalaGuardada
        if (s.v !== 1 || !Array.isArray(s.lugares) || typeof s.tocada !== 'number') return []
        if (Date.now() - s.tocada > VENCE) { this.borrar(s.codigo); return [] }
        if (s.estado && !seActualiza(s.estado.version)) { this.viejas.add(s.codigo); return [] }
        return [s]
      } catch { console.error(`No pude leer la sala ${f}: la dejo como está.`); return [] }
    })
  }
}
