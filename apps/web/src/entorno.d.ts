/** Lo reemplaza Vite (`vite.config.ts`): el puerto de las salas al programar, o vacío. */
declare const __PUERTO_SALAS__: string
interface ImportMetaEnv {
  /** Dirección del servidor de juego, si la web se publica aparte. */
  readonly VITE_SERVIDOR?: string
}
