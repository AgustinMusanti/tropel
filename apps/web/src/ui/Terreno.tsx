import { CONFIG, INFO_TERRENO, type Terreno } from '@vendaval/engine'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icono } from '../iconos.tsx'

const cuando = (ronda: number): string => `Ronda ${ronda + 1}`

/** Placa de hierro con la condición de esta ronda y la que viene. Al tocarla explica las dos. */
export function PlacaTerreno({ terreno, pronostico, ronda }: { terreno: Terreno; pronostico: Terreno; ronda: number }): ReactNode {
  const [abierta, setAbierta] = useState(false), caja = useRef<HTMLDivElement>(null)
  const hoy = INFO_TERRENO[terreno], luego = INFO_TERRENO[pronostico]
  useEffect(() => { setAbierta(false) }, [ronda])
  useEffect(() => {
    if (!abierta) return
    // Se cierra con cualquier toque afuera, sin comérselo: ese toque también juega.
    const afuera = (ev: Event): void => { if (!caja.current?.contains(ev.target as Node)) setAbierta(false) }
    const tecla = (ev: KeyboardEvent): void => { if (ev.key === 'Escape') setAbierta(false) }
    document.addEventListener('pointerdown', afuera, true)
    document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('pointerdown', afuera, true); document.removeEventListener('keydown', tecla) }
  }, [abierta])
  return (
    <div className="terreno" ref={caja}>
      <button type="button" className="placa-terreno" aria-expanded={abierta} aria-label={`Terreno: ${hoy.nombre}. ${cuando(ronda)}: ${luego.nombre}.`} onClick={() => setAbierta(!abierta)}>
        <Icono de={terreno} className="icono hoy" />
        <span className="cual-terreno"><b>{hoy.corto}</b><small>Luego: {luego.corto}</small></span>
        <span className="luego"><Icono de="flecha" /><Icono de={pronostico} /></span>
      </button>
      <div role="status">{abierta && <div className="papel explica"><p>{hoy.texto}</p><p className="viene">{cuando(ronda)}. {luego.texto}</p></div>}</div>
    </div>
  )
}
/** Lo que pesa el terreno en este ataque, en pocas palabras: "+1 por nieve". null si no cambia nada. */
export function pesoDelTerreno(c: { nieve: boolean; freno: Exclude<Terreno, 'despejado' | 'nieve' | 'cosecha'> | null }, tropas: number): string | null {
  if (c.nieve) return INFO_TERRENO.nieve.breve
  return c.freno && tropas - 1 > CONFIG.terreno.dadosFrenado ? INFO_TERRENO[c.freno].breve : null
}
