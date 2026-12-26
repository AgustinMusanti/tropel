/**
 * El servidor del juego. Variables, todas opcionales:
 *   PORT              puerto (5174)
 *   HOST              en qué placa escucha (0.0.0.0)
 *   VENDAVAL_DATOS    carpeta de las salas (~/.vendaval/salas)
 *   VENDAVAL_WEB      carpeta de la web compilada (apps/web/dist); vacía: no la sirve
 *   VENDAVAL_URL      dirección pública, si está publicado
 *   VENDAVAL_PUERTO_WEB, VENDAVAL_RITMO, VENDAVAL_SEGUNDO: los usan `npm run dev` y las pruebas
 */
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { levantar } from './servidor.ts'

const e = process.env, web = e.VENDAVAL_WEB ?? fileURLToPath(new URL('../../web/dist', import.meta.url))
const s = await levantar({
  puerto: Number(e.PORT ?? 5174), host: e.HOST ?? '0.0.0.0', datos: e.VENDAVAL_DATOS ?? join(homedir(), '.vendaval', 'salas'), web: web ? resolve(web) : null,
  direccion: e.VENDAVAL_URL?.replace(/\/$/, ''), puertoWeb: e.VENDAVAL_PUERTO_WEB ? Number(e.VENDAVAL_PUERTO_WEB) : undefined, ritmo: e.VENDAVAL_RITMO ? Number(e.VENDAVAL_RITMO) : 1,
  ...(e.VENDAVAL_SEGUNDO && { segundo: Number(e.VENDAVAL_SEGUNDO) }),
})
console.log(`Salas listas en el puerto ${s.puerto}.`)
for (const x of ['SIGINT', 'SIGTERM'] as const) process.on(x, () => void s.cerrar().then(() => process.exit(0)))
