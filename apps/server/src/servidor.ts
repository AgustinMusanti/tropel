/** Colyseus y la web ya compilada en un mismo puerto, así que para publicarlo alcanza con este proceso. */
import { matchMaker, Server } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { createReadStream, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { Registro, salaDe, SalaVieja } from './colyseus.ts'
import { Deposito } from './guardado.ts'
import { SALA } from './protocolo.ts'
import { ipDeLaRed } from './red.ts'

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.json': 'application/json',
}
export interface Configuracion {
  puerto: number
  host: string
  /** Dónde se guardan las salas. */
  datos: string
  /** Carpeta de la web compilada; null si la sirve otro (Vercel, por ejemplo). */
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
export interface Servidor { puerto: number; salas: Registro; cerrar: () => Promise<void> }
const LATIDO = 5000, TOPE = 40, VIEJA = 'sala_vieja'
// Se entra solo con el código: nadie cae en una sala ajena pidiendo "cualquiera".
matchMaker.controller.exposedMethods = ['create', 'joinById']
// Una sala que no existe es un 404: el 522 de fábrica lo pisan los intermediarios como Cloudflare.
matchMaker.controller.standardHttpStatus = true

function servirWeb(web: string | null) {
  const raiz = web && resolve(web)
  return (pedido: IncomingMessage, respuesta: ServerResponse): void => {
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
  }
}

/** Uno solo por proceso: las salas de Colyseus son globales. */
export async function levantar(c: Configuracion): Promise<Servidor> {
  let puerto = c.puerto
  const deposito = new Deposito(c.datos)
  const salas = new Registro(deposito, {
    direccion: async () => c.direccion ?? `http://${await ipDeLaRed()}:${c.puertoWeb ?? puerto}`,
    ritmo: c.ritmo ?? 1, ...(c.gracia !== undefined && { gracia: c.gracia }), ...(c.segundo !== undefined && { segundo: c.segundo }),
  }, c.tope ?? TOPE)
  const http = createServer(), enchufes = new Set<Socket>()
  http.on('connection', (s) => { enchufes.add(s); s.on('close', () => enchufes.delete(s)) })
  const colyseus = new Server({
    greet: false, gracefullyShutdown: false,
    // Un rechazo ("Ese color ya lo tiene…") es cosa de todos los días: se le muestra a la persona, no a la consola. El puerto ocupado lo cuenta quien llama.
    logger: { debug: () => undefined, info: () => undefined, warn: (x: unknown) => { if (!String(x).startsWith('ServerError')) console.warn(x) }, error: (x: unknown) => { if (!String(x).includes('EADDRINUSE')) console.error(x) } },
    // Un celular bloqueado o sin wifi no avisa que se va: si no contesta un latido, se lo da por desconectado.
    transport: new WebSocketTransport({ server: http, maxPayload: 4096, pingInterval: LATIDO, pingMaxRetries: 1 }),
    express: (app) => { app.disable('x-powered-by'); app.use(servirWeb(c.web)) },
  })
  colyseus.define(SALA, salaDe(salas))
  colyseus.define(VIEJA, SalaVieja)
  // Las guardadas se abren antes de atender a nadie: al reconectar, cada uno encuentra la suya.
  await matchMaker.onReady
  for (const codigo of [...salas.porAbrir.keys()]) await matchMaker.createRoom(SALA, { codigo })
  for (const codigo of deposito.viejas) await matchMaker.createRoom(VIEJA, { codigo })
  // Colyseus no avisa si el puerto está ocupado: se escucha el error acá.
  await new Promise<void>((ok, mal) => { http.once('error', mal); colyseus.listen(c.puerto, c.host).then(ok, mal) })
  puerto = (http.address() as AddressInfo).port
  return {
    puerto, salas,
    cerrar: async () => {
      const cerro = new Promise((ok) => http.once('close', ok))
      await colyseus.gracefullyShutdown(false)
      for (const s of enchufes) s.destroy()
      await cerro
    },
  }
}
