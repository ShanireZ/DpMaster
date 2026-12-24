import { Group } from 'three'
import { easeInOut, facet, loft, phase } from '../kit.ts'
import { glow, hero } from '../scenes/hero.ts'
import type { Hero, HeroPalette } from '../scenes/hero.ts'
import { boulder, pedestal, rail } from '../scenes/joinery.ts'
import { solveStoneMerge } from '../../../algorithms/stone-merge/index.ts'
import { DATA, DIAGRAM_NODES, triangle } from './diagramNodes.ts'
import { bench, block, bump, cue, Duct, seated, settle, shine, v } from './parts.ts'
import type { Craft } from '../craft.ts'

/** 一盤石子：幾顆就是幾。盤底在 y=0。 */
function dish(p: HeroPalette, count: number, radius: number, tones: Craft[], seed: number): { group: Group; stones: Group } {
  const group = new Group()
  group.add(p.carve(facet(loft([[0, radius * 0.42, radius * 0.42], [0.08, radius * 0.78, radius * 0.78], [0.2, radius, radius], [0.25, radius, radius], [0.23, radius * 0.88, radius * 0.88], [0.14, radius * 0.7, radius * 0.7]], 16), seed, 0, 0.1), p.brass()))
  const stones = new Group()
  const size = radius * (count > 7 ? 0.27 : 0.32)
  // 由下往上：外圈、內圈、頂上一顆。
  const layers = count > 7 ? [6, 4, 1] : count > 5 ? [4, count - 5, 1] : [3, count - 3]
  let k = 0
  layers.forEach((amount, layer) => {
    const ring = amount === 1 ? 0 : radius * [0.56, 0.34, 0][layer]
    for (let i = 0; i < amount; i++, k++) {
      const angle = (i / amount) * Math.PI * 2 + layer * 0.9 + seed
      stones.add(boulder(p, size, seed * 13 + k, tones[k % tones.length], v(Math.cos(angle) * ring, 0.3 + layer * size * 1.35, Math.sin(angle) * ring)))
    }
  })
  group.add(stones)
  return { group, stones }
}

function setup(p: HeroPalette): Hero {
  const { values, merge } = DATA.piles
  const group = new Group()
  const x = (i: number) => (i - 1.5) * 2.1
  group.add(bench(p, 9, 2))
  const warm = [p.bold('stone'), p.soft('stone')]
  const calm = [p.pale('stone'), p.soft('stone')]
  const joins = (i: number) => i === merge || i === merge + 1
  const piles = values.map((value, i) => {
    const holder = new Group()
    const stand = pedestal(p, joins(i) ? p.pale('stone') : p.deep('stone'), 0.62, 0.52, i + 3)
    const pan = dish(p, value, 0.72, joins(i) ? warm : calm, i + 1)
    pan.group.position.y = 0.62
    holder.add(stand, pan.group)
    holder.position.x = x(i)
    group.add(holder)
    return { holder, pan }
  })
  const middle = (x(merge) + x(merge + 1)) / 2
  const sum = dish(p, values[merge] + values[merge + 1], 0.95, warm, 9)
  sum.group.position.set(middle, 2.95, -0.1)
  group.add(sum.group)
  const arms = [merge, merge + 1].map((i, side) => {
    const lean = side === 0 ? -1 : 1
    const duct = new Duct(p, [v(x(i), 1.75, 0), v(x(i), 2.5, 0), v(middle + lean * 1.1, 2.5, -0.1), v(middle + lean * 0.42, 2.98, -0.1)], p.bold(), 0.08, i + 2)
    group.add(duct)
    return duct
  })

  return {
    group,
    seconds: 3.6,
    parts: [...piles.map(({ holder }) => [holder]), [sum.group]],
    pose(u, theme) {
      piles.forEach(({ pan }, i) => {
        const t = cue(u, i, values.length, 0, 0.45)
        pan.stones.children.forEach((stone, k) => { stone.scale.setScalar(0.7 + 0.3 * settle(phase(t, k * 0.05, 0.6 + k * 0.05))) })
        shine([pan.stones], theme.accent, joins(i) ? bump(phase(u, 0.35, 0.65)) * 0.35 : 0)
      })
      arms.forEach((duct) => duct.grow(easeInOut(phase(u, 0.4, 0.72))))
      const born = phase(u, 0.66, 1)
      sum.group.visible = born > 0
      sum.group.scale.setScalar(0.55 + 0.45 * settle(born))
      shine([sum.stones], theme.accent, bump(born) * 0.5 + born * 0.08)
    },
  }
}

/* ---------- 在 k 處斷開：兩半各成一堆，再加上整段總和 ---------- */

function split(p: HeroPalette): Hero {
  const { values } = DATA.piles
  const { splits } = solveStoneMerge(values)
  const last = values.length - 1
  const k = splits[0][last]
  const group = new Group()
  const gap = 1.75
  const x = (i: number) => (i - last / 2) * gap + (i <= k ? -0.32 : 0.32)
  const halves = [[0, k], [k + 1, last]].map(([from, to], side) => {
    const half = new Group()
    const sill = bench(p, (to - from + 1) * gap + 0.05, 1.7, side === 0 ? p.bold('stone') : p.soft('stone'))
    sill.position.x = (x(from) + x(to)) / 2
    half.add(sill)
    for (let i = from; i <= to; i++) {
      const pan = dish(p, values[i], 0.64, side === 0 ? [p.pale('stone'), p.soft('stone')] : [p.bold('stone'), p.pale('stone')], i + 2)
      pan.group.position.x = x(i)
      half.add(pan.group)
    }
    const crown = seated(p, side === 0 ? 0.42 : 0.5, side === 0 ? p.bold('crystal') : p.soft('crystal'), side + 4)
    crown.group.position.set(sill.position.x, 2.05, -0.2)
    const stem = rail(p, v(sill.position.x, 0.05, -0.2), v(sill.position.x, 2.05, -0.2), 0.05)
    half.add(crown.group, stem)
    group.add(half)
    return { half, crown, middle: sill.position.x }
  })
  // 整段總和：一根跨過斷口的銅尺，兩端有球。
  const ruler = new Group()
  ruler.add(rail(p, v(x(0) - 0.7, -0.5, 1.15), v(x(last) + 0.7, -0.5, 1.15), 0.07))
  values.forEach((_, i) => {
    const bead = p.carve(facet(loft([[-0.1, 0.12, 0.12], [0, 0.2, 0.2], [0.1, 0.12, 0.12]], 10).rotateZ(Math.PI / 2), i, 0, 0.1), p.crystal())
    bead.position.set(x(i), -0.5, 1.15)
    ruler.add(bead)
  })
  group.add(ruler)
  const whole = seated(p, 0.68, p.crystal(), 11)
  whole.group.position.set(0, 3.5, -0.2)
  group.add(whole.group)
  const arms = halves.map(({ middle }, side) => {
    const lean = side === 0 ? -1 : 1
    const duct = new Duct(p, [v(middle, 3.1, -0.2), v(middle, 3.8, -0.2), v(lean * 1.4, 3.35, -0.2), v(lean * 0.5, 3.75, -0.2)], p.pale(), 0.08, side + 5)
    group.add(duct)
    return duct
  })

  return {
    group,
    seconds: 4,
    parts: [[halves[0].crown.group], [halves[1].crown.group], [ruler], [whole.group]],
    pose(u, theme) {
      const open = easeInOut(phase(u, 0.05, 0.3))
      halves.forEach(({ half, crown }, side) => {
        half.position.x = (side === 0 ? 0.28 : -0.28) * (1 - open)
        const t = phase(u, 0.28 + side * 0.08, 0.52 + side * 0.08)
        crown.gem.scale.setScalar(0.6 + 0.4 * settle(t))
        glow(crown.gem, theme.accent, 0.08 + bump(t) * 0.7)
      })
      arms.forEach((duct) => duct.grow(easeInOut(phase(u, 0.5, 0.78))))
      shine(ruler.children.slice(1), theme.accent, bump(phase(u, 0.55, 0.9)) * 0.8 + phase(u, 0.55, 0.9) * 0.15)
      const done = phase(u, 0.74, 1)
      whole.gem.scale.setScalar(0.6 + 0.4 * settle(done))
      glow(whole.gem, theme.accent, bump(done) * 0.8 + done * 0.22)
    },
  }
}

/* ---------- 三角表是一座階梯：越長的區間越高 ---------- */

function length(p: HeroPalette): Hero {
  const n = DATA.piles.values.length
  const cells = triangle()
  const group = new Group()
  const unit = 1.5
  const at = (l: number, r: number) => v((r - (n - 1) / 2) * unit, 0, (l - (n - 1) / 2) * unit)
  group.add(bench(p, n * unit + 0.26, n * unit + 0.26))
  const tones = [p.deep('stone'), p.bold('stone'), p.soft('stone'), p.pale('stone')]
  const high = (long: number) => 0.2 + (long - 1) * 0.42
  const blocks = cells.map(({ l, r, long }, i) => {
    const piece = block(p, unit - 0.1, high(long), unit - 0.1, tones[long - 1], i + 2)
    piece.position.copy(at(l, r)).setY(high(long) / 2)
    group.add(piece)
    return piece
  })
  // 對角線以下沒有區間，只留淺淺的石座。
  for (let l = 0; l < n; l++) for (let r = 0; r < l; r++) {
    const empty = p.carve(facet(loft([[0, 0.2, 0.2], [0.05, 0.16, 0.16]], 8), l * 5 + r, 0, 0.1), p.brass())
    empty.position.copy(at(l, r))
    group.add(empty)
  }
  // 每一層在右緣立一根同高的柱，標出長度。
  const posts = Array.from({ length: n }, (_, i) => {
    const post = pedestal(p, tones[i], high(i + 1) + 0.3, 0.26, i + 3)
    const holder = new Group()
    const gem = seated(p, 0.2, p.crystal(), i + 6)
    gem.group.position.y = high(i + 1) + 0.3
    holder.add(post, gem.group)
    holder.position.copy(at(n - 1 - i, n - 1)).add(v(unit * 0.95, -0.26, 0))
    group.add(holder)
    return { holder, gem: gem.gem }
  })

  return {
    group,
    seconds: 3.8,
    parts: [...blocks.map((piece) => [piece]), ...posts.map(({ holder }) => [holder])],
    pose(u, theme) {
      cells.forEach(({ l, long }, i) => {
        const t = phase(u, (long - 1) * 0.22 + l * 0.03, (long - 1) * 0.22 + l * 0.03 + 0.24)
        const grown = 0.25 + 0.75 * settle(t)
        blocks[i].scale.y = grown
        blocks[i].position.y = (high(long) / 2) * grown
        shine([blocks[i]], theme.accent, bump(t) * 0.45)
      })
      posts.forEach(({ gem }, i) => glow(gem, theme.accent, phase(u, i * 0.22, i * 0.22 + 0.24) * 0.4))
    },
  }
}

export const SCENES = {
  'c/setup': hero(DIAGRAM_NODES['c/setup'], setup, { pitch: 0.24, yaw: 0.12, sway: 0, floor: -0.68, turnLimit: 0.6, room: [12, 12, 12, 12] }),
  'c/split': hero(DIAGRAM_NODES['c/split'], split, { pitch: 0.2, yaw: 0.1, sway: 0, floor: -0.68, turnLimit: 0.6, room: [12, 12, 34, 12] }),
  'c/length': hero(DIAGRAM_NODES['c/length'], length, { pitch: 0.84, yaw: -0.08, sway: 0, floor: -0.68, turnLimit: 0.6, room: [12, 58, 12, 12] }),
}
