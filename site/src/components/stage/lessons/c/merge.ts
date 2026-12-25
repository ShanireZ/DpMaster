import { Group } from 'three'
import { bench, block, bump, cue, Duct, medal, over, seated, settle, shine, stained, strip, v } from '../../diagrams/parts.ts'
import { easeInOut, phase } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { brassFrame, pedestal } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { bow, columnGeometry, columns, ingot, itemTone, sign } from '../props.ts'
import { choice, DATA, NODES, tower } from './merge.nodes.ts'

/* ---------- 頁首：相等的兩段併成上面一塊，一路壘成塔 ---------- */

function top(p: HeroPalette): Hero {
  const pieces = tower()
  const n = DATA.tower.length
  const unit = 1.6
  const rise = 1.02
  const high = 0.62
  const group = new Group()
  group.add(bench(p, n * unit + 0.5, 1.9, p.shade('stone')))
  const x = (l: number, r: number) => ((l + r) / 2 - (n - 1) / 2) * unit
  const y = (level: number) => 0.12 + level * rise
  const slabs = pieces.map(({ l, r, value, level, from: pair }, id) => {
    const wide = (r - l + 1) * unit - 0.16 - level * 0.1
    const slab = new Group()
    const body = block(p, wide, high, 1.5 - level * 0.14, itemTone(p, [1, 2, 0, 3][value - 1])('stone'), id + 3)
    body.position.y = high / 2
    const band = brassFrame(p, wide, 1.5 - level * 0.14, 0.1)
    band.position.y = 0.06
    slab.add(body, band)
    // 塊上嵌幾顆晶體，就是幾。
    for (let k = 0; k < value; k++) {
      const gem = p.carve(columnGeometry(0.11, k + id), p.crystal())
      gem.position.set((k - (value - 1) / 2) * 0.32, high, 0.2)
      gem.scale.y = 0.26
      slab.add(gem)
    }
    slab.position.x = x(l, r)
    group.add(slab)
    // 跨過高低差的銅柱：讓上面那塊穩穩站在左右兩段上。
    const props = (pair ?? []).map((from, k) => {
      const base = pieces[from]
      const reach = (level - base.level - 1) * rise + rise - high
      const post = pedestal(p, p.brass(), reach, 0.17, id + k)
      post.position.set(x(base.l, base.r), y(base.level) + high, -0.28)
      group.add(post)
      return post
    })
    return { slab, props, level }
  })
  const last = Math.max(...pieces.map(({ level }) => level))
  return {
    group,
    seconds: 6,
    parts: slabs.map(({ slab }) => [slab]),
    told: () => true,
    pose(u, theme) {
      slabs.forEach(({ slab, props, level }, id) => {
        const wait = level === 0 ? id * 0.03 : 0.24 + ((level - 1) / last) * 0.72
        const t = phase(u, wait, wait + 0.22)
        slab.visible = t > 0
        slab.position.y = y(level) + (1 - settle(t)) * 1
        for (const post of props) post.visible = t > 0.2
        shine([slab], theme.accent, level > 0 ? bump(t) * 0.35 : 0)
      })
    },
  }
}

/* ---------- 只能從兩端拿 ---------- */

function ends(p: HeroPalette): Hero {
  const { row } = DATA
  const n = row.length
  const group = new Group()
  const line = columns(p, row, 1.35, { high: 1.7, deep: 1.05, seed: 5, tone: (i) => (i === 0 || i === n - 1 ? stained(p, 'chosen', 'stone', 0.36) : p.pale('stone')), gem: (i) => (i === 0 || i === n - 1 ? p.crystal() : p.pale('crystal')) })
  group.add(line.group)
  const hands = [-1, 1].map((side) => {
    const dish = sign(p, 0.5, side < 0 ? p.bold() : p.soft(), 0.55, side + 4)
    dish.group.position.set(side * 4.15, -0.42, 0.5)
    group.add(dish.group)
    const i = side < 0 ? 0 : n - 1
    const tip = v(line.x(i) + side * 0.05, 0.86 + line.tall(row[i]), 0)
    const duct = new Duct(p, over(tip, v(side * 4.1, dish.top - 0.3, 0.45), 0.7), stained(p, 'chosen'), 0.1, side + 5)
    group.add(duct)
    return { dish, duct }
  })
  const cage = brassFrame(p, (n - 2) * 1.35, 1.12, 0.3)
  cage.position.y = 0.03
  group.add(cage)
  return {
    group,
    seconds: 3.8,
    parts: [...line.gems.map((gem, i) => [gem, line.tiles[i]]), ...hands.map(({ dish }) => [dish.group])],
    told: () => true,
    pose(u, theme) {
      row.forEach((value, i) => line.lift(i, value, cue(u, i, n, 0, 0.5), theme))
      hands.forEach(({ dish, duct }, k) => {
        duct.grow(easeInOut(phase(u, 0.4 + k * 0.16, 0.76 + k * 0.16)))
        const t = phase(u, 0.7 + k * 0.14, 0.86 + k * 0.14)
        dish.face.rotation.y = (1 - settle(t)) * -0.9
        shine([dish.face], theme.accent, bump(t) * 0.35)
      })
    },
  }
}

/* ---------- 拿一端，剩下的交給對手 ---------- */

function shrink(p: HeroPalette): Hero {
  const { row } = DATA
  const n = row.length
  const { net, best } = choice()
  const unit = 1.02
  const group = new Group()
  const goal = seated(p, 0.44, p.crystal(), 4)
  const plate = block(p, 1.5, 0.3, 1.4, p.bold('stone'), 5)
  plate.position.set(0, -0.2, 2)
  goal.group.position.set(0, -0.04, 2)
  group.add(goal.group, plate)
  const sides = net.map((value, k) => {
    const x0 = k === 0 ? -2.6 : 2.6
    const picked = value === best
    const line = strip(p, n, unit, (i) => (i === (k === 0 ? 0 : n - 1) ? stained(p, 'chosen', 'stone', picked ? 0.3 : 0.6) : p.deep('stone')), { deep: 1.15, seed: k + 3 })
    line.group.position.set(x0, 0.5, -0.9)
    group.add(line.group)
    const own = x0 + line.x(k === 0 ? 0 : n - 1)
    const rest = ingot(p, n - 1, unit, p.pale('stone'), k + 5, { high: 0.44, deep: 0.86 })
    rest.position.set(x0 + (k === 0 ? 0.5 : -0.5) * unit, 0.62, -0.9)
    const taken = p.carve(columnGeometry(0.32, k + 6), picked ? p.crystal() : p.pale('crystal'))
    taken.scale.y = 0.3 + (k === 0 ? row[0] : row[n - 1]) * 0.24
    group.add(rest, taken)
    const duct = new Duct(p, [v(own, 0.5, -0.24), v(own, 0.3, 0.9), v(k === 0 ? -2 : 2, 0.2, 1.9), v(k === 0 ? -0.85 : 0.85, 0.12, 2)], picked ? stained(p, 'chosen') : p.soft(), picked ? 0.12 : 0.06, k + 3)
    group.add(duct)
    return { rest, taken, duct, own }
  })
  return {
    group,
    seconds: 4.2,
    parts: [...sides.map(({ rest }) => [rest]), ...sides.map(({ taken }) => [taken]), [goal.group, plate]],
    told: () => true,
    pose(u, theme) {
      sides.forEach(({ rest, taken, duct, own }, k) => {
        rest.position.y = 0.62 + (1 - settle(phase(u, k * 0.08, 0.28 + k * 0.08))) * 0.8
        const t = easeInOut(phase(u, 0.26 + k * 0.08, 0.52 + k * 0.08))
        taken.position.set(own, 0.62 + t * 0.34, -0.9)
        duct.grow(easeInOut(phase(u, 0.5 + k * 0.08, 0.8 + k * 0.08)))
      })
      const t = phase(u, 0.8, 1)
      goal.gem.position.y = 0.44 * 1.2 + (1 - settle(t)) * 0.7
      shine([goal.gem], theme.accent, bump(t) * 0.7)
    },
  }
}

/* ---------- 兩個 2 併成 3；1 和 3 併不了 ---------- */

function pair(p: HeroPalette): Hero {
  const [a, b, c] = DATA.small
  const unit = 1.7
  const group = new Group()
  const back = v(0, 1.25, -1.35)
  const front = v(0, 0, 1.2)
  for (const place of [back, front]) {
    const table = bench(p, 3 * unit + 0.3, 1.6, p.shade('stone'), place === front ? 0.42 : 0)
    table.position.copy(place)
    group.add(table)
  }
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.48, 0.44, side + 4)
    post.position.set(side * 2.1, -0.42, back.z)
    group.add(post)
  }
  const tone = (value: number) => itemTone(p, [1, 2, 0][value - 1])('stone')
  const stone = (value: number, cells: number, seed: number) => {
    const slab = block(p, cells * unit - 0.2, 0.62, 1.3, tone(value), seed)
    group.add(slab)
    return slab
  }
  const above = [a, b, c].map((value, i) => {
    const slab = stone(value, 1, i + 3)
    slab.position.copy(back).add(v((i - 1) * unit, 0.36))
    return slab
  })
  const stay = stone(a, 1, 7)
  const made = stone(b + 1, 2, 8)
  const link = bow(p, back.clone().add(v(0, 0.72)), back.clone().add(v(unit, 0.72)), 0.62, stained(p, 'chosen'), 0.09, 3)
  const down = new Duct(p, [back.clone().add(v(unit / 2, -0.1, 0.82)), v(unit / 2, 1.1, 0.1), v(unit / 2, 1.5, 0.7), v(unit / 2, 0.78, 1.05)], stained(p, 'chosen'), 0.1, 5)
  const gate = block(p, 0.16, 1.1, 1.5, stained(p, 'invalid'), 4)
  const face = medal(p, 0.26, stained(p, 'invalid'))
  face.position.z = 0.82
  face.position.y = 0.3
  gate.add(face)
  group.add(link.group, down, gate)
  return {
    group,
    seconds: 4.2,
    parts: [...above.map((slab) => [slab]), [stay], [made], [gate]],
    told: () => true,
    pose(u, theme) {
      link.grow(easeInOut(phase(u, 0.02, 0.3)))
      down.grow(easeInOut(phase(u, 0.26, 0.52)))
      const land = phase(u, 0.46, 0.68)
      stay.position.copy(front).add(v(-unit, 0.36 + (1 - settle(phase(u, 0.36, 0.56))) * 0.7))
      made.position.copy(front).add(v(unit / 2, 0.36 + (1 - settle(land)) * 0.9))
      shine([made], theme.accent, bump(land) * 0.35)
      const t = phase(u, 0.74, 1)
      gate.visible = t > 0
      gate.position.copy(front).add(v(-unit / 2, 0.6 + (1 - settle(t)) * 1.1))
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.2, yaw: -0.28 }],
  ends: [ends, { pitch: 0.28, yaw: -0.08, room: [34, 14, 14, 14] }],
  shrink: [shrink, { pitch: 0.42, yaw: 0, room: [34, 14, 34, 14] }],
  pair: [pair, { pitch: 0.42, yaw: -0.12, room: [14, 14, 34, 14] }],
})
