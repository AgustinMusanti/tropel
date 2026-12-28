/** Texturas que se repiten sin costura. Se calculan una vez; no hay archivos de imagen. */
const h = (x: number, y: number, s: number): number => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 40503)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
/** Ruido con período `p` celdas, para que los bordes coincidan. */
export function ruido(x: number, y: number, p: number): number {
  const i = Math.floor(x * p), j = Math.floor(y * p)
  const s = (t: number): number => t * t * (3 - 2 * t)
  const a = s(x * p - i), b = s(y * p - j)
  const q = (m: number, n: number): number => h(m % p, n % p, p)
  return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b
}
function textura(lado: number, pinta: (x: number, y: number, i: number, j: number) => [number, number, number, number]): string {
  const lienzo = document.createElement('canvas')
  lienzo.width = lienzo.height = lado
  const ctx = lienzo.getContext('2d')
  if (!ctx) return ''
  const img = ctx.createImageData(lado, lado)
  for (let j = 0; j < lado; j++) for (let i = 0; i < lado; i++) img.data.set(pinta(i / lado, j / lado, i, j), (j * lado + i) * 4)
  ctx.putImageData(img, 0, 0)
  return lienzo.toDataURL()
}
const unaVez = (f: () => string): (() => string) => { let v: string | undefined; return () => (v ??= f()) }

/** Lavado de acuarela: el pigmento se junta en unas partes y se aclara en otras. */
export const acuarela = unaVez(() => textura(384, (x, y) => {
  const v = ruido(x, y, 4) * 0.62 + ruido(x, y, 9) * 0.3 + ruido(x, y, 19) * 0.08 - 0.5
  return v > 0 ? [255, 248, 226, Math.min(120, v * 330)] : [92, 56, 26, Math.min(60, -v * 120)]
}))
/** Pergamino: grano fino y manchas apenas visibles. */
export const pergamino = unaVez(() => textura(512, (x, y, i, j) => {
  const grano = h(i, j, 7) - 0.5, mancha = Math.max(0, ruido(x, y, 5) * 0.6 + ruido(x, y, 13) * 0.4 - 0.56)
  const fibra = ruido(x, y, 128) - 0.5
  const v = grano * 20 + fibra * 14 + mancha * 42
  return v > 0 ? [112, 74, 36, v] : [255, 250, 232, -v * 1.6]
}))
/** Grano del mapa: más marcado que el de los paneles, con fibras acostadas y algún punto oscuro. */
export const grano = unaVez(() => textura(512, (x, y, i, j) => {
  const fibra = ruido(x, y * 4, 96) - 0.5, poro = h(i, j, 23) > 0.9965 ? 34 : 0
  const v = (h(i, j, 11) - 0.5) * 34 + fibra * 30 + (ruido(x, y, 11) - 0.5) * 26 + poro
  return v > 0 ? [96, 62, 28, v] : [255, 247, 222, -v * 1.7]
}))
