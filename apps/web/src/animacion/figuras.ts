/**
 * Las figuras del combate, dibujadas a mano en SVG: muñequitos de tinta, bote, bandera, dados y polvo.
 * Son texto y no componentes porque el escenario las crea y las tira sin pasar por React.
 * Miden en píxeles de pantalla; los soldados miran a la derecha y tienen los pies abajo, en el centro.
 */
export type Pose = 'quieto' | 'marcha' | 'ataque' | 'golpe' | 'caida' | 'festejo' | 'retirada'

/** El que ataca lleva lanza; el que defiende, escudo. */
export const soldado = (defiende: boolean): string => `
<svg class="muneco${defiende ? ' escudero' : ''}" viewBox="0 0 48 58" width="40" height="48" aria-hidden="true">
  <ellipse class="sombra" cx="21" cy="55" rx="13" ry="2.600"/>
  <g class="cuerpo">
    <path class="pierna atras" d="M18 40v13h-3.500"/><path class="pierna adelante" d="M24 40v13h4"/>
    <path class="saco" d="M12.500 42c-1.500-12 2-19 8.500-19s10 7 8.500 19c-5 2-12 2-17 0z"/>
    <path class="cinto" d="M12.600 36.500c5 1.800 12 1.800 16.800 0"/>
    <circle class="cara" cx="21.500" cy="15" r="7.600"/><path class="ojo" d="M25 14.200v1.600"/>
    <path class="gorra" d="M12.800 13.500C12 5 27 2.500 30.500 11.500l3 1.500c-6 1.500-14 1.500-20.700.5z"/>
    <path class="pluma" d="M17 7.500C14.500 4 11 3 8 4.500c1.500 3.500 5 4.800 9 3z"/>
    ${defiende
      ? '<g class="brazo"><path class="manga" d="M22 29l9 3"/><path class="escudo" d="M27 22.500c5 .8 9 .3 13-1.500 1.500 10-1 17.500-6 21.500-5-3-8-10-7-20z"/><path class="banda" d="M33.500 23.500v18"/></g>'
      : '<g class="brazo"><path class="asta" d="M33 4v45"/><path class="punta" d="M33-3l3.600 8.500h-7.200z"/><path class="manga" d="M22 29l11 3.500"/></g>'}
  </g>
</svg>`

export const bote = `
<svg class="casco" viewBox="0 0 96 78" width="92" height="75" aria-hidden="true">
  <path class="vela" d="M47 6c17 7 23 22 21 41-7-4-14-5-21-5z"/><path class="vela papel" d="M43 13c-9 7-14 17-15 28 5-2 10-2 15-1z"/>
  <path class="palo" d="M45 3v50"/>
  <path class="madera" d="M8 49c25 6 55 6 80-1-3 13-10 21-19 23H28C18 69 11 61 8 49z"/><path class="tabla" d="M15 58c22 5 45 5 65 0"/>
  <path class="espuma" d="M2 73c7-5 12 3 19 0s12 3 19 0 12 3 19 0 12 3 19 0 10 2 15 0"/>
</svg>`

export const bandera = (casa: string | null): string => `
<svg class="bandera" viewBox="0 0 50 62" width="50" height="62" aria-hidden="true">
  <path class="palo" d="M9 60V4"/><path class="tela" d="M10 5c10-5 18 5 35 0-4 8-4 14 0 23-16 5-25-5-35 0z"/>
  ${casa ? `<use href="#emblema-${casa}" x="17" y="7" width="19" height="19"/>` : ''}
</svg>`

const PUNTOS: Record<number, [number, number][]> = {
  1: [[16, 16]], 2: [[9.5, 9.5], [22.5, 22.5]], 3: [[8.5, 8.5], [16, 16], [23.5, 23.5]],
  4: [[9.5, 9.5], [22.5, 9.5], [9.5, 22.5], [22.5, 22.5]], 5: [[9, 9], [23, 9], [16, 16], [9, 23], [23, 23]],
  6: [[9.5, 8.5], [22.5, 8.5], [9.5, 16], [22.5, 16], [9.5, 23.5], [22.5, 23.5]],
}
/** Más de 6 es un 6 con su bono. */
export const caraDado = (n: number): string => `
<svg viewBox="0 0 32 32" aria-hidden="true"><path class="taco" d="M5 1.500C12 .6 20 .7 27 1.500c2 .3 3.300 1.500 3.500 3.500.8 7 .7 15 0 22-.3 2-1.500 3.300-3.500 3.500-7 .8-15 .7-22 0C3 30.200 1.700 29 1.500 27c-.8-7-.7-15 0-22C1.800 3 3 1.800 5 1.500z"/>
${PUNTOS[Math.min(6, Math.max(1, n))]!.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.900"/>`).join('')}</svg>${n > 6 ? '<b>+1</b>' : ''}`

export const polvo = `
<svg viewBox="-30 -24 60 48" width="60" height="48" aria-hidden="true"><path d="M-22 8c-7-2-6-12 2-12 0-9 12-12 16-5 4-8 17-6 17 3 9-1 11 11 3 13 1 7-10 10-14 4-5 7-17 6-18-1-3 1-5 0-6-2z"/><path class="rulo" d="M-14 4c1-5 8-5 8 0M4 2c1-6 9-5 9 1"/></svg>`

/** Una racha de viento, dibujada de izquierda a derecha. */
export const racha = `
<svg viewBox="0 0 260 44" width="260" height="44" aria-hidden="true"><path d="M2 27C62 9 118 36 188 20c26-6 43 3 34 12-7 7-19 1-14-7"/><path d="M52 40c40-8 62 3 98-3"/></svg>`
export const almena = `
<svg viewBox="0 0 96 48" width="96" height="48" aria-hidden="true"><path d="M3 46V7h15v11h12V7h15v11h12V7h15v11h6V7h15v39z"/><path class="junta" d="M3 31h90M26 18v13M62 18v13M44 31v15M78 31v15M14 31v15"/></svg>`
export const barril = `
<svg viewBox="0 0 48 62" width="48" height="62" aria-hidden="true"><path class="mecha" d="M24 17c0-9 9-6 9-14"/><path class="madera" d="M9 18c10-4 20-4 30 0 4 13 4 26 0 39-10 4-20 4-30 0-4-13-4-26 0-39z"/><path class="aro" d="M6 29c12 4 24 4 36 0M6 46c12 4 24 4 36 0"/><path class="chispa" d="M33-6l2.500 6 6 1-5 4 1.500 6-5-3.500-5 3.500 1.500-6-5-4 6-1z"/></svg>`
export const ojo = `
<svg viewBox="0 0 120 72" width="120" height="72" aria-hidden="true"><path class="blanco" d="M4 36C32 2 88 2 116 36 88 70 32 70 4 36z"/><circle class="iris" cx="60" cy="36" r="19"/><circle class="pupila" cx="60" cy="36" r="8"/></svg>`
export const galones = `
<svg viewBox="0 0 150 90" width="150" height="90" aria-hidden="true"><path d="M8 6h28l34 39-34 39H8l34-39zM78 6h28l34 39-34 39H78l34-39z"/></svg>`
export const sol = `
<svg viewBox="-90 -90 180 180" width="180" height="180" aria-hidden="true"><path d="${Array.from({ length: 12 }, (_, i) => {
  const p = (r: number, g: number): string => `${(r * Math.cos(g)).toFixed(1)} ${(r * Math.sin(g)).toFixed(1)}`, g = (i * Math.PI) / 6
  return `M${p(44, g - 0.12)}L${p(i % 2 ? 72 : 88, g)}L${p(44, g + 0.12)}z`
}).join('')}"/></svg>`
