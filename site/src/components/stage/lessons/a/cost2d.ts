import { Group } from 'three'
import { bench, block, bump, cue, Duct, over, seated, settle, stack, stained, strip, v } from '../../diagrams/parts.ts'
import { easeInOut, lerp, phase } from '../../kit.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { rail } from '../../scenes/joinery.ts'
import { itemPiece } from '../../scenes/pieces.ts'
import { satchel } from '../../scenes/satchel.ts'
import { lesson } from '../kit.ts'
import { beacon, board, columnGeometry, gauge, itemTone } from '../props.ts'
import { cell, DATA, layers, NODES } from './cost2d.nodes.ts'

/* ---------- 頁首：兩層狀態平面，下層是第一件之後，上層是第二件之後 ---------- */

function top(p: HeroPalette): Hero {
  const { a: wide, b: deep } = DATA.top
  const [, one, two] = layers()
  const most = Math.max(...two.flat())
  const group = new Group()
  const unit = 1.16
  const lift = 2.55
  const planes = [one, two].map((table, layer) => {
    const plate = board(p, wide + 1, deep + 1, unit, (x, y) => ((x + y) % 2 ? p.pale('stone') : p.soft('stone')), { legs: layer === 0 ? 0.42 : 0, seed: layer + 2 })
    // 上層往後退，兩層的格子都看得到。
    const shift = v(layer * 1.35, layer * lift, layer * -2.1)
    plate.group.position.copy(shift)
    group.add(plate.group)
    const gems = table.map((row, x) => row.map((value, y) => {
      const gem = p.carve(columnGeometry(0.27, layer * 20 + x * 5 + y), layer === 0 ? p.pale('crystal') : p.crystal())
      gem.position.copy(plate.at(x, y, 0.12))
      plate.group.add(gem)
      return { gem, tall: value === 0 ? 0.05 : 0.14 + (value / most) * 1.25 }
    }))
    return { plate, gems, shift }
  })
  for (const [dx, dz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const post = block(p, 0.26, lift + 0.18, 0.26, p.pale('stone'), dx * 3 + dz + 9)
    post.position.set(1.35 + dx * 2.15, (lift - 0.42) / 2 - 0.2, -2.1 + dz * 2.15)
    group.add(post)
  }
  const { a, b } = DATA.items[1]
  const tip = (layer: number, x: number, y: number) => planes[layer].plate.at(x, y, 0.16 + planes[layer].gems[x][y].tall).add(planes[layer].shift)
  const take = new Duct(p, over(tip(0, wide - a, deep - b), tip(1, wide, deep).add(v(-0.1, 0.05, 0.05)), 1.1, 0.5), stained(p, 'chosen'), 0.085, 5)
  const stay = new Duct(p, over(tip(0, wide, deep), tip(1, wide, deep).add(v(0.16, -0.1, 0.1)), 0.1, 0.4), p.soft(), 0.055, 7)
  group.add(take, stay)

  return {
    group,
    seconds: 6.5,
    parts: planes.flatMap(({ gems, plate }) => gems.flatMap((row, x) => row.map(({ gem }, y) => [gem, plate.tiles[x][y]]))),
    pose(u, theme) {
      planes.forEach(({ gems }, layer) => gems.forEach((row, x) => row.forEach(({ gem, tall }, y) => {
        const last = x === wide && y === deep && layer === 1
        const t = last ? phase(u, 0.86, 1) : cue(u, x + y, wide + deep + 1, layer * 0.36, 0.4 + layer * 0.36)
        gem.scale.y = lerp(0.05, tall, settle(t))
        glow(gem, theme.accent, bump(t) * 0.7 + (last ? t * 0.25 : 0))
      })))
      stay.grow(easeInOut(phase(u, 0.6, 0.76)))
      take.grow(easeInOut(phase(u, 0.68, 0.9)))
    },
  }
}

/* ---------- 每件貨壓著兩摞費用，揹包有兩根互不相通的尺 ---------- */

function setup(p: HeroPalette): Hero {
  const group = new Group()
  group.add(bench(p, 11, 3.7, p.shade('stone'), 0))
  const second = stained(p, 'source', 'stone', 0.24)
  const loads = DATA.items.map(({ a, b }, i) => {
    const load = new Group()
    load.position.set(-4.0 + i * 2.7, 0, 0.2)
    const left = stack(p, a, 0.48, p.pale('stone'), i + 1, 0.24)
    const right = stack(p, b, 0.48, second, i + 4, 0.24)
    left.group.position.x = -0.56
    right.group.position.x = 0.56
    const beam = block(p, 2.2, 0.16, 0.8, p.deep('stone'), i + 2)
    const high = Math.max(left.top, right.top) + 0.08
    beam.position.y = high
    // 較矮的一摞用銅柱補到橫板，看得出兩邊份量不同。
    for (const [side, own] of [[-0.56, left.top], [0.56, right.top]]) if (own < high - 0.12) load.add(rail(p, v(side, own), v(side, high), 0.07))
    const piece = itemPiece(p, i, 0.46, itemTone(p, i), p.brass())
    load.add(left.group, right.group, beam, piece)
    group.add(load)
    return { load, left, right, beam, piece, high }
  })
  const { bag, open } = satchel(p, { cloth: p.pale(), side: p.bold(), leather: p.deep('bark'), dark: p.shade(), roll: p.soft() })
  bag.scale.setScalar(0.84)
  bag.position.set(2.65, 0, 0.1)
  bag.rotation.y = -0.1
  group.add(bag)
  const gauges = [DATA.a, DATA.b].map((limit, k) => {
    const ruler = gauge(p, limit, 0.5, k === 0 ? p.pale('stone') : second)
    ruler.group.position.set(k === 0 ? 0.62 : 4.75, 0, 0.5)
    group.add(ruler.group)
    return ruler
  })

  return {
    group,
    seconds: 4,
    parts: [...loads.map(({ load }) => [load]), ...gauges.map(({ group: ruler }) => [ruler])],
    pose(u, theme) {
      loads.forEach(({ left, right, beam, piece, high }, i) => {
        const t = phase(u, i * 0.14, 0.6 + i * 0.14)
        left.rise(phase(t, 0, 0.5))
        right.rise(phase(t, 0.15, 0.65))
        const down = settle(phase(t, 0.5, 0.8))
        beam.position.y = high + (1 - down) * 0.7
        const last = settle(phase(t, 0.65, 1))
        piece.position.y = high + 0.62 + (1 - last) * 0.9
        piece.rotation.y = 0.5 + (1 - last)
      })
      open(easeInOut(phase(u, 0.3, 0.7)))
      gauges.forEach(({ fill }, k) => fill(phase(u, 0.45 + k * 0.15, 0.85 + k * 0.15), theme))
    },
  }
}

/* ---------- 一條線長成一個平面 ---------- */

function dimension(p: HeroPalette): Hero {
  const group = new Group()
  const n = 5
  const unit = 0.92
  const line = strip(p, n, unit, (c) => (c % 2 ? p.pale('stone') : p.soft('stone')), { deep: 0.82, legs: 0.42, seed: 3 })
  line.group.position.set(-3.55, 0, 0)
  group.add(line.group)
  const plane = new Group()
  plane.position.set(2.9, 0, 0)
  plane.add(bench(p, n * unit + 0.3, n * unit + 0.3, p.shade('stone'), 0.42))
  const rows = Array.from({ length: n }, (_, r) => {
    const row = new Group()
    for (let c = 0; c < n; c++) {
      const tile = block(p, unit - 0.1, 0.2, unit - 0.1, (r + c) % 2 ? p.pale('stone') : p.soft('stone'), r * 9 + c)
      tile.position.set((c - (n - 1) / 2) * unit, 0, 0)
      row.add(tile)
    }
    plane.add(row)
    return row
  })
  group.add(plane)
  const edge = (n * unit) / 2 + 0.42
  const axisX = new Duct(p, [v(2.9 - edge, 0.2, -edge + 0.3), v(2.9 - edge, 0.2, -0.8), v(2.9 - edge, 0.2, 0.8), v(2.9 - edge, 0.2, edge - 0.1)], p.brass(), 0.07, 3)
  const axisY = new Duct(p, [v(2.9 - edge + 0.3, 0.2, edge), v(2.1, 0.2, edge), v(3.7, 0.2, edge), v(2.9 + edge - 0.1, 0.2, edge)], p.brass(), 0.07, 5)
  const grow = new Duct(p, [v(-1.15, 0.75, 0), v(-0.8, 1.05, 0), v(-0.4, 1.05, 0), v(0.02, 0.75, 0)], p.bold(), 0.09, 7)
  const gemA = seated(p, 0.3, p.crystal(), 4)
  gemA.group.position.set(line.x(3), 0.11, 0)
  line.group.add(gemA.group)
  const gemB = seated(p, 0.32, p.crystal(), 6)
  gemB.group.position.set(1 * unit, 0.11, -1 * unit)
  plane.add(gemB.group)
  group.add(axisX, axisY, grow)

  return {
    group,
    seconds: 4.4,
    parts: [[line.group], [plane], [axisX], [axisY]],
    anchors: { 0: [gemA.group], 1: [gemB.group] },
    pose(u, theme) {
      line.tiles.forEach((tile, c) => { tile.position.y = (1 - settle(cue(u, c, n, 0, 0.3))) * 0.5 })
      grow.grow(easeInOut(phase(u, 0.24, 0.44)))
      rows.forEach((row, r) => {
        // 每一行都從第一行抽出來。
        const t = easeInOut(phase(u, 0.36, 0.44 + r * 0.09))
        row.position.set(0, 0.01 + bump(t) * 0.3 * Math.sign(r), lerp(-2, r - 2, t) * unit)
      })
      axisX.grow(easeInOut(phase(u, 0.68, 0.88)))
      axisY.grow(easeInOut(phase(u, 0.74, 0.94)))
      const seat = settle(phase(u, 0.84, 1))
      gemA.gem.scale.setScalar(0.7 + 0.3 * settle(phase(u, 0.1, 0.3)))
      gemB.gem.scale.setScalar(0.7 + 0.3 * seat)
      glow(gemB.gem, theme.accent, bump(phase(u, 0.84, 1)) * 0.8 + 0.1)
    },
  }
}

/* ---------- 一次退兩個方向 ---------- */

function decision(p: HeroPalette): Hero {
  const { x, y, a, b } = cell()
  const group = new Group()
  const plate = board(p, x + 1, y + 1, 1, (r, c) => (r === x && c === y ? p.bold('stone') : r === x - a && c === y - b ? p.pale('stone') : (r + c) % 2 ? p.soft('stone') : p.deep('stone')), { seed: 5 })
  group.add(plate.group)
  const seat = (r: number, c: number, size: number, seed: number) => {
    const made = seated(p, size, p.crystal(), seed)
    made.group.position.copy(plate.at(r, c))
    group.add(made.group)
    return made
  }
  const source = seat(x - a, y - b, 0.34, 3)
  const stay = seat(x, y, 0.34, 5)
  const goal = beacon(p, 0.52, p.crystal(), 1.35, 7)
  goal.group.position.set(4.6, -0.42, 0.4)
  group.add(goal.group)
  // 銅線沿格走：A 退 a 格、B 退 b 格。
  const corner = plate.at(x - a, y, 0.2)
  const legs = [
    new Duct(p, [plate.at(x, y, 0.2).add(v(0, 0, -0.42)), plate.at(x - a * 0.4, y, 0.2), plate.at(x - a * 0.7, y, 0.2), corner], p.brass(), 0.05, 2),
    new Duct(p, [corner, plate.at(x - a, y - b * 0.3, 0.2), plate.at(x - a, y - b * 0.5, 0.2), plate.at(x - a, y - b, 0.2).add(v(0.44))], p.brass(), 0.05, 3),
  ]
  const tip = goal.group.position.clone().add(v(0, goal.tip - 0.5, 0))
  const take = new Duct(p, over(plate.at(x - a, y - b, 0.95), tip.clone().add(v(-0.42, 0.15)), 1.5, 0.15), stained(p, 'chosen'), 0.085, 8)
  const keep = new Duct(p, over(plate.at(x, y, 0.95), tip.clone().add(v(-0.4, -0.4, 0.2)), 0.35, 0.2), p.soft(), 0.06, 9)
  const token = itemPiece(p, 1, 0.32, itemTone(p, 1), p.brass())
  take.way.getPoint(0.5, token.position)
  token.position.y += 0.34
  group.add(...legs, take, keep, token)

  return {
    group,
    seconds: 5,
    parts: [[source.group, plate.tiles[x - a][y - b]], [stay.group, plate.tiles[x][y]], [token, take], [goal.group]],
    anchors: { 0: [source.gem], 1: [plate.tiles[x][y]], 2: [token], 3: [goal.gem] },
    told: () => true,
    pose(u, theme) {
      legs[0].grow(easeInOut(phase(u, 0.06, 0.24)))
      legs[1].grow(easeInOut(phase(u, 0.24, 0.36)))
      glow(source.gem, theme.accent, bump(phase(u, 0.32, 0.5)) * 0.8 + 0.12)
      keep.grow(easeInOut(phase(u, 0.4, 0.58)))
      const t = easeInOut(phase(u, 0.48, 0.8))
      take.grow(t)
      token.scale.setScalar(0.6 + 0.4 * settle(phase(t, 0.4, 0.8)))
      const done = phase(u, 0.8, 1)
      goal.gem.scale.setScalar(0.65 + 0.35 * settle(done))
      glow(goal.gem, theme.accent, bump(done) * 0.8 + done * 0.24)
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.42, yaw: 0.42 }],
  setup: [setup, { pitch: 0.28, yaw: 0.04, floor: -0.28 }],
  dimension: [dimension, { pitch: 0.62, yaw: 0, room: [30, 14, 30, 14] }],
  decision: [decision, { pitch: 0.58, yaw: 0.1, room: [34, 30, 30, 14] }],
})
