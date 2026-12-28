import { NEUTRAL, type Evento, type Territorio } from '@vendaval/engine'

export type Mesa = Record<string, Territorio>
/** Lleva a la mesa lo que contó un evento. Así las fichas cambian justo cuando se ve pasar. */
export function mostrar(mesa: Mesa, ev: Evento): Mesa {
  const mas = (id: string, n: number, dueno?: number): Mesa => {
    const t = mesa[id]!
    return { ...mesa, [id]: { ...t, tropas: t.tropas + n, dueno: dueno ?? t.dueno } }
  }
  switch (ev.tipo) {
    case 'pais_elegido': return mas(ev.territorio, 1, ev.jugador)
    case 'eleccion_deshecha': return mas(ev.territorio, -1, NEUTRAL)
    case 'neutrales_ubicados': return ev.territorios.reduce((m, id) => ({ ...m, [id]: { ...m[id]!, tropas: ev.tropas } }), mesa)
    case 'tropas_ubicadas': return mas(ev.territorio, ev.cantidad)
    case 'bono_pais_usado': return mas(ev.territorio, ev.tropas)
    case 'dados_tirados':
      mesa = mas(ev.desde, -ev.bajasAtaque)
      return mas(ev.hacia, -ev.bajasDefensa)
    case 'territorio_conquistado':
      mesa = mas(ev.desde, -1)
      return { ...mesa, [ev.hacia]: { dueno: ev.jugador, tropas: 1, niebla: false, muralla: false, catapulta: ev.catapulta === 'tomada', castillo: false } }
    case 'obra_construida':
      mesa = mas(ev.territorio, -ev.costo)
      return { ...mesa, [ev.territorio]: { ...mesa[ev.territorio]!, [ev.obra]: true } }
    case 'catapulta_disparada':
      mesa = mas(ev.hacia, -ev.tropas)
      return ev.blanco === 'castillo' ? { ...mesa, [ev.hacia]: { ...mesa[ev.hacia]!, castillo: false } } : mesa
    case 'tropas_movidas':
      mesa = mas(ev.desde, -ev.tropas)
      return mas(ev.hacia, ev.tropas)
    case 'tactica_jugada':
      if (ev.territorio && (ev.tactica === 'niebla' || ev.tactica === 'muralla')) return { ...mesa, [ev.territorio]: { ...mesa[ev.territorio]!, [ev.tactica]: true } }
      if (!ev.territorio || !ev.tropas) return mesa
      return mas(ev.territorio, ev.tactica === 'sabotaje' ? -ev.tropas : ev.tropas)
    // Niebla y muralla duran hasta el próximo turno de su dueño.
    case 'turno_iniciado': return Object.fromEntries(Object.entries(mesa).map(([id, t]) => [id, t.dueno === ev.jugador && (t.niebla || t.muralla) ? { ...t, niebla: false, muralla: false } : t]))
    default: return mesa
  }
}
