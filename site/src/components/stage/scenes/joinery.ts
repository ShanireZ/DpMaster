import { BoxGeometry, ExtrudeGeometry, Group, IcosahedronGeometry, Shape, Vector3 } from 'three'
import type { BufferGeometry, Mesh } from 'three'
import type { Craft } from '../craft.ts'
import { facet, loft, Rod, tileGeometry } from '../kit.ts'
import { collarGeometry } from './flora.ts'
import { crystalGeometry } from './gems.ts'
import type { HeroPalette } from './hero.ts'
import type { Palette } from './pieces.ts'

/** 做零件只需要會雕、會打銅；頁首與演示各有自己的調色。 */
export type Smith = Pick<Palette, 'carve' | 'brass'>

/** 銅框：四邊鑲條與四角包片，中心在原點，高度以 y=0 為中線。 */
export function brassFrame(p: Smith, wide: number, deep: number, thick = 0.2): Group {
  const group = new Group()
  const brass = p.brass()
  const [x, z] = [wide / 2, deep / 2]
  for (const [w, d, px, pz] of [[wide + 0.08, 0.07, 0, z], [wide + 0.08, 0.07, 0, -z], [0.07, deep + 0.08, x, 0], [0.07, deep + 0.08, -x, 0]]) {
    const edge = p.carve(facet(tileGeometry(w, thick, d, 0.02), 5, 0, 0.06), brass)
    edge.position.set(px, 0, pz)
    group.add(edge)
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cap = p.carve(facet(loft([[-thick * 0.7, 0.15, 0.15], [thick * 0.6, 0.15, 0.15], [thick, 0.08, 0.08]], 6), 7, 0, 0.08), brass)
    cap.position.set(sx * x, 0, sz * z)
    group.add(cap)
  }
  return group
}

/** 石柱：柱礎、柱身、柱頭，上下各一道銅箍；頂面在 y=high。 */
export function pedestal(p: Smith, material: Craft, high: number, wide = 0.36, seed = 1): Group {
  const group = new Group()
  const brass = p.brass()
  group.add(p.carve(facet(loft([
    [0, wide, wide], [high * 0.12, wide, wide], [high * 0.18, wide * 0.78, wide * 0.78], [high * 0.28, wide * 0.6, wide * 0.6],
    [high * 0.8, wide * 0.5, wide * 0.5], [high * 0.9, wide * 0.68, wide * 0.68], [high, wide * 0.8, wide * 0.8],
  ], 8, Math.PI / 8), seed, 0.012, 0.28), material))
  for (const [y, r] of [[high * 0.26, 0.66], [high * 0.84, 0.6]]) {
    const collar = p.carve(collarGeometry(wide * r, 0.08), brass)
    collar.position.y = y
    group.add(collar)
  }
  return group
}

/** 石樑：上層石板嵌銅線、下層收邊的底石；頂面在 y=0。 */
export const plinth = (p: HeroPalette, long: number, deep = 1.1, upper = p.pale('stone'), lower = p.shade('stone')): Group => slabs(p, long, deep, upper, lower)

export function slabs(p: Smith, long: number, deep: number, upper: Craft, lower: Craft): Group {
  const group = new Group()
  const top = p.carve(facet(new BoxGeometry(long, 0.2, deep, Math.round(long * 1.8), 1, 2), 4, 0.04, 0.28), upper)
  top.position.y = -0.1
  const under = p.carve(facet(new BoxGeometry(long + 0.24, 0.24, deep + 0.24, Math.round(long * 1.8), 1, 3), 5, 0.03, 0.3), lower)
  under.position.y = -0.31
  const inlay = p.carve(facet(new BoxGeometry(long - 0.1, 0.045, 0.03), 6), p.brass())
  inlay.position.set(0, -0.1, deep / 2 + 0.035)
  group.add(top, under, inlay)
  return group
}

/** 磨圓的石子。 */
export function boulder(p: Smith, size: number, seed: number, material: Craft, at: Vector3): Mesh {
  const rock = p.carve(facet(new IcosahedronGeometry(size, 1).scale(1, 0.86, 1), seed, size * 0.2, 0.34), material)
  rock.position.copy(at)
  return rock
}

/** 四腳銅架：把一塊板撐離地面。 */
export function feet(p: Smith, wide: number, deep: number, high: number): Group {
  const group = new Group()
  const brass = p.brass()
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const foot = p.carve(facet(loft([[0, 0.17, 0.17], [high * 0.3, 0.1, 0.1], [high, 0.12, 0.12]], 7), 3, 0, 0.1), brass)
    foot.position.set((sx * wide) / 2, 0, (sz * deep) / 2)
    group.add(foot)
  }
  return group
}

/** 兩端有銅球的細銅桿，沿 x 軸。 */
export function rail(p: Smith, from: Vector3, to: Vector3, radius = 0.036): Group {
  const group = new Group()
  const brass = p.brass()
  const rod = new Rod(brass, radius, 8)
  rod.place(from, to)
  group.add(rod)
  for (const end of [from, to]) {
    const knob = p.carve(facet(new IcosahedronGeometry(radius * 3, 1), 3), brass)
    knob.position.copy(end)
    group.add(knob)
  }
  return group
}

/** 棋身的車削輪廓：底座、收腰、寬肩、頂冠。 */
export function pieceProfile(high: number): BufferGeometry {
  const h = high / 1.08
  return loft([
    [0, 0.31, 0.31], [0.08 * h, 0.33, 0.33], [0.13 * h, 0.26, 0.26], [0.19 * h, 0.27, 0.27], [0.27 * h, 0.18, 0.18],
    [0.58 * h, 0.115, 0.115], [0.67 * h, 0.15, 0.15], [0.71 * h, 0.235, 0.235], [0.78 * h, 0.245, 0.245], [0.84 * h, 0.15, 0.15],
    [0.98 * h, 0.22, 0.22], [1.08 * h, 0.16, 0.16],
  ], 10)
}

/** 國際象棋式的棋子：三層底座、收腰、銅箍、寬肩，頂上一顆晶體。 */
export function chessman(p: HeroPalette, body: Craft, seed: number, high = 1.35): Group {
  const group = new Group()
  const h = high / 1.35
  group.add(p.carve(facet(loft([
    [0, 0.36, 0.36], [0.08 * h, 0.38, 0.38], [0.14 * h, 0.3, 0.3], [0.2 * h, 0.31, 0.31], [0.28 * h, 0.2, 0.2],
    [0.62 * h, 0.13, 0.13], [0.72 * h, 0.17, 0.17], [0.76 * h, 0.27, 0.27], [0.84 * h, 0.28, 0.28], [0.9 * h, 0.17, 0.17],
    [1.02 * h, 0.25, 0.25], [1.08 * h, 0.2, 0.2],
  ], 9), seed, 0.006, 0.3), body))
  for (const [y, r] of [[0.17, 0.315], [0.69, 0.165]]) {
    const collar = p.carve(collarGeometry(r, 0.06), p.brass())
    collar.position.y = y * h
    group.add(collar)
  }
  const gem = p.carve(crystalGeometry(0.15, seed + 1, 1.35), p.crystal())
  gem.position.y = 1.22 * h
  group.add(gem)
  return group
}

/**
 * 連拱石樑：一座小型高架，每個 at 底下是一根橋墩，墩與墩之間挖空成拱。
 * 頂面在 y=0，往下 high；正面有拱心石與銅線腳。
 */
export function arcade(p: Smith, at: readonly number[], high: number, deep: number, stone: Craft, trim: Craft): Group {
  const group = new Group()
  const brass = p.brass()
  const gap = at[1] - at[0]
  const [left, right] = [at[0] - gap * 0.62, at[at.length - 1] + gap * 0.62]
  const width = gap * 0.6
  const crown = -0.26
  const spring = crown - width / 2
  const wall = new Shape()
  wall.moveTo(left, 0)
  wall.lineTo(left, -high)
  for (let i = 0; i + 1 < at.length; i++) {
    const middle = (at[i] + at[i + 1]) / 2
    wall.lineTo(middle - width / 2, -high)
    wall.lineTo(middle - width / 2, spring)
    for (let k = 1; k <= 10; k++) {
      const angle = Math.PI - (k / 10) * Math.PI
      wall.lineTo(middle + (Math.cos(angle) * width) / 2, spring + (Math.sin(angle) * width) / 2)
    }
    wall.lineTo(middle + width / 2, -high)
  }
  wall.lineTo(right, -high)
  wall.lineTo(right, 0)
  const body = new ExtrudeGeometry(wall, { depth: deep, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 1 })
  body.translate(0, 0, -deep / 2)
  group.add(p.carve(facet(body, 3, 0, 0.12), stone))
  const long = right - left
  const middle = (left + right) / 2
  // 簷口三層：石板、銅線、收邊。
  for (const [y, tall, out, material] of [[0.09, 0.14, 0.2, trim], [0, 0.05, 0.13, brass], [-0.06, 0.08, 0.1, trim]] as const) {
    const band = p.carve(facet(tileGeometry(long + out, tall, deep + out, 0.02), 4, 0, 0.14), material)
    band.position.set(middle, y, 0)
    group.add(band)
  }
  const base = p.carve(facet(tileGeometry(long + 0.3, 0.14, deep + 0.3, 0.03), 5, 0, 0.18), trim)
  base.position.set(middle, -high - 0.05, 0)
  group.add(base)
  at.forEach((x, i) => {
    // 橋墩的方柱與柱頭；拱頂嵌一塊拱心石。
    const pier = p.carve(facet(tileGeometry(gap * 0.26, high - 0.22, deep + 0.12, 0.03), i + 7, 0, 0.2), trim)
    pier.position.set(x, -0.11 - high / 2, 0)
    const cap = p.carve(facet(tileGeometry(gap * 0.32, 0.07, deep + 0.18, 0.02), i, 0, 0.08), brass)
    cap.position.set(x, spring, 0)
    group.add(pier, cap)
    if (i + 1 < at.length) {
      const key = p.carve(facet(loft([[0, 0.055, deep / 2 + 0.06], [0.24, 0.1, deep / 2 + 0.06]], 4, Math.PI / 4).scale(1.4, 1, 1.4), i + 11, 0, 0.2), trim)
      key.position.set(x + gap / 2, crown - 0.04, 0)
      group.add(key)
    }
  })
  return group
}
