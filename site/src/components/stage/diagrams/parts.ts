import { ConeGeometry, CubicBezierCurve3, Group, Vector3 } from 'three'
import type { Color, Mesh, Object3D } from 'three'
import { layoutRootedTree, buildRootedTree } from '../../../algorithms/tree-dp/index.ts'
import type { Craft, Finish } from '../craft.ts'
import { clamp, easeInOut, facet, loft, phase, tileGeometry } from '../kit.ts'
import { bough, collarGeometry, Limb } from '../scenes/flora.ts'
import type { LimbShape } from '../scenes/flora.ts'
import { crystalGeometry } from '../scenes/gems.ts'
import { glow } from '../scenes/hero.ts'
import type { HeroPalette } from '../scenes/hero.ts'
import { brassFrame, feet } from '../scenes/joinery.ts'
import { medalGeometry, medalRim } from '../scenes/pieces.ts'

export const v = (x: number, y = 0, z = 0) => new Vector3(x, y, z)
export const bump = (t: number) => Math.sin(Math.PI * clamp(t))
/** 到位時略微超過再收回。 */
export const settle = (t: number) => { const k = clamp(t) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k }
/** 第 i 件（共 n 件）在 from..to 這段裡輪到自己的進度；彼此重疊一半。 */
export const cue = (u: number, i: number, n: number, from = 0, to = 1) => {
  const step = (to - from) / (n + 1)
  return phase(u, from + i * step, from + (i + 2) * step)
}

type State = 'current' | 'source' | 'chosen' | 'invalid'
/** 狀態色的零件：換主題時跟著換。 */
export const stained = (p: HeroPalette, state: State, finish: Finish = 'stone', pale = 0.12): Craft =>
  p.paper((out) => out.copy(p.theme[state]).lerp(p.theme.dark ? p.theme.text : p.theme.canvas, pale), finish)

/** 一整組零件一起發光；銅件保持原樣。 */
export function shine(parts: Iterable<Object3D>, color: Color, amount: number): void {
  for (const part of parts) part.traverse((child) => {
    if ((child as Mesh).isMesh && 'emissive' in ((child as Mesh).material as object)) glow(child as Mesh, color, amount)
  })
}

/** 越過中間零件的一道拱。 */
export const over = (a: Vector3, b: Vector3, rise: number, push = 0): LimbShape['path'] => {
  const high = Math.max(a.y, b.y) + rise
  return [a, v(a.x + (b.x - a.x) * 0.14, high, a.z + push), v(b.x - (b.x - a.x) * 0.14, high, b.z + push), b]
}

/** 值流動的管：起點一道銅箍、收細的管身、終點的箭頭。 */
export class Duct extends Group {
  readonly way: CubicBezierCurve3
  private readonly limb: Limb
  private readonly tip: Mesh
  private readonly shape: LimbShape
  constructor(p: HeroPalette, path: LimbShape['path'], material: Craft, thick = 0.07, seed = 1) {
    super()
    this.way = new CubicBezierCurve3(...path)
    this.shape = { path, from: thick, to: thick * 0.8 }
    this.limb = new Limb(material, seed, { segments: 18, sides: 8, rough: 0.08 })
    this.tip = p.carve(facet(new ConeGeometry(thick * 2.5, thick * 5, 8), seed, 0, 0.18), material)
    const ring = p.carve(collarGeometry(thick * 1.35, thick * 1.8, seed), p.brass())
    ring.position.copy(path[0])
    ring.quaternion.setFromUnitVectors(UP, this.way.getTangent(0))
    this.add(this.limb, this.tip, ring)
  }
  grow(t: number): void {
    this.visible = t > 0.004
    if (!this.visible) return
    const at = clamp(t)
    this.limb.lay(this.shape, at)
    this.way.getPoint(at, this.tip.position)
    this.tip.quaternion.setFromUnitVectors(UP, this.way.getTangent(Math.min(at, 0.999)))
    this.tip.position.addScaledVector(this.way.getTangent(Math.min(at, 0.999)), -this.shape.to * 2)
  }
}
const UP = v(0, 1)

/** 石片一層一層疊：幾層就是多少。 */
export function stack(p: HeroPalette, count: number, radius: number, material: Craft, seed = 1, thick = 0.17): { group: Group; discs: Group[]; top: number; rise(t: number): void } {
  const group = new Group()
  const brass = p.brass()
  const discs = Array.from({ length: count }, (_, i) => {
    const disc = new Group()
    disc.add(
      p.carve(facet(loft([[0, radius * 0.94, radius * 0.94], [thick * 0.2, radius, radius], [thick * 0.74, radius, radius], [thick * 0.92, radius * 0.93, radius * 0.93]], 14), seed * 9 + i, 0.012, 0.26), material),
      p.carve(facet(loft([[thick * 0.38, radius * 1.01, radius * 1.01], [thick * 0.46, radius * 1.035, radius * 1.035], [thick * 0.56, radius * 1.01, radius * 1.01]], 14), 2, 0, 0.06), brass),
    )
    disc.rotation.y = i * 0.7 + seed
    group.add(disc)
    return disc
  })
  return {
    group, discs, top: count * thick,
    rise(t) {
      discs.forEach((disc, i) => {
        const landed = cue(t, i, count)
        disc.visible = landed > 0
        disc.position.y = i * thick + (1 - settle(landed)) * 0.7
      })
    },
  }
}

/** 銅框石台，頂面在 y=0；有腳時離地。 */
export function bench(p: HeroPalette, wide: number, deep: number, material = p.shade('stone'), legs = 0.42): Group {
  const group = new Group()
  const slab = p.carve(facet(tileGeometry(wide, 0.26, deep, 0.05), Math.round(wide * 7), 0, 0.22), material)
  slab.position.y = -0.13
  const frame = brassFrame(p, wide, deep, 0.28)
  frame.position.y = -0.14
  group.add(slab, frame)
  if (legs > 0) {
    const under = feet(p, wide - 0.4, deep - 0.3, legs)
    under.position.y = -0.26 - legs
    group.add(under)
  }
  return group
}

/** 一排嵌在石台上的方磚；磚面中心在 y=0.11。 */
export function strip(p: HeroPalette, count: number, unit: number, tone: (c: number) => Craft, { deep = 1, legs = 0.42, seed = 1 } = {}): { group: Group; tiles: Group[]; x: (c: number) => number } {
  const group = new Group()
  const x = (c: number) => (c - (count - 1) / 2) * unit
  group.add(bench(p, count * unit + 0.24, unit * deep + 0.24, p.shade('stone'), legs))
  const tiles = Array.from({ length: count }, (_, c) => {
    const tile = block(p, unit - 0.1, 0.2, unit * deep - 0.1, tone(c), seed * 11 + c)
    tile.position.set(x(c), 0.01, 0)
    group.add(tile)
    return tile
  })
  return { group, tiles, x }
}

/** 一塊有內凹面的方磚：外緣石框、中間一片較亮的面。 */
export function block(p: HeroPalette, wide: number, high: number, deep: number, material: Craft, seed: number): Group {
  const tile = new Group()
  tile.add(p.carve(facet(tileGeometry(wide, high, deep, 0.055), seed, 0, 0.2), material))
  const face = p.carve(facet(tileGeometry(wide * 0.74, 0.03, deep * 0.74, 0.012), seed + 3, 0, 0.12), material)
  face.position.y = high / 2 + 0.008
  tile.add(face)
  return tile
}

/** 朝向讀者的圓牌：石面留給字，外圈是銅。 */
export function medal(p: HeroPalette, radius: number, material: Craft): Group {
  const group = new Group()
  group.add(p.carve(medalGeometry(radius, radius * 0.4), material), p.carve(medalRim(radius, radius * 0.4), p.brass()))
  return group
}

/** 銅托裡的一顆晶體；底在 y=0。 */
export function seated(p: HeroPalette, size: number, material: Craft, seed: number): { group: Group; gem: Mesh } {
  const group = new Group()
  const cup = p.carve(facet(loft([[0, size * 0.55, size * 0.55], [size * 0.16, size * 0.6, size * 0.6], [size * 0.26, size * 0.34, size * 0.34], [size * 0.5, size * 0.62, size * 0.62], [size * 0.6, size * 0.68, size * 0.68]], 10), seed, 0, 0.1), p.brass())
  const gem = p.carve(crystalGeometry(size * 0.8, seed, 1.2), material)
  gem.position.y = size * 1.2
  group.add(cup, gem)
  return { group, gem }
}

export interface Grove {
  group: Group
  medals: Group[]
  spots: Vector3[]
  depth: number[]
  limbs: { limb: Limb; shape: LimbShape; collar: Mesh; child: number; parent: number }[]
  grow(t: number): void
}

/** 圓牌做節點、樹枝做邊的一棵樹；根在上，最深一層在 y=0。 */
export function grove(p: HeroPalette, parent: readonly number[], { wide = 1, row = 1, radius, tone, thick = 0.12, at }: { wide?: number; row?: number; radius: number; tone: (id: number) => Craft; thick?: number; at?: readonly Vector3[] }): Grove {
  const group = new Group()
  const spots: Vector3[] = []
  const depth: number[] = []
  if (at) {
    // 位置由呼叫端排好（例如左右有別的二叉樹），這裡只數深度。
    const deep = (id: number): number => (parent[id] < 0 ? 0 : deep(parent[id]) + 1)
    at.forEach((spot, id) => {
      spots[id] = spot
      depth[id] = deep(id)
    })
  } else {
    const layout = layoutRootedTree(buildRootedTree(parent, parent.map(() => 1)))
    for (const node of layout.nodes) {
      spots[node.id] = v((node.x - 0.5) * wide, (layout.maxDepth - node.depth) * row, 0)
      depth[node.id] = node.depth
    }
  }
  const bark = p.deep('bark')
  const limbs = parent.flatMap((up, child) => (up < 0 ? [] : [{ up, child }])).map(({ up, child }) => {
    const shape = bough(spots[up].clone().add(v(0, -radius * 0.7, -0.08)), spots[child].clone().add(v(0, radius * 0.86, -0.08)), thick, thick * 0.6, 0.2)
    const limb = new Limb(bark, child * 5 + 3, { segments: 12, sides: 8, rough: 0.26 })
    const collar = p.carve(collarGeometry(thick * 0.85, 0.12, child), p.brass())
    collar.position.copy(spots[child]).add(v(0, radius * 1.02, -0.08))
    group.add(limb, collar)
    return { limb, shape, collar, child, parent: up }
  })
  const medals = parent.map((_, id) => {
    const piece = medal(p, radius, tone(id))
    piece.position.copy(spots[id])
    group.add(piece)
    return piece
  })
  return {
    group, medals, spots, depth, limbs,
    grow(t) {
      for (const { limb, shape, child } of limbs) limb.lay(shape, 0.3 + 0.7 * easeInOut(phase(t, (depth[child] - 1) * 0.3, 0.5 + (depth[child] - 1) * 0.3)))
    },
  }
}

