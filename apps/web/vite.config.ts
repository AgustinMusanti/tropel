import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Al programar, las salas las atiende `npm run dev` de la raíz, en su puerto.
export default defineConfig({ plugins: [react()], server: { port: 5173, proxy: { '/ws': { target: `http://127.0.0.1:${process.env.PUERTO_SALAS ?? 5173}`, ws: true } } } })
