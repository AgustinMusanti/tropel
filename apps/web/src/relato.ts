import { nombreCorto, CONFIG, equipoDe, INFO_OBRA, INFO_TACTICA, NEUTRAL, INFO_TERRENO, nombre, region, type Evento, type Vista } from '@vendaval/engine'

/** El registro de partida: una línea por hecho. */
export function relatar(eventos: readonly Evento[], v: Vista): string[] {
  const quien = (j: number): string => (j === NEUTRAL ? 'los neutrales' : nombreCorto(v.jugadores[j]!.nombre))
  const lineas: string[] = []
  let a = 0, d = 0
  const caidas = (n: number): string => (n === 1 ? '1 tropa' : `${n} tropas`)
  eventos.forEach((e, i) => {
    switch (e.tipo) {
      case 'pais_elegido': lineas.push(`${quien(e.jugador)} eligió ${nombre(e.territorio)}.`); break
      case 'eleccion_deshecha': lineas.push(`${quien(e.jugador)} cambió de idea con ${nombre(e.territorio)}.`); break
      case 'dados_tirados': {
        if (e.asalto === 1) { a = 0; d = 0 }
        a += e.bajasAtaque
        d += e.bajasDefensa
        const sigue = eventos.slice(i + 1).find((x) => x.tipo === 'dados_tirados' || x.tipo === 'territorio_conquistado')
        const corta = !sigue || (sigue.tipo === 'dados_tirados' && sigue.asalto === 1)
        if (corta && a > d) lineas.push(`${quien(e.atacante)} perdió ${caidas(a)} contra ${d} en ${nombre(e.hacia)}. Pasa.`)
        break
      }
      case 'territorio_conquistado':
        lineas.push(a === 0
          ? `${quien(e.jugador)} entró en ${nombre(e.hacia)} sin despeinarse.`
          : `${quien(e.jugador)} le sacó ${nombre(e.hacia)} a ${quien(e.anterior)}. Costó ${caidas(a)}.`)
        if (e.castillo) lineas.push(`Se derrumbó el castillo de ${nombre(e.hacia)}.`)
        if (e.catapulta) lineas.push(e.catapulta === 'tomada' ? `${quien(e.jugador)} se quedó con la catapulta.` : `La catapulta de ${nombre(e.hacia)} se perdió: ${quien(e.jugador)} ya tiene ${CONFIG.obras.catapulta.porJugador}.`)
        break
      case 'obra_construida': lineas.push(`${quien(e.jugador)} levantó ${e.obra === 'catapulta' ? 'una' : 'un'} ${INFO_OBRA[e.obra].nombre.toLowerCase()} en ${nombre(e.territorio)}.`); break
      case 'catapulta_disparada': lineas.push(e.blanco === 'castillo' ? `La catapulta de ${quien(e.jugador)} derribó el castillo de ${nombre(e.hacia)}.` : `La catapulta de ${quien(e.jugador)} le sacó ${caidas(e.tropas)} a ${nombre(e.hacia)}.`); break
      case 'comandante_cae': lineas.push(`Cayó el comandante de ${quien(e.jugador)} en ${nombre(e.territorio)}.`); break
      case 'region_completada': lineas.push(`${quien(e.jugador)} completó ${region(e.region).nombre}.`); break
      case 'tactica_jugada': lineas.push(e.rival !== undefined ? `${quien(e.jugador)} espió la mano de ${quien(e.rival)}.` : `${quien(e.jugador)} jugó ${INFO_TACTICA[e.tactica].nombre}${e.territorio ? ` en ${nombre(e.territorio)}` : ''}.`); break
      case 'tropas_movidas': if (e.para !== undefined) lineas.push(`${quien(e.jugador)} le pasó ${caidas(e.tropas)} a ${quien(e.para)} en ${nombre(e.hacia)}.`); break
      case 'carta_dada': lineas.push(`${quien(e.jugador)} le dio una carta a ${quien(e.para)}.`); break
      case 'pacto_propuesto': lineas.push(`${quien(e.jugador)} le propuso un pacto a ${quien(e.rival)}.`); break
      case 'pacto_firmado': lineas.push(`${quien(e.jugador)} y ${quien(e.rival)} firmaron un pacto por ${e.rondas} rondas.`); break
      case 'pacto_rechazado': lineas.push(`${quien(e.jugador)} rechazó el pacto con ${quien(e.rival)}.`); break
      case 'pacto_roto': lineas.push(`${quien(e.jugador)} rompió el pacto con ${quien(e.rival)}.`); break
      case 'pacto_terminado': lineas.push(e.motivo === 'sin_respuesta' ? `${quien(e.rival)} no contestó: venció la propuesta de ${quien(e.jugador)}.` : e.motivo === 'cumplido' ? `Se cumplió el pacto entre ${quien(e.jugador)} y ${quien(e.rival)}.` : 'Quedan dos jugadores: se terminan los pactos.'); break
      case 'carta_levantada': lineas.push(`${quien(e.jugador)} levantó una carta.`); break
      case 'bono_pais_usado': lineas.push(`${quien(e.jugador)} usó la carta de ${nombre(e.territorio)}: +${e.tropas} tropas.`); break
      case 'canje_realizado': lineas.push(`${quien(e.jugador)} canjeó tres cartas por ${e.tropas} tropas.`); break
      case 'jugador_eliminado': lineas.push(`${quien(e.jugador)} se quedó sin países. Buen provecho, ${quien(e.por)}.`); break
      case 'partida_terminada': lineas.push(v.opciones.equipos ? `Ganaron ${equipoDe(v, e.ganador).map(quien).join(' y ')}.` : `Ganó ${quien(e.ganador)}.`); break
      case 'tiempo_agotado': lineas.push(`Se terminó el tiempo de ${quien(e.jugador)}.`); break
      case 'terreno_cambio': if (e.ronda > 1) lineas.push(`Ronda ${e.ronda}. ${INFO_TERRENO[e.terreno].texto}`); break
    }
  })
  return lineas
}

/** Lo que suma un castillo, en tres palabras. */
export const PESO_CASTILLO = `+${CONFIG.obras.castillo.dados} dado por castillo`
/** Qué cambió una tirada: "+1 por nieve", "+1 dado por castillo". */
export const climaDeTirada = (t: Pick<Extract<Evento, { tipo: 'dados_tirados' }>, 'nieve' | 'freno' | 'castillo'>): string =>
  [t.nieve ? INFO_TERRENO.nieve.breve : t.freno ? INFO_TERRENO[t.freno].breve : '', t.castillo && PESO_CASTILLO].filter(Boolean).join(' · ')

/** "Agus pierde 1, Valen pierde 1": el resultado de una tirada en una línea. */
export function resumenTirada(t: Pick<Extract<Evento, { tipo: 'dados_tirados' }>, 'atacante' | 'defensor' | 'bajasAtaque' | 'bajasDefensa'>, nombreDe: (j: number) => string): string {
  const una = (j: number, n: number): string => (n === 0 ? '' : j === NEUTRAL ? `los neutrales pierden ${n}` : `${nombreDe(j)} pierde ${n}`)
  const s = [una(t.atacante, t.bajasAtaque), una(t.defensor, t.bajasDefensa)].filter(Boolean).join(', ')
  return s[0]!.toUpperCase() + s.slice(1)
}
