/**
 * Lo único que puede salir del servidor hacia un jugador.
 * Se arma campo por campo a propósito: si mañana el estado suma un secreto, no se filtra solo.
 */
import { sonCompaneros } from './alianzas.ts'
import type { Estado, Evento, Vista } from './tipos.ts'

/** `juntos`: los compañeros se ven las cartas. Falso cuando comparten el dispositivo. */
export function vistaPara(e: Estado, yo: number | null, juntos = true): Vista {
  const ve = (j: number): boolean => j === yo || (juntos && yo !== null && sonCompaneros(e, yo, j))
  const fin = e.fase === 'fin'
  const activo = e.orden[e.puesto]
  return {
    version: e.version, yo, opciones: e.opciones, territorios: e.territorios, orden: e.orden, puesto: e.puesto,
    ronda: e.ronda, fase: e.fase, vuelta: e.vuelta, ultimaEleccion: e.ultimaEleccion, terreno: e.terreno, pronostico: e.pronostico, canjes: e.canjes, pactos: e.pactos,
    resultado: e.resultado, resumen: e.resumen, cartasEnMazo: e.mazo.length,
    turno: {
      conquistas: e.turno.conquistas, tacticaJugada: e.turno.tacticaJugada, reagrupesRestantes: e.turno.reagrupesRestantes,
      pasoSecreto: e.turno.pasoSecreto, moralAlta: e.turno.moralAlta, relanceUsado: e.turno.relanceUsado, disparos: e.turno.disparos, cartaDada: e.turno.cartaDada,
      combate: e.turno.combate, pendiente: e.turno.pendiente,
      espia: yo !== null && yo === activo ? e.turno.espia : null, levantadas: yo !== null && yo === activo ? e.turno.levantadas : [],
    },
    jugadores: e.jugadores.map((j) => ({
      id: j.id, nombre: j.nombre, casa: j.casa, control: j.control, estilo: j.estilo, equipo: j.equipo, vivo: j.vivo, comandante: j.comandante,
      porUbicar: j.porUbicar, reserva: j.reserva, listo: j.listo, deshacer: j.deshacer, cantidadCartas: j.mano.length,
      mano: fin || ve(j.id) ? j.mano : null,
      objetivo: fin || j.id === yo ? j.objetivo || null : null,
    })),
  }
}

/** `ven`: quienes se muestran las cartas entre sí; el equipo entero, o uno solo. */
export function eventosPara(eventos: readonly Evento[], yo: number | null, ven: readonly number[] = yo === null ? [] : [yo]): Evento[] {
  return eventos.flatMap((ev): Evento[] => {
    if (ev.tipo === 'mano_revelada') return ev.jugador === yo ? [ev] : []
    if (ev.tipo === 'carta_levantada') return [ven.includes(ev.jugador) ? ev : { ...ev, carta: null }]
    if (ev.tipo === 'carta_dada') return [ev.para === yo || ven.includes(ev.jugador) ? ev : { ...ev, carta: null }]
    return [ev]
  })
}
