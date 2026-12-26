/** La dirección de esta compu en la red de la casa. */
import { createSocket } from 'node:dgram'
import { networkInterfaces } from 'node:os'

const VIRTUAL = /vethernet|virtualbox|vmware|hyper-v|wsl|docker|tailscale|hamachi|zerotier|vpn|loopback/i
const esPrivada = (ip: string): boolean => /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(ip)

/** Todas las direcciones por las que se podría entrar, las más probables primero. */
export function direcciones(): string[] {
  const puntos = (nombre: string, ip: string): number => (VIRTUAL.test(nombre) ? 4 : 0) + (esPrivada(ip) ? 0 : 2) + (ip.startsWith('192.168.') ? 0 : 1)
  return Object.entries(networkInterfaces())
    .flatMap(([nombre, xs]) => (xs ?? []).filter((x) => x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.')).map((x) => ({ ip: x.address, p: puntos(nombre, x.address) })))
    .sort((a, b) => a.p - b.p).map((x) => x.ip)
}
/**
 * La que usa la compu para salir a la red: con varias placas es la que ve el celular.
 * Conectar un socket UDP no manda nada, solo le pregunta al sistema qué placa usaría.
 */
export function ipDeLaRed(): Promise<string> {
  return new Promise((ok) => {
    const s = createSocket('udp4')
    const fin = (ip?: string): void => { try { s.close() } catch { /* ya estaba cerrado */ } ok(ip && direcciones().includes(ip) && esPrivada(ip) ? ip : direcciones()[0] ?? 'localhost') }
    s.on('error', () => fin())
    try { s.connect(9, '192.0.2.1', () => fin(s.address().address)) } catch { fin() }
  })
}
