import { Group } from 'three'
import { bench, bump, cue, Duct, over, seated, settle, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, phase } from '../../kit.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { arcade, rail } from '../../scenes/joinery.ts'
import { itemPiece } from '../../scenes/pieces.ts'
import { lesson } from '../kit.ts'
import { board, columnGeometry, goods, itemTone, pack } from '../props.ts'
import { best, DATA, last, NODES } from './complete.nodes.ts'

/* ---------- 頁首：一座容量高架，同一種物品一段接一段往右跳 ---------- */

function top(p: HeroPalette): Hero {
  const f = best()
  const chosen = last()
  const most = Math.max(...f)
  const group = new Group()
  const unit = 0.98
  const x = (j: number) => (j - (f.length - 1) / 2) * unit
  group.add(arcade(p, f.map((_, j) => x(j)), 1.5, 0.95, p.pale('stone'), p.deep('stone')))
  const tall = (value: number) => 0.16 + (value / most) * 2.5
  const gems = f.map((_, j) => {
    const cell = new Group()
    cell.position.set(x(j), 0.17, 0)
    const gem = p.carve(columnGeometry(0.31, j + 3), chosen[j] === 0 ? p.pale('crystal') : p.crystal())
    cell.add(gem)
    group.add(cell)
    return { cell, gem }
  })
  // 最優解的那條路：每一跳都是同一種物品。
  const hops: { from: number; to: number; item: number }[] = []
  for (let j = f.length - 1; chosen[j] >= 0; j -= DATA.items[chosen[j]].w) hops.unshift({ from: j - DATA.items[chosen[j]].w, to: j, item: chosen[j] })
  const ducts = hops.map((hop, i) => {
    const a = v(x(hop.from), 0.3 + tall(f[hop.from]), 0)
    const b = v(x(hop.to) - 0.08, 0.32 + tall(f[hop.to]), 0)
    const duct = new Duct(p, over(a, b, 0.85, 0.35), p.bold(), 0.075, i + 2)
    const token = itemPiece(p, hop.item, 0.24, itemTone(p, hop.item), p.brass())
    group.add(duct, token)
    return { duct, token }
  })

  return {
    group,
    seconds: 7,
    parts: gems.map(({ cell }) => [cell]),
    pose(u, theme, drift) {
      gems.forEach(({ gem }, j) => {
        const t = cue(u, j, f.length, 0, 0.62)
        gem.scale.y = 0.05 + (tall(f[j]) - 0.05) * settle(t)
        glow(gem, theme.accent, bump(t) * 0.7 + t * 0.1)
      })
      ducts.forEach(({ duct, token }, i) => {
        const t = easeInOut(phase(u, 0.5 + i * 0.15, 0.66 + i * 0.15))
        duct.grow(t)
        token.visible = t > 0.02
        duct.way.getPoint(0.5 * t, token.position)
        token.position.y += 0.26
        token.rotation.y = drift * 0.3 + i + t * 2
      })
    },
  }
}

/* ---------- 兩種物品各有一條取不完的滑軌 ---------- */

function setup(p: HeroPalette): Hero {
  const { items, capacity } = DATA
  const group = new Group()
  group.add(bench(p, 9.4, 4, p.shade('stone'), 0))
  const racks = items.map(({ w }, i) => {
    const rack = new Group()
    rack.position.set(-3.6 + i * 2.1, 0, 0)
    // 前面這件標出重量，後面同款的一路排到軌道盡頭。
    const front = goods(p, i, w)
    front.group.position.z = 1.05
    rack.add(front.group)
    for (const side of [-0.34, 0.34]) rack.add(rail(p, v(side, 0.34, 0.35), v(side, 2.1, -1.75), 0.034))
    const spare = [0, 1, 2, 3].map((k) => {
      const piece = itemPiece(p, i, 0.34 - k * 0.03, itemTone(p, i), p.brass())
      piece.position.set(0, 0.86 + k * 0.42, 0.12 - k * 0.5)
      rack.add(piece)
      return piece
    })
    group.add(rack)
    return { rack, front, spare }
  })
  const bag = pack(p, capacity)
  bag.group.position.set(1.75, 0, 0.1)
  group.add(bag.group)

  return {
    group,
    seconds: 4,
    parts: [...racks.map(({ rack }) => [rack]), [bag.group]],
    anchors: { 0: [racks[0].spare[3]], 1: [racks[1].spare[3]], 2: [bag.bag] },
    pose(u, theme) {
      racks.forEach(({ front, spare }, i) => {
        front.drop(phase(u, i * 0.12, 0.45 + i * 0.12))
        spare.forEach((piece, k) => {
          const t = settle(cue(u, k, 4, 0.2 + i * 0.12, 0.75 + i * 0.12))
          // 沿軌道滑下來就位。
          piece.position.set(0, 0.86 + k * 0.42 + (1 - t) * 0.5, 0.12 - k * 0.5 - (1 - t) * 0.6)
          piece.scale.setScalar(0.7 + 0.3 * t)
        })
      })
      bag.pose(phase(u, 0.35, 1), theme)
    },
  }
}

/* ---------- 「取」的來源：01 在上一行，完全在本行 ---------- */

function reuse(p: HeroPalette): Hero {
  const group = new Group()
  const quiet = p.deep('stone')
  const lit = p.pale('stone')
  const side = (dx: number, complete: boolean) => {
    const plate = board(p, 2, 4, 1.12, (r, c) => (c === 3 || (c === 1 && (complete ? r === 1 : r === 0)) ? lit : quiet), { seed: complete ? 4 : 2 })
    plate.group.position.x = dx
    group.add(plate.group)
    const spot = (r: number, c: number, y = 0.11) => plate.at(r, c, y).add(v(dx))
    const seat = (r: number, c: number, size: number, seed: number) => {
      const made = seated(p, size, p.crystal(), seed)
      made.group.position.copy(spot(r, c))
      group.add(made.group)
      return made
    }
    const above = seat(0, 3, 0.36, 3)
    const source = seat(complete ? 1 : 0, 1, 0.36, 5)
    const answer = seat(1, 3, 0.46, 7)
    const skip = new Duct(p, [spot(0, 3, 0.95).add(v(0.1, 0, 0.12)), spot(0, 3, 1.55).add(v(0.2, 0, 0.4)), spot(1, 3, 1.75).add(v(0.2, 0, -0.1)), spot(1, 3, 1.2).add(v(0.1))], p.soft(), 0.055, 4)
    const take = new Duct(p, over(spot(complete ? 1 : 0, 1, 0.95), spot(1, 3, 1.05).add(v(-0.3)), 0.75, complete ? 0.1 : 0.2), stained(p, complete ? 'chosen' : 'source', 'paper'), 0.08, complete ? 9 : 6)
    group.add(skip, take)
    return { above, source, answer, skip, take, tiles: plate.tiles }
  }
  const zero = side(-2.6, false)
  const full = side(2.6, true)
  const both = [zero, full]

  return {
    group,
    seconds: 5,
    parts: [
      [zero.source.group, zero.tiles[0][1]], [zero.above.group, zero.tiles[0][3]], [zero.answer.group, zero.tiles[1][3], zero.take],
      [full.above.group, full.tiles[0][3]], [full.source.group, full.tiles[1][1]], [full.answer.group, full.tiles[1][3], full.take],
    ],
    anchors: { 2: [zero.tiles[1][3]], 4: [full.tiles[1][1]], 5: [full.tiles[1][3]] },
    told: () => true,
    pose(u, theme) {
      both.forEach(({ above, source, answer, skip, take }, i) => {
        const t = phase(u, i * 0.42, 0.55 + i * 0.42)
        skip.grow(easeInOut(phase(t, 0, 0.4)))
        take.grow(easeInOut(phase(t, 0.22, 0.8)))
        glow(source.gem, theme.accent, 0.12 + bump(phase(t, 0.1, 0.5)) * 0.8)
        glow(above.gem, theme.accent, 0.12)
        const done = phase(t, 0.74, 1)
        answer.gem.scale.setScalar(0.6 + 0.4 * settle(done))
        glow(answer.gem, theme.accent, bump(done) * 0.8 + done * 0.24)
      })
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.24, yaw: 0.34 }],
  setup: [setup, { pitch: 0.3, yaw: 0.06, floor: -0.28 }],
  reuse: [reuse, { pitch: 0.62, yaw: -0.1, room: [34, 14, 34, 14] }],
})
