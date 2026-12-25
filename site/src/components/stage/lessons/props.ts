import { BoxGeometry, CubicBezierCurve3, Group, TorusGeometry } from 'three'
import type { Mesh, Vector3 } from 'three'
import type { Craft } from '../craft.ts'
import { bench, block, bump, cue, medal, over, seated, settle, stack, stained, strip, v } from '../diagrams/parts.ts'
import { clamp, easeInOut, facet, lerp, loft, phase, tileGeometry } from '../kit.ts'
import type { StageTheme } from '../kit.ts'
import { collarGeometry } from '../scenes/flora.ts'
import { glow, Stem } from '../scenes/hero.ts'
import type { HeroPalette } from '../scenes/hero.ts'
import { pedestal, rail } from '../scenes/joinery.ts'
import { itemPiece } from '../scenes/pieces.ts'
import { satchel } from '../scenes/satchel.ts'

/** 數值對應的三種紙色，同一件物品在整課裡顏色不變。 */
export const itemTone = (p: HeroPalette, i: number) => [p.bold, p.pale, p.soft, p.deep][i % 4]

/** 柱狀晶體：底面在 y=0、高 1，用 scale.y 表示數值。 */
export const columnGeometry = (radius: number, seed: number) =>
  facet(loft([[0, radius, radius], [0.7, radius * 0.92, radius * 0.92], [0.9, radius * 0.58, radius * 0.58], [1, radius * 0.2, radius * 0.2]], 6, seed), seed, 0.02, 0.46)

/** 一件物品站在自己的重量上：腳下的石片有幾層就有多重。 */
export function goods(p: HeroPalette, index: number, w: number, { size = 0.4, radius = 0.54, thick = 0.22 } = {}): { group: Group; top: number; drop(t: number): void } {
  const group = new Group()
  const weight = stack(p, w, radius, p.pale('stone'), index + 1, thick)
  const piece = itemPiece(p, index, size, itemTone(p, index), p.brass())
  group.add(weight.group, piece)
  return {
    group,
    top: weight.top + size * 2.1,
    drop(t) {
      weight.rise(phase(t, 0, 0.7))
      const landed = settle(phase(t, 0.45, 1))
      piece.position.y = weight.top + size * 1.08 + (1 - landed) * 0.9
      piece.rotation.y = 0.5 + (1 - landed) * 1.4
    },
  }
}

/** 銅柱上串著的容量環：一環一份容量。 */
export function gauge(p: HeroPalette, capacity: number, step = 0.27, tone: Craft = p.crystal()): { group: Group; rings: Mesh[]; fill(t: number, theme: StageTheme, used?: number): void } {
  const group = new Group()
  const base = p.carve(facet(loft([[0, 0.34, 0.34], [0.12, 0.34, 0.34], [0.2, 0.2, 0.2], [0.26, 0.12, 0.12]], 8), 4, 0, 0.16), p.shade('stone'))
  group.add(base, rail(p, v(0, 0.2), v(0, 0.42 + capacity * step), 0.04))
  const rings = Array.from({ length: capacity }, (_, k) => {
    const ring = p.carve(collarGeometry(0.2, step * 0.6, k), k % 5 === 4 ? p.brass() : tone.clone() as Craft)
    ring.position.y = 0.4 + k * step
    group.add(ring)
    return ring
  })
  // clone 出來的材質不在調色盤裡，換主題時跟著原色走。
  const tint = () => rings.forEach((ring, k) => { if (k % 5 !== 4) (ring.material as Craft).color.copy(tone.color) })
  return {
    group, rings,
    fill(t, theme, used = capacity) {
      tint()
      rings.forEach((ring, k) => {
        const on = k < used ? cue(t, k, used) : 0
        ring.scale.setScalar(0.74 + 0.26 * settle(on))
        glow(ring, theme.accent, bump(on) * 0.7 + on * 0.2)
      })
    },
  }
}

/** 揹包與它的容量尺。 */
export function pack(p: HeroPalette, capacity: number, scale = 0.84): { group: Group; bag: Group; gauge: Group; pose(t: number, theme: StageTheme, used?: number): void } {
  const group = new Group()
  const { bag, open } = satchel(p, { cloth: p.pale(), side: p.bold(), leather: p.deep('bark'), dark: p.shade(), roll: p.soft() })
  bag.scale.setScalar(scale)
  bag.rotation.y = -0.3
  const ruler = gauge(p, capacity, Math.min(0.29, 2.9 / capacity))
  ruler.group.position.set(2.25 * scale + 0.35, 0, 0.4)
  group.add(bag, ruler.group)
  return {
    group, bag, gauge: ruler.group,
    pose(t, theme, used) {
      open(easeInOut(phase(t, 0, 0.5)))
      ruler.fill(phase(t, 0.2, 1), theme, used)
    },
  }
}

/** 銅框量槽：一格一份容量，格線刻在槽底；左端是 0。 */
export function trough(p: HeroPalette, units: number, unit: number, deep = 0.9, legs = 0.42): { group: Group; x: (units: number) => number } {
  const wide = units * unit
  const group = new Group()
  group.add(bench(p, wide + 0.3, deep + 0.34, p.shade('stone'), legs))
  const wall = p.soft('stone')
  for (const side of [-1, 1]) {
    const lip = p.carve(facet(tileGeometry(wide + 0.24, 0.22, 0.12, 0.03), 4 + side, 0, 0.2), wall)
    lip.position.set(0, 0.1, side * (deep / 2 + 0.06))
    group.add(lip)
  }
  const brass = p.brass()
  const x = (at: number) => (at - units / 2) * unit
  for (let k = 0; k <= units; k++) {
    const mark = p.carve(facet(new BoxGeometry(0.035, 0.03, k % 5 === 0 ? deep : deep * 0.55), 3), brass)
    mark.position.set(x(k), 0.012, 0)
    group.add(mark)
  }
  return { group, x }
}

/** 佔 units 格的長條：每一格一道淺溝，兩端銅箍；中心在原點、底面 y=0。 */
export function ingot(p: HeroPalette, units: number, unit: number, material: Craft, seed = 1, { high = 0.5, deep = 0.72, caps = true } = {}): Group {
  const group = new Group()
  const brass = p.brass()
  const wide = units * unit - 0.06
  const pieces = Math.max(1, Math.round(units))
  for (let k = 0; k < pieces; k++) {
    const cell = p.carve(facet(tileGeometry(wide / pieces - 0.02, high, deep, 0.06), seed * 7 + k, 0, 0.24), material)
    cell.position.set(((k + 0.5) / pieces - 0.5) * wide, high / 2, 0)
    group.add(cell)
  }
  if (caps) for (const side of [-1, 1]) {
    const strap = p.carve(facet(tileGeometry(0.09, high + 0.07, deep + 0.07, 0.02), 3, 0, 0.08), brass)
    strap.position.set(side * (wide / 2 - 0.12), high / 2, 0)
    group.add(strap)
  }
  return group
}

/** 一排格子，每格立一根晶柱；柱高就是數值。 */
export function columns(p: HeroPalette, values: readonly number[], unit: number, { most = Math.max(1, ...values), high = 1.6, deep = 0.92, legs = 0.42, seed = 1, tone = () => p.deep('stone'), gem = () => p.crystal() }: {
  most?: number
  high?: number
  deep?: number
  legs?: number
  seed?: number
  tone?: (i: number) => Craft
  gem?: (i: number) => Craft
} = {}): { group: Group; tiles: Group[]; gems: Mesh[]; x: (i: number) => number; tall: (value: number) => number; lift(i: number, value: number, t: number, theme: StageTheme): void } {
  const { group, tiles, x } = strip(p, values.length, unit, tone, { deep, legs, seed })
  const tall = (value: number) => (value === 0 ? 0.05 : 0.14 + (value / most) * high)
  const gems = values.map((value, i) => {
    const gem_ = p.carve(columnGeometry(unit * 0.27, seed * 13 + i), gem(i))
    gem_.position.set(x(i), 0.12, 0)
    gem_.scale.y = tall(value)
    group.add(gem_)
    return gem_
  })
  return {
    group, tiles, gems, x, tall,
    /** 從 0 長到 value；t 是這一格自己的進度。 */
    lift(i, value, t, theme) {
      gems[i].scale.y = lerp(0.05, tall(value), settle(t))
      gems[i].scale.x = gems[i].scale.z = 0.82 + 0.18 * clamp(t * 2)
      glow(gems[i], theme.accent, bump(t) * 0.7 + clamp(t) * 0.08)
    },
  }
}

/** 一排位元燈：高位在左，1 立起一根晶柱，0 只剩磚面。 */
export function lamps(p: HeroPalette, mask: number, width: number, unit: number, { seed = 1, legs = 0.42, high = 0.55, tone = 'chosen' }: { seed?: number; legs?: number; high?: number; tone?: 'chosen' | 'source' | 'current' } = {}): ReturnType<typeof columns> & { light(k: number, t: number, theme: StageTheme): void } {
  const bits = Array.from({ length: width }, (_, k) => (mask >> (width - 1 - k)) & 1)
  const row = columns(p, bits, unit, {
    most: 1, high, seed, legs,
    tone: (k) => (bits[k] ? stained(p, tone, 'stone', 0.35) : p.deep('stone')),
    gem: (k) => (bits[k] ? stained(p, tone, 'crystal') : p.shade('stone')),
  })
  return { ...row, light: (k, t, theme) => row.lift(k, bits[k], t, theme) }
}

/** 一整面嵌磚的盤，r 往觀者方向數；磚面在 y=0.11。 */
export function board(p: HeroPalette, rows: number, cols: number, unit: number, tone: (r: number, c: number) => Craft, { legs = 0.42, seed = 1 } = {}): { group: Group; tiles: Group[][]; at: (r: number, c: number, y?: number) => Vector3 } {
  const group = new Group()
  group.add(bench(p, cols * unit + 0.26, rows * unit + 0.26, p.shade('stone'), legs))
  const at = (r: number, c: number, y = 0.11) => v((c - (cols - 1) / 2) * unit, y, (r - (rows - 1) / 2) * unit)
  const tiles = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_unused, c) => {
    const tile = block(p, unit - 0.1, 0.2, unit - 0.1, tone(r, c), seed * 17 + r * cols + c)
    tile.position.copy(at(r, c, 0.01))
    group.add(tile)
    return tile
  }))
  return { group, tiles, at }
}

/** 把一對零件連起來的拱：沒有方向，兩端各有一道銅箍。 */
export function bow(p: HeroPalette, a: Vector3, b: Vector3, rise: number, material: Craft, thick = 0.07, seed = 1): { group: Group; grow(t: number): void } {
  const group = new Group()
  const [from, up, down, to] = over(a, b, rise)
  const arch = new Stem(new CubicBezierCurve3(from, up, down, to), thick, material, 26, 8, seed)
  const rings = [a, b].map((spot, i) => {
    const ring = p.carve(collarGeometry(thick * 1.5, thick * 2.2, seed + i), p.brass())
    ring.position.copy(spot)
    group.add(ring)
    return ring
  })
  group.add(arch)
  return {
    group,
    grow(t) {
      arch.grow(clamp(t))
      rings[1].visible = t > 0.96
    },
  }
}

/** 圓石台，外緣一道銅圈；台面在 y=0。 */
export function rostrum(p: HeroPalette, radius: number, high = 0.42, seed = 1): Group {
  const group = new Group()
  group.add(
    p.carve(facet(loft([[-high, radius * 1.05, radius * 1.05], [-high * 0.7, radius * 1.05, radius * 1.05], [-high * 0.5, radius * 0.96, radius * 0.96], [-0.05, radius * 0.96, radius * 0.96], [0, radius * 0.94, radius * 0.94]], 40), seed, 0, 0.2), p.shade('stone')),
    p.carve(facet(loft([[-0.12, radius * 0.96, radius * 0.96], [-0.1, radius, radius], [-0.01, radius, radius], [0.01, radius * 0.95, radius * 0.95]], 40), seed + 2, 0, 0.08), p.brass()),
  )
  return group
}

/** 套在零件外面的銅圈：至多圈住一個。 */
export function hoop(p: HeroPalette, radius: number, thick = 0.07): Mesh {
  return p.carve(facet(new TorusGeometry(radius, thick, 7, 28).rotateX(Math.PI / 2), 3, 0, 0.1), p.brass())
}

/** 立起來的銅圈，套在朝向讀者的圓牌外面。 */
export function wreath(p: HeroPalette, radius: number, thick = 0.06): Mesh {
  const ring = hoop(p, radius, thick)
  ring.rotation.x = Math.PI / 2
  return ring
}

/** 石座上的圓牌：放名稱、符號或結果。底在 y=0。 */
export function sign(p: HeroPalette, radius: number, material: Craft, high = 0.5, seed = 1): { group: Group; face: Group; top: number } {
  const group = new Group()
  const stand = pedestal(p, p.soft('stone'), high, radius * 0.72, seed)
  const face = medal(p, radius, material)
  face.position.y = high + radius * 0.98
  group.add(stand, face)
  return { group, face, top: high + radius * 2 }
}

/** 銅托晶體立在石柱上。底在 y=0。 */
export function beacon(p: HeroPalette, size: number, material: Craft, high: number, seed = 1): { group: Group; gem: Mesh; tip: number } {
  const group = new Group()
  const seat = seated(p, size, material, seed)
  seat.group.position.y = high
  group.add(pedestal(p, p.soft('stone'), high, size * 0.95, seed), seat.group)
  return { group, gem: seat.gem, tip: high + size * 2.2 }
}

/** 三個算子各有形狀：max 是疊高的階、加號是十字、「或」是兩道並立的門柱。 */
export function glyph(p: HeroPalette, kind: number, size: number): Group {
  const group = new Group()
  const bar = (w: number, h: number, x: number, y: number) => {
    const mesh = p.carve(facet(tileGeometry(w * size, 0.16, h * size, 0.03).rotateX(Math.PI / 2), 3 + kind, 0, 0.12), p.brass())
    mesh.position.set(x * size, y * size, 0)
    group.add(mesh)
  }
  if (kind === 0) [0.3, 0.55, 0.85].forEach((h, i) => bar(0.2, h, (i - 1) * 0.28, h / 2 - 0.42))
  else if (kind === 1) {
    bar(0.86, 0.22, 0, 0)
    bar(0.22, 0.86, 0, 0)
  } else [-0.2, 0.2].forEach((x) => bar(0.18, 0.86, x, 0))
  return group
}

/** 銅鏈：一節一節扣住，附件怎麼也離不開主件。 */
export function chain(p: HeroPalette, a: Vector3, b: Vector3, sag = 0.5): { group: Group; grow(t: number): void } {
  const group = new Group()
  const mid = a.clone().lerp(b, 0.5).add(v(0, -sag))
  const count = Math.max(5, Math.round(a.distanceTo(b) / 0.2))
  const at = (t: number) => a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(mid, 2 * t * (1 - t)).addScaledVector(b, t * t)
  const links = Array.from({ length: count }, (_, k) => {
    const link = hoop(p, 0.13, 0.034)
    const t = (k + 0.5) / count
    link.position.copy(at(t))
    const way = at(Math.min(1, t + 0.01)).sub(at(t - 0.01)).normalize()
    link.quaternion.setFromUnitVectors(v(1, 0, 0), way)
    link.rotateX(k % 2 ? Math.PI / 2 : 0)
    link.scale.x = 1.35
    group.add(link)
    return link
  })
  return { group, grow: (t) => links.forEach((link, k) => { link.visible = t * count > k }) }
}
