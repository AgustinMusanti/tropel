import type { Evento, Territorio } from '@vendaval/engine'

export type Mesa = Record<string, Territorio>
/** Lleva a la mesa lo que contó un evento. Así las fichas cambian justo cuando se ve pasar. */
export function mostrar(mesa: Mesa, ev: Evento): Mesa {
  const mas = (id: string, n: number, dueno?: number): Mesa => {
    const t = mesa[id]!
    return { ...mesa, [id]: { ...t, tropas: t.tropas + n, dueno: dueno ?? t.dueno } }
  }
  switch (ev.tipo) {
    case 'tropas_ubicadas': return mas(ev.territorio, ev.cantidad)
    case 'dados_tirados':
      mesa = mas(ev.desde, -ev.bajasAtaque)
      return mas(ev.hacia, -ev.bajasDefensa)
    case 'territorio_conquistado':
      mesa = mas(ev.desde, -1)
      return { ...mesa, [ev.hacia]: { dueno: ev.jugador, tropas: 1, niebla: false, muralla: false } }
    case 'tropas_movidas':
      mesa = mas(ev.desde, -ev.tropas)
      return mas(ev.hacia, ev.tropas)
    case 'tactica_jugada':
      if (!ev.territorio || !ev.tropas) return mesa
      return mas(ev.territorio, ev.tactica === 'sabotaje' ? -ev.tropas : ev.tropas)
    default: return mesa
  }
}
