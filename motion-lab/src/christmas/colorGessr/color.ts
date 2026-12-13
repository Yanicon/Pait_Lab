export type Lab = readonly [number, number, number]
export type HSV = readonly [number, number, number]
const rad = Math.PI / 180
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))
export const ROUND_COUNT = 15
export const ROUND_MS = 60_000
export const normalizeHex = (value: string): string | null => {
  const match = /^#?([a-f\d]{3}|[a-f\d]{6})$/i.exec(value.trim())
  if (!match) return null
  return '#' + (match[1].length === 3 ? [...match[1]].map(c => c + c).join('') : match[1]).toUpperCase()
}
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
export function hexToLab(hex: string): Lab {
  const [r, g, b] = rgb(hex).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
  const f = (v: number) => v > 216 / 24389 ? Math.cbrt(v) : (24389 / 27 * v + 16) / 116
  const x = f((.4124564 * r + .3575761 * g + .1804375 * b) / .95047)
  const y = f((.2126729 * r + .7151522 * g + .072175 * b))
  const z = f((.0193339 * r + .119192 * g + .9503041 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
export function deltaE2000([l1, a1, b1]: Lab, [l2, a2, b2]: Lab): number {
  const c0 = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2
  const g = .5 * (1 - Math.sqrt(c0 ** 7 / (c0 ** 7 + 25 ** 7)))
  const ap1 = (1 + g) * a1, ap2 = (1 + g) * a2
  const c1 = Math.hypot(ap1, b1), c2 = Math.hypot(ap2, b2)
  const h = (a: number, b: number) => (Math.atan2(b, a) / rad + 360) % 360
  const h1 = h(ap1, b1), h2 = h(ap2, b2)
  const diff = h2 - h1
  const dh = c1 * c2 === 0 ? 0 : diff > 180 ? diff - 360 : diff < -180 ? diff + 360 : diff
  const avL = (l1 + l2) / 2, avC = (c1 + c2) / 2
  const avH = c1 * c2 === 0 ? h1 + h2 : Math.abs(diff) <= 180 ? (h1 + h2) / 2 : (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2
  const t = 1 - .17 * Math.cos((avH - 30) * rad) + .24 * Math.cos(2 * avH * rad) + .32 * Math.cos((3 * avH + 6) * rad) - .20 * Math.cos((4 * avH - 63) * rad)
  const sl = 1 + .015 * (avL - 50) ** 2 / Math.sqrt(20 + (avL - 50) ** 2)
  const sc = 1 + .045 * avC, sh = 1 + .015 * avC * t
  const rt = -2 * Math.sqrt(avC ** 7 / (avC ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((avH - 275) / 25) ** 2)) * rad)
  const dl = (l2 - l1) / sl, dc = (c2 - c1) / sc, dH = 2 * Math.sqrt(c1 * c2) * Math.sin(dh * rad / 2) / sh
  return Math.sqrt(Math.max(0, dl ** 2 + dc ** 2 + dH ** 2 + rt * dc * dH))
}
export const scoreDelta = (delta: number) => clamp(Math.round(1000 - 10 * delta), 0, 1000)
export function hsvToHex([h, s, v]: HSV): string {
  const chroma = v * s / 10000, sector = ((h % 360) + 360) % 360 / 60
  const x = chroma * (1 - Math.abs(sector % 2 - 1)), m = v / 100 - chroma
  const sectors = [[chroma,x,0],[x,chroma,0],[0,chroma,x],[0,x,chroma],[x,0,chroma],[chroma,0,x]]
  return '#' + sectors[Math.floor(sector)].map(channel => Math.round(255 * clamp(channel + m, 0, 1)).toString(16).padStart(2, '0')).join('').toUpperCase()
}
export function hexToHsv(hex: string): HSV {
  const [r,g,b] = rgb(hex), v = Math.max(r,g,b), d = v - Math.min(r,g,b)
  const h = !d ? 0 : v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d
  return [(60 * h + 360) % 360, v ? 100 * d / v : 0, v * 100]
}
export function palette(random = Math.random): string[] {
  const list: string[] = []
  const offset = random() * 360
  for (let i = 0; i < ROUND_COUNT; i++) {
    const h = (offset + i * 137.508 + random() * 12) % 360
    const s = i % 5 === 4 ? 4 + random() * 23 : 31 + random() * 68
    const v = i % 4 === 3 ? 31 + random() * 28 : 57 + random() * 41
    list.push(hsvToHex([h,s,v]))
  }
  return list
}
export type ColorRound = {target: string; guess: string | null; deltaE: number | null; score: number}
export function judge(target: string, guess: string | null): ColorRound {
  const deltaE = guess ? deltaE2000(hexToLab(target), hexToLab(guess)) : null
  return {target, guess, deltaE, score: deltaE === null ? 0 : scoreDelta(deltaE)}
}
