/** Se ejecuta en la página: busca paneles fuera de pantalla, encimados, con texto cortado o botones chicos. */
export function revisar(): string[] {
  const fallas: string[] = []
  const paneles = [...document.querySelectorAll<HTMLElement>('.franja,.jugadores,.terreno,.ajustes,.panel-accion,.barra-demo,.lupa,.espiar,.usar,.propias,.sin-sonido,.ausentes .papel')]
    .filter((e) => e.getClientRects().length > 0)
  const cajas = paneles.map((e) => [e.className, e.getBoundingClientRect(), e] as const)
  for (const e of document.querySelectorAll<HTMLElement>('.hoja-inicio,.cartel,.ventana')) {
    const r = e.getBoundingClientRect()
    // Hacia abajo se puede desplazar; con el juego girado, abajo es un costado de la pantalla.
    if (document.querySelector('.marco[data-girado=true]') ? r.top < 0 || r.bottom > innerHeight : r.left < 0 || r.right > innerWidth) fallas.push(`${e.className} sale de costado`)
    for (const x of [e, ...e.querySelectorAll<HTMLElement>('*')]) if (x.getClientRects().length && x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline') fallas.push(`texto cortado en ${x.className || x.tagName}: ${x.textContent?.slice(0, 30)}`)
  }
  for (const [n, r] of cajas) if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) fallas.push(`${n} sale de la pantalla`)
  cajas.forEach(([n, a, e], i) => cajas.slice(i + 1).forEach(([m, b, o]) => {
    if (e.contains(o) || o.contains(e)) return
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) fallas.push(`${n} se encima con ${m}`)
  }))
  for (const p of paneles) for (const e of [p, ...p.querySelectorAll<HTMLElement>('*')])
    if (e instanceof HTMLElement && !e.closest('.registro') && !e.closest('.solo-lector') && e.getClientRects().length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') fallas.push(`texto cortado en ${e.className || e.tagName}: ${e.textContent?.slice(0, 30)}`)
  for (const b of document.querySelectorAll('button:not(.ficha)')) {
    const r = b.getBoundingClientRect()
    if (r.width && (r.width < 43.5 || r.height < 43.5)) fallas.push(`botón de ${r.width.toFixed(0)}×${r.height.toFixed(0)}: ${b.ariaLabel ?? b.textContent}`)
  }
  for (const e of document.querySelectorAll<HTMLElement>('.panel-accion')) if (e.scrollHeight > e.clientHeight + 1) fallas.push(`el panel esconde ${e.scrollHeight - e.clientHeight} px`)
  // Las fichas se tocan por su halo, que es más grande que el dibujo.
  const f = document.querySelector('.ficha'), k = f && f.getBoundingClientRect()[document.querySelector('.marco[data-girado=true]') ? 'width' : 'height'] / (f as HTMLElement).offsetHeight
  const alto = f && k ? ((f as HTMLElement).offsetHeight + 16) * k : 0
  if (f && !document.querySelector('.lejos') && alto < 28) fallas.push(`fichas de ${alto.toFixed(0)} px de alto`)
  return fallas
}

