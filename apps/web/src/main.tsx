import '@fontsource-variable/piazzolla/index.css'
import '@fontsource-variable/piazzolla/wght-italic.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import '@fontsource/alegreya-sans/latin-800.css'
import './estilos.css'
import './animacion/escena.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { pergamino } from './mapa/texturas.ts'

document.documentElement.style.setProperty('--grano', `url(${pergamino()})`)
createRoot(document.getElementById('app')!).render(<StrictMode><App demo={location.pathname.replace(/\/$/, '') === '/demo-combate'} /></StrictMode>)
