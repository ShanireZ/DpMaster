import { Group } from 'three'
import type { Object3D } from 'three'
import { bench, block, bump, cue, Duct, over, settle, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, phase } from '../../kit.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { pedestal, rail } from '../../scenes/joinery.ts'
import { itemPiece } from '../../scenes/pieces.ts'
import { lesson } from '../kit.ts'
import { beacon, columns, goods, ingot, itemTone, pack } from '../props.ts'
import { best, DATA, NODES, snapshots } from './mixed.nodes.ts'

/**
 * 三種件數規則各有自己的架子：一件的是單座、無限的是往後排不完的滑軌、
 * 有限的是有幾件就幾格的架。
 */
function rack(p: HeroPalette, index: number): { group: Group; back: Object3D[]; rise(t: number): void } {
  const { kind, w, m = 1 } = DATA.items[index]
  const group = new Group()
  const front = goods(p, index, w, { thick: 0.18 })
  front.group.position.z = 0.7
  group.add(front.group)
  const extra = kind === '01' ? 0 : kind === 'complete' ? 4 : m
  const back: Object3D[] = []
  if (kind === 'complete') for (const side of [-0.34, 0.34]) group.add(rail(p, v(side, 0.2, 0.05), v(side, 2.2, -1.75), 0.034))
  if (kind === 'multiple') {
    for (const side of [-0.6, 0.6]) group.add(rail(p, v(side, 0, -0.55), v(side, m * 0.95 + 0.25, -0.55), 0.05))
    for (let k = 0; k < m; k++) {
      const shelf = block(p, 1.3, 0.12, 0.9, p.pale('stone'), k + 3)
      shelf.position.set(0, 0.06 + k * 0.95, -0.9)
      group.add(shelf)
    }
  }
  for (let k = 0; k < extra; k++) {
    const piece = itemPiece(p, index, 0.31, itemTone(p, index), p.brass())
    piece.position.copy(kind === 'complete' ? v(0, 0.75 + k * 0.42, -0.25 - k * 0.45) : v(0, 0.5 + k * 0.95, -0.85))
    group.add(piece)
    back.push(piece)
  }
  const rest = back.map(({ position }) => position.z)
  return {
    group,
    back: back.length > 0 ? [back.at(-1)!] : [front.group],
    rise(t) {
      front.drop(phase(t, 0, 0.6))
      back.forEach((piece, k) => {
        const s = settle(cue(t, k, back.length, 0.3, 1))
        piece.position.z = rest[k] + (1 - s) * 0.8
        piece.scale.setScalar(0.6 + 0.4 * s)
      })
    },
  }
}

/* ---------- 頁首：三座架子匯進同一條容量軌道 ---------- */

function top(p: HeroPalette): Hero {
  const f = best()
  const group = new Group()
  const lane = columns(p, f, 0.94, { high: 1.7, seed: 4, tone: () => p.deep('stone') })
  lane.group.position.set(0, 0, 1.9)
  group.add(lane.group)
  const racks = DATA.items.map((_, i) => {
    const made = rack(p, i)
    const at = v((i - 1) * 3.2, 1.1, -1.6)
    made.group.position.copy(at)
    const base = bench(p, 2.3, 3.1, p.pale('stone'), 0)
    base.position.copy(at)
    const column = pedestal(p, p.soft('stone'), 1.4, 0.7, i + 3)
    column.position.set(at.x, -0.68, at.z)
    group.add(base, column, made.group)
    const duct = new Duct(p, [at.clone().add(v(0, -0.05, 1.62)), at.clone().add(v(0, 0.1, 2.3)), v(lane.x(i * 3 + 1.5), 1.6, 1.0), v(lane.x(i * 3 + 1.5), 0.42, 1.5)], p.bold(), 0.09, i + 4)
    group.add(duct)
    return { ...made, base, duct }
  })

  return {
    group,
    seconds: 6,
    parts: [...racks.map(({ group: rack_, base }) => [rack_, base]), ...lane.gems.map((gem, j) => [gem, lane.tiles[j]])],
    pose(u, theme) {
      racks.forEach(({ rise, duct }, i) => {
        rise(phase(u, i * 0.1, 0.34 + i * 0.1))
        duct.grow(easeInOut(phase(u, 0.28 + i * 0.1, 0.5 + i * 0.1)))
      })
      f.forEach((value, j) => lane.lift(j, value, cue(u, j, f.length, 0.5, 1), theme))
    },
  }
}

/* ---------- 三種件數，同一個揹包 ---------- */

function setup(p: HeroPalette): Hero {
  const group = new Group()
  group.add(bench(p, 11.4, 3.9, p.shade('stone'), 0))
  const racks = DATA.items.map((_, i) => {
    const made = rack(p, i)
    made.group.position.set(-4.7 + i * 2.05, 0, 0.3)
    group.add(made.group)
    return made
  })
  const bag = pack(p, DATA.capacity)
  bag.group.position.set(2.6, 0, 0.1)
  group.add(bag.group)
  return {
    group,
    seconds: 4,
    parts: [...racks.map(({ group: rack_ }) => [rack_]), [bag.group]],
    anchors: { ...Object.fromEntries(racks.map(({ back }, i) => [i, back])), 3: [bag.bag] },
    pose(u, theme) {
      racks.forEach(({ rise }, i) => rise(phase(u, i * 0.12, 0.55 + i * 0.12)))
      bag.pose(phase(u, 0.35, 1), theme)
    },
  }
}

/* ---------- 三條軌道：滑塊走的方向不同，終點同一格 ---------- */

function dispatch(p: HeroPalette): Hero {
  const group = new Group()
  const unit = 0.86
  const cells = 6
  const x = (c: number) => (c - (cells - 1) / 2) * unit - 0.9
  const tones = ['chosen', 'current', 'source'] as const
  const lanes = tones.map((tone, r) => {
    const z = (r - 1) * 1.75
    const y = (2 - r) * 0.5
    const lane = new Group()
    lane.position.set(0, y, z)
    lane.add(bench(p, cells * unit + 0.3, 1.1, p.shade('stone'), 0.42).translateX(-0.9))
    const tiles = Array.from({ length: cells }, (_, c) => {
      const tile = block(p, unit - 0.1, 0.2, 0.86, c % 2 ? p.pale('stone') : p.soft('stone'), r * 7 + c)
      tile.position.set(x(c), 0.01, 0)
      lane.add(tile)
      return tile
    })
    const color = stained(p, tone, 'stone', 0.3)
    // 有限件拆成 1、2 兩包各走一趟，其餘只有一塊。
    const blocks = (r === 2 ? [1, 2] : [1]).map((size, k) => {
      const body = ingot(p, size, 0.52, color, r * 3 + k, { high: 0.46, deep: 0.56 })
      body.position.set(0, 0.12, 0)
      lane.add(body)
      return body
    })
    const forward = r === 1
    const arrow = new Duct(p, forward
      ? [v(x(0), 0.95), v(x(1.6), 1.1), v(x(3.4), 1.1), v(x(5), 0.95)]
      : [v(x(5), 0.95), v(x(3.4), 1.1), v(x(1.6), 1.1), v(x(0), 0.95)], stained(p, tone), 0.075, r + 2)
    lane.add(arrow)
    group.add(lane)
    return { lane, tiles, blocks, arrow, forward, y, z }
  })
  const goal = beacon(p, 0.56, p.crystal(), 0.9, 5)
  goal.group.position.set(3.75, -0.4, 0)
  group.add(goal.group)
  const feeds = lanes.map(({ y, z }, r) => {
    const duct = new Duct(p, [v(x(5) + 0.62, y + 0.05, z), v(x(5) + 1.3, y + 0.1, z), v(2.6, 1.05, z * 0.35), v(3.3, 1.05, z * 0.12)], stained(p, tones[r]), 0.06, r + 6)
    group.add(duct)
    return duct
  })

  return {
    group,
    seconds: 5.4,
    parts: [...lanes.map(({ lane }, r) => [lane, feeds[r]]), [goal.group]],
    anchors: Object.fromEntries(lanes.map(({ tiles }, r) => [r, [tiles[0]]])),
    told: () => true,
    pose(u, theme) {
      lanes.forEach(({ blocks, arrow, forward, tiles }, r) => {
        const t = phase(u, r * 0.22, 0.4 + r * 0.22)
        arrow.grow(easeInOut(t))
        const along = blocks.map((_, k) => easeInOut(cue(t, k, blocks.length, 0, 1)))
        blocks.forEach((body, k) => {
          const start = forward ? 0 : cells - 1
          const end = forward ? cells - 1 : k * 1.4
          body.position.x = x(start + (end - start) * along[k])
        })
        tiles.forEach((tile, c) => {
          const reach = (cells - 1) * along[0]
          const d = Math.abs((forward ? reach : cells - 1 - reach) - c)
          for (const mesh of tile.children) glow(mesh as never, theme.accent, Math.max(0, 1 - d) * 0.4 * bump(t))
        })
        feeds[r].grow(easeInOut(phase(u, 0.36 + r * 0.2, 0.56 + r * 0.2)))
      })
      const done = phase(u, 0.8, 1)
      goal.gem.scale.setScalar(0.65 + 0.35 * settle(done))
      glow(goal.gem, theme.accent, bump(done) * 0.8 + 0.12)
    },
  }
}

/* ---------- 兩次快照：完全件在本行往右一跳一跳抬高 ---------- */

function trace(p: HeroPalette): Hero {
  const [before, after] = snapshots()
  const second = DATA.items[1]
  const most = Math.max(...after)
  const group = new Group()
  const unit = 1.02
  const back = columns(p, before, unit, { most, high: 1.7, seed: 2 })
  back.group.position.set(0, 0.95, -1.35)
  const front = columns(p, after, unit, { most, high: 1.7, seed: 5, tone: (j) => (after[j] > before[j] ? p.pale('stone') : p.deep('stone')) })
  front.group.position.set(0, 0, 1.15)
  group.add(back.group, front.group)
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.15, 0.36, side + 4)
    post.position.set(side * 3.9, -0.62, -1.35)
    group.add(post)
  }
  // f[8] 的來路：每一跳都是物品 2。
  const hops: number[] = []
  for (let j = after.length - 1; j >= second.w && after[j - second.w] + second.v === after[j]; j -= second.w) hops.unshift(j)
  const ducts = hops.map((j, i) => {
    const tip = (c: number) => v(front.x(c), 0.2 + front.tall(after[c]), 1.15)
    const duct = new Duct(p, over(tip(j - second.w), tip(j).add(v(-0.06, 0.04)), 0.55, 0.45), stained(p, 'chosen'), 0.075, i + 3)
    group.add(duct)
    return duct
  })

  return {
    group,
    seconds: 5,
    parts: [...back.gems.map((gem, j) => [gem, back.tiles[j]]), ...front.gems.map((gem, j) => [gem, front.tiles[j]])],
    anchors: Object.fromEntries([...back.tiles, ...front.tiles].map((tile, i) => [i, [tile]])),
    told: () => true,
    pose(u, theme) {
      // 01 件倒序寫，完全件正序寫。
      before.forEach((value, j) => back.lift(j, value, cue(u, before.length - 1 - j, before.length, 0, 0.36), theme))
      after.forEach((value, j) => front.lift(j, value, cue(u, j, after.length, 0.36, 0.86), theme))
      ducts.forEach((duct, i) => duct.grow(easeInOut(phase(u, 0.62 + i * 0.16, 0.82 + i * 0.16))))
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.34, yaw: 0.16 }],
  setup: [setup, { pitch: 0.3, yaw: 0.05, floor: -0.28 }],
  dispatch: [dispatch, { pitch: 0.52, yaw: 0, room: [16, 60, 16, 128] }],
  trace: [trace, { pitch: 0.4, yaw: 0.06, room: [14, 14, 14, 14] }],
})
