import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Hay partidas enteras y miles de tiradas: con la máquina ocupada, 5 s no alcanzan.
    testTimeout: 30_000,
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/mapa.datos.ts', 'src/tipos.ts', 'src/index.ts'],
      thresholds: { lines: 90, functions: 90, statements: 90, branches: 90 },
    },
  },
})
