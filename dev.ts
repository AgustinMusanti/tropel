/**
 * `npm run dev`: compila la web, levanta el juego con sus salas y dice qué dirección abrir desde el celular.
 * Es un solo proceso y un solo puerto (5173 o PORT), igual que publicado. No se actualiza al tocar el código:
 * cortaría una partida en juego. Para programar, además: `npm run dev -w @vendaval/web -- --port 5180`.
 */
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { direcciones, ipDeLaRed } from '@vendaval/server/red'
import { levantar } from './apps/server/src/servidor.ts'

const puerto = Number(process.env.PORT ?? 5173), web = process.env.VENDAVAL_WEB ?? fileURLToPath(new URL('apps/web/dist', import.meta.url))
try {
  await build({ root: fileURLToPath(new URL('apps/web', import.meta.url)), logLevel: 'warn', mode: process.env.VENDAVAL_MODO ?? 'production', build: { outDir: web, emptyOutDir: true } })
  await levantar({ puerto, host: '0.0.0.0', web, datos: process.env.VENDAVAL_DATOS ?? join(homedir(), '.vendaval', 'salas'), ritmo: Number(process.env.VENDAVAL_RITMO ?? 1), segundo: Number(process.env.VENDAVAL_SEGUNDO ?? 1000) })
} catch (err) {
  console.error((err as NodeJS.ErrnoException).code === 'EADDRINUSE' ? `El puerto ${puerto} ya está en uso: seguramente Vendaval ya está abierto en otra ventana.` : err)
  process.exit(1)
}
const ip = await ipDeLaRed(), otras = direcciones().filter((x) => x !== ip)
console.log(`
  Vendaval está andando.

  En esta compu:   http://localhost:${puerto}
  En el celular:   http://${ip}:${puerto}   (con la misma wifi)
${otras.length ? `                   Si no abre, probá: ${otras.map((x) => `http://${x}:${puerto}`).join('  ')}\n` : ''}
  ¿El celular no entra? Es el firewall de Windows: permití "Node.js" solo en redes privadas.
  Para cerrar: Ctrl + C.
`)
