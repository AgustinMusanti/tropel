/** HTTP y WebSocket. Sirve también la web ya compilada, así que para publicarlo alcanza con este proceso. */
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { WebSocketServer, type WebSocket } from 'ws'
import { Deposito } from './guardado.ts'
import { ipDeLaRed } from './red.ts'
import { Salas } from './salas.ts'

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.json': 'application/json',
}
export interface Configuracion {
  puerto: number
  host: string
  /** Dónde se guardan las salas. */
  datos: string
  /** Carpeta de la web compilada; null si la sirve otro proceso. */
  web: string | null
  /** La dirección pública, si está publicado. Si no, se arma con la IP de la red. */
  direccion?: string | undefined
  /** En qué puerto se abre la web, si no es el mismo. */
  puertoWeb?: number | undefined
  ritmo?: number
  gracia?: number
  /** Milisegundos que dura un segundo del reloj, para las pruebas. */
  segundo?: number
  /** Mensajes por segundo que se le aceptan a cada dispositivo antes de cortarle. Una persona no pasa de unos pocos. */
  tope?: number
}
export interface Servidor { puerto: number; salas: Salas; cerrar: () => Promise<void> }
const LATIDO = 5000, TOPE = 40

export async function levantar(c: Configuracion): Promise<Servidor> {
  let puerto = c.puerto
  const salas = new Salas(new Deposito(c.datos), {
    direccion: async () => c.direccion ?? `http://${await ipDeLaRed()}:${c.puertoWeb ?? puerto}`,
    ritmo: c.ritmo ?? 1, ...(c.gracia !== undefined && { gracia: c.gracia }), ...(c.segundo !== undefined && { segundo: c.segundo }),
  })
  const http = createServer((pedido, respuesta) => {
    const raiz = c.web && resolve(c.web)
    if (!raiz || (pedido.method !== 'GET' && pedido.method !== 'HEAD')) { respuesta.writeHead(404).end(); return }
    let ruta: string
    try { ruta = normalize(decodeURIComponent(new URL(pedido.url ?? '/', 'http://x').pathname)) } catch { respuesta.writeHead(400).end(); return }
    const esArchivo = (f: string): boolean => { try { return f.startsWith(raiz + sep) && statSync(f).isFile() } catch { return false } }
    // Cualquier otra dirección es una pantalla de la web.
    const pedida = join(raiz, ruta), archivo = esArchivo(pedida) ? pedida : join(raiz, 'index.html')
    if (!esArchivo(archivo)) { respuesta.writeHead(404).end(); return }
    respuesta.writeHead(200, {
      'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff',
      'cache-control': archivo.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
    })
    if (pedido.method === 'HEAD') respuesta.end()
    else createReadStream(archivo).on('error', () => respuesta.destroy()).pipe(respuesta)
  })
  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 4096 })
  const vivos = new WeakSet<WebSocket>()
  wss.on('connection', (ws) => {
    const d = { mandar: (texto: string): void => { if (ws.readyState === ws.OPEN) ws.send(texto) } }
    let cuantos = 0, segundo = 0
    vivos.add(ws)
    ws.on('pong', () => vivos.add(ws))
    ws.on('message', (datos) => {
      vivos.add(ws)
      const ahora = Math.floor(Date.now() / 1000)
      if (ahora !== segundo) { segundo = ahora; cuantos = 0 }
      if (++cuantos > (c.tope ?? TOPE)) return ws.terminate()
      salas.recibir(d, String(datos))
    })
    ws.on('error', () => ws.terminate())
    ws.on('close', () => salas.seFue(d))
  })
  // Un celular bloqueado o sin wifi no avisa que se va: si no contesta, se lo da por desconectado.
  const latido = setInterval(() => {
    for (const ws of wss.clients) {
      if (!vivos.has(ws)) { ws.terminate(); continue }
      vivos.delete(ws)
      ws.ping()
    }
  }, LATIDO)
  await new Promise<void>((ok, mal) => { http.once('error', mal); http.listen(c.puerto, c.host, ok) })
  puerto = (http.address() as AddressInfo).port
  return {
    puerto, salas,
    cerrar: async () => {
      clearInterval(latido)
      salas.cerrar()
      for (const ws of wss.clients) ws.terminate()
      wss.close()
      await new Promise((ok) => http.close(ok))
    },
  }
}
