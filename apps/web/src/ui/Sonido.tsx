import { useState, type ReactNode } from 'react'
import { despertarSonido, probarSonido, usarSonido } from '../animacion/sonido.ts'
import { Icono } from '../iconos.tsx'
import { usarJuego } from '../juego.ts'

/** El navegador no deja sonar: cualquier toque lo arregla, pero hay que saberlo. */
export function SinSonido(): ReactNode {
  const frenado = usarSonido((s) => s.frenado), ensayo = usarJuego((j) => j.ensayo)
  if (!frenado || ensayo) return null
  return <button type="button" className="papel sin-sonido" onClick={despertarSonido}><Icono de="silencio" />Sin sonido. Tocá para activarlo.</button>
}

const DICE = {
  callado: 'Está todo en silencio: subí la música o los efectos acá arriba.',
  frenado: 'El navegador está bloqueando el sonido. Tocá de nuevo; si sigue igual, cerrá la página y volvé a entrar.',
  salio: '¿Escuchaste tres notas? Si no, subí el volumen multimedia del celular y fijate que no esté conectado a un parlante o auricular.',
} as const
export function ProbarSonido(): ReactNode {
  const [que, setQue] = useState<keyof typeof DICE | null>(null)
  return (
    <>
      <button type="button" className="boton probar" onClick={() => { setQue(null); void probarSonido().then(setQue) }}>Probar sonido</button>
      <p className="aclaracion" role="status">{que && DICE[que]}</p>
    </>
  )
}
