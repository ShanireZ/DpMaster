import { Group } from 'three'
import type { Vector3 } from 'three'
import type { Craft } from '../../craft.ts'
import { bench, block, bump, cue, Duct, medal, over, seated, settle, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, facet, lerp, phase, tileGeometry } from '../../kit.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { brassFrame, pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { board, columnGeometry, glyph } from '../props.ts'
import { cell, counts, DATA, NODES, splits } from './count.nodes.ts'

/** 一座石樓梯，每級的磚面在 y = i·rise + 0.12；右側一道銅扶手。 */
function flight(p: HeroPalette, count: number, unit: number, rise: number, deep: number, tone: (i: number) => Craft): { group: Group; tiles: Group[]; spot: (i: number, y?: number) => Vector3 } {
  const group = new Group()
  const spot = (i: number, y = 0.12) => v((i - (count - 1) / 2) * unit, i * rise + y, 0)
  const tiles = Array.from({ length: count }, (_, i) => {
    const high = i * rise + 0.5
    const step = p.carve(facet(tileGeometry(unit + 0.01, high, deep, 0.05), i + 3, 0, 0.2), i % 2 ? p.shade('stone') : p.deep('stone'))
    step.position.copy(spot(i, 0)).setY(i * rise - high / 2)
    const nose = brassFrame(p, unit - 0.02, deep, 0.1)
    nose.position.copy(spot(i, -0.07))
    const tile = block(p, unit - 0.2, 0.2, deep - 0.22, tone(i), i + 5)
    tile.position.copy(spot(i, 0.02))
    group.add(step, nose, tile)
    return tile
  })
  const back = -deep / 2 - 0.02
  const posts = [0, count - 1].map((i) => {
    const post = pedestal(p, p.soft('stone'), 1.15, 0.24, i + 4)
    post.position.copy(spot(i, 0)).setZ(back + 0.16)
    group.add(post)
    return spot(i, 1.18).setZ(back + 0.16)
  })
  group.add(rail(p, posts[0], posts[1], 0.05))
  return { group, tiles, spot }
}

/** 樓梯上的方案數：每級一根晶柱，兩條來路匯進去。 */
function climb(p: HeroPalette, { last, thick }: { last: boolean; thick: number }): Hero {
  const f = counts()
  const n = f.length
  const { group, tiles, spot } = flight(p, n, 1.3, 0.42, 1.7, (i) => (i === n - 1 ? p.bold('stone') : last && i >= n - 3 ? stained(p, 'chosen', 'stone', 0.3) : p.pale('stone')))
  const tall = (value: number) => 0.2 + Math.sqrt(value) * 0.48
  const gems = f.map((value, i) => {
    const gem = p.carve(columnGeometry(0.34, i + 5), i === n - 1 || !last ? p.crystal() : p.pale('crystal'))
    gem.position.copy(spot(i))
    gem.scale.y = tall(value)
    group.add(gem)
    return gem
  })
  const tip = (i: number) => spot(i, 0.16 + tall(f[i]))
  const feeds = f.flatMap((_, i) => {
    if (i < 2 || (last && i < n - 1)) return []
    return [1, 2].map((stride) => {
      const goal = spot(i, 0.42).add(v(-0.34, stride === 1 ? 0 : 0.2, stride === 1 ? 0.3 : 0.1))
      const from = tip(i - stride)
      const duct = new Duct(p, stride === 1
        ? [from, from.clone().add(v(0.2, 0.42, 0.5)), goal.clone().add(v(-0.4, 0.4, 0.6)), goal]
        : over(from, tip(i).add(v(-0.08, 0.04)), 0.5, 0.1), stained(p, stride === 1 ? 'chosen' : 'source'), thick, i * 2 + stride)
      group.add(duct)
      return { duct, i, stride }
    })
  })
  return {
    group,
    seconds: last ? 4.4 : 6.5,
    parts: gems.map((gem, i) => [gem, tiles[i]]),
    anchors: last ? Object.fromEntries(gems.map((gem, i) => [i, [gem]])) : undefined,
    told: () => true,
    pose(u, theme) {
      const end = last ? 0.62 : 0.94
      f.forEach((value, i) => {
        const t = last && i === n - 1 ? phase(u, 0.8, 1) : cue(u, i, n, 0, end)
        gems[i].scale.y = lerp(0.05, tall(value), settle(t))
        glow(gems[i], theme.accent, bump(t) * 0.7)
      })
      feeds.forEach(({ duct, i, stride }) => duct.grow(easeInOut(last ? phase(u, 0.5 + stride * 0.06, 0.78 + stride * 0.06) : cue(u, i - 1, n, 0.05, end + 0.06))))
    },
  }
}

const top = (p: HeroPalette): Hero => climb(p, { last: false, thick: 0.05 })
const stairs = (p: HeroPalette): Hero => climb(p, { last: true, thick: 0.09 })

/* ---------- 兩條一樣的流水線，只換掉兩個零件 ---------- */

function swap(p: HeroPalette): Hero {
  const group = new Group()
  const x = [-3.1, 0, 3.1]
  const rows = [0, 1].map((r) => {
    const place = v(0, r === 0 ? 1.0 : 0, r === 0 ? -1.5 : 1.35)
    const tray = bench(p, 8.2, 1.5, p.shade('stone'), r === 0 ? 0 : 0.42)
    tray.position.copy(place)
    group.add(tray)
    if (r === 0) for (const side of [-1, 1]) {
      const post = pedestal(p, p.soft('stone'), 1.22, 0.44, side + 5)
      post.position.copy(place).add(v(side * 3.4, -1.48))
      group.add(post)
    }
    const seats = x.map((at, k) => {
      const tile = block(p, 1.6, 0.22, 1.28, k === 2 ? p.pale('stone') : r === 1 ? stained(p, 'chosen', 'stone', 0.32) : p.soft('stone'), r * 3 + k + 1)
      tile.position.copy(place).add(v(at, 0.06))
      group.add(tile)
      return tile
    })
    // 地基：最優從空的銅托開始，計數從一顆晶體開始。
    const base = seated(p, 0.42, r === 0 ? p.shade('stone') : p.crystal(), r + 3)
    base.group.position.copy(place).add(v(x[0], 0.17))
    base.gem.visible = r === 1
    const face = medal(p, 0.6, r === 0 ? p.soft() : p.bold())
    const sign = glyph(p, r, 0.76)
    sign.position.z = 0.28
    face.add(sign)
    face.position.copy(place).add(v(x[1], 0.8))
    const goal = new Group()
    goal.position.copy(place).add(v(x[2], 0.17))
    // 結果：最優只剩一根高柱，計數是一把並排的細柱。
    const sticks = (r === 0 ? [[0, 0, 1.15]] : [[-0.45, 0.05, 0.8], [-0.15, -0.2, 0.8], [0.15, 0.12, 0.8], [0.45, -0.1, 0.8]]).map(([dx, dz, high], i) => {
      const gem = p.carve(columnGeometry(r === 0 ? 0.36 : 0.17, i + 4), p.crystal())
      gem.position.set(dx, 0, dz)
      goal.add(gem)
      return { gem, high }
    })
    group.add(base.group, face, goal)
    const ducts = [0, 1].map((k) => {
      const a = place.clone().add(v(x[k] + 0.72, 0.62))
      const b = place.clone().add(v(x[k + 1] - 0.72, 0.62))
      const duct = new Duct(p, over(a, b, 0.26, 0.1), r === 0 ? p.soft() : stained(p, 'chosen'), 0.08, r * 2 + k + 3)
      group.add(duct)
      return duct
    })
    return { seats, base, face, goal, sticks, ducts }
  })
  return {
    group,
    seconds: 4.6,
    parts: rows.flatMap(({ seats, base, face, goal, ducts }) => [[base.group, seats[0]], [face, seats[1], ducts[0]], [goal, seats[2], ducts[1]]]),
    anchors: Object.fromEntries(rows.flatMap(({ base, face, goal }, r) => [[r * 3, [base.group]], [r * 3 + 1, [face]], [r * 3 + 2, [goal]]])),
    told: () => true,
    pose(u, theme) {
      rows.forEach(({ base, face, sticks, ducts }, r) => {
        const t = phase(u, r * 0.3, 0.68 + r * 0.32)
        base.gem.position.y = 0.42 * 1.2 + (1 - settle(phase(t, 0, 0.3))) * 0.9
        ducts[0].grow(easeInOut(phase(t, 0.16, 0.44)))
        face.rotation.y = (1 - settle(phase(t, 0.28, 0.6))) * -1.7
        ducts[1].grow(easeInOut(phase(t, 0.5, 0.78)))
        sticks.forEach(({ gem, high }, i) => {
          const k = cue(t, i, sticks.length, 0.68, 1)
          gem.scale.y = lerp(0.05, high, settle(k))
          glow(gem, theme.accent, bump(k) * 0.7)
        })
      })
    },
  }
}

/* ---------- 拆數的表：左邊一格加上往上三排的一格 ---------- */

function partition(p: HeroPalette): Hero {
  const { total, largest } = DATA
  const t = splits()
  const unit = 1.2
  const kind = (i: number, j: number) => (i === total && j === largest ? 'goal' : (i === total && j === largest - 1) || (i === total - largest && j === largest) ? 'source' : 'rest')
  const plate = board(p, total + 1, largest + 1, unit, (i, j) => (kind(i, j) === 'goal' ? p.bold('stone') : kind(i, j) === 'source' ? stained(p, 'chosen', 'stone', 0.28) : i === 0 || j === 0 ? p.deep('stone') : (i + j) % 2 ? p.soft('stone') : p.pale('stone')), { seed: 3 })
  const { group } = plate
  const tall = (value: number) => (value === 0 ? 0.05 : 0.14 + value * 0.24)
  const gems = t.map((row, i) => row.map((value, j) => {
    const gem = p.carve(columnGeometry(0.32, cell(i, j) + 1), kind(i, j) === 'rest' ? p.pale('crystal') : p.crystal())
    gem.position.copy(plate.at(i, j, 0.12))
    gem.scale.y = tall(value)
    group.add(gem)
    return gem
  }))
  const tip = (i: number, j: number) => plate.at(i, j, 0.2 + tall(t[i][j]))
  const goal = tip(total, largest)
  const left = new Duct(p, over(tip(total, largest - 1), goal.clone().add(v(-0.1, 0.04)), 0.5, 0.1), stained(p, 'chosen'), 0.08, 3)
  const up = new Duct(p, over(tip(total - largest, largest), goal.clone().add(v(0.06, 0.06, -0.08)), 0.95), stained(p, 'chosen'), 0.08, 5)
  group.add(left, up)
  return {
    group,
    seconds: 4.8,
    parts: gems.flatMap((row, i) => row.map((gem, j) => [gem, plate.tiles[i][j]])),
    told: () => true,
    pose(u, theme) {
      gems.forEach((row, i) => row.forEach((gem, j) => {
        const mine = kind(i, j) === 'goal'
        const k = mine ? phase(u, 0.82, 1) : phase(u, (i + j) * 0.05, (i + j) * 0.05 + 0.18)
        gem.scale.y = lerp(0.05, tall(t[i][j]), settle(k))
        glow(gem, theme.accent, mine ? bump(k) * 0.8 + k * 0.1 : 0)
      }))
      left.grow(easeInOut(phase(u, 0.54, 0.76)))
      up.grow(easeInOut(phase(u, 0.6, 0.84)))
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.2, yaw: -0.3 }],
  swap: [swap, { pitch: 0.36, yaw: 0, room: [26, 14, 14, 14] }],
  stairs: [stairs, { pitch: 0.2, yaw: -0.16, room: [30, 24, 14, 14] }],
  partition: [partition, { pitch: 0.62, yaw: -0.24, room: [14, 76, 34, 14] }],
})
