import '@fontsource-variable/piazzolla/index.css'
import '@fontsource-variable/piazzolla/wght-italic.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import '@fontsource/alegreya-sans/latin-800.css'
import './estilos.css'
import './tablero/tablero.css'
import './animacion/escena.css'
import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { Rescate } from './ui/Rescate.tsx'
import { pergamino } from './mapa/texturas.ts'
import { encenderReloj } from './reloj.ts'
import { vestir } from './tablero/ornamentos.ts'

document.documentElement.style.setProperty('--grano', `url(${pergamino()})`)
vestir(document.documentElement)

encenderReloj()
// Las páginas de prueba se cargan aparte: no pesan en el juego.
const ruta = location.pathname.replace(/\/$/, '')
let barra: ReactNode
if (ruta === '/demo-combate') {
  const { BarraDemo } = await import('./DemoCombate.tsx')
  barra = <BarraDemo />
} else if (ruta === '/demo-mesa') {
  const [{ escenaDeMuestra }, { ponerEscena }] = await Promise.all([import('./demo.ts'), import('./juego.ts')])
  const e = escenaDeMuestra()
  ponerEscena(e.estado, e.desde, e.hacia, e.eventos)
} else {
  const { arrancar } = await import('./sala.ts')
  arrancar()
}
// Las partidas de prueba miran el estado de cada pantalla; en la versión normal esto no existe.
if (import.meta.env.MODE === 'prueba') Object.assign(window, { vendaval: await import('./juego.ts') })
createRoot(document.getElementById('app')!).render(<StrictMode><Rescate><App barra={barra} /></Rescate></StrictMode>)
