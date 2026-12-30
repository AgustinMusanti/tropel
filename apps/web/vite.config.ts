import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Al programar, las salas las atiende `npm run dev` de la raíz, en su puerto. Compilada, la web usa su misma dirección o `VITE_SERVIDOR`.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  server: { port: 5173 },
  define: { __PUERTO_SALAS__: JSON.stringify(command === 'serve' ? process.env.PUERTO_SALAS ?? '5173' : '') },
}))
