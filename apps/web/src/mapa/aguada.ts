/** Mancha de aguada: una textura chica que se repite sin costura. Se calcula una vez; no hay archivos de imagen. */
let cache: string | undefined
export function texturaAguada(): string {
  if (cache) return cache
  const N = 512
  const lienzo = document.createElement('canvas')
  lienzo.width = lienzo.height = N
  const ctx = lienzo.getContext('2d')
  if (!ctx) return ''
  const h = (x: number, y: number, s: number): number => {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 40503)
    n = Math.imul(n ^ (n >>> 13), 1274126177)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
  }
  /** Ruido con período `p` celdas, para que los bordes coincidan. */
  const ruido = (x: number, y: number, p: number): number => {
    const u = (x / N) * p, v = (y / N) * p
    const i = Math.floor(u), j = Math.floor(v)
    const s = (t: number): number => t * t * (3 - 2 * t)
    const a = s(u - i), b = s(v - j)
    const q = (m: number, n: number): number => h(m % p, n % p, p)
    return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b
  }
  const img = ctx.createImageData(N, N)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const v = ruido(x, y, 5) * 0.5 + ruido(x, y, 13) * 0.32 + ruido(x, y, 37) * 0.18
      const claro = v > 0.5
      const k = (y * N + x) * 4
      const c = claro ? [255, 252, 236] : [16, 40, 47]
      img.data[k] = c[0]!; img.data[k + 1] = c[1]!; img.data[k + 2] = c[2]!
      img.data[k + 3] = Math.min(255, Math.abs(v - 0.5) * 2 * (claro ? 210 : 150))
    }
  ctx.putImageData(img, 0, 0)
  return (cache = lienzo.toDataURL())
}
