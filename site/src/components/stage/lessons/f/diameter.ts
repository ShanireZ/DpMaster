import { Group } from 'three'
import { layoutRootedTree } from '../../../../algorithms/tree-dp/index.ts'
import { bump, cue, Duct, grove, medal, settle, shine, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, phase } from '../../kit.ts'
import { bough, Limb } from '../../scenes/flora.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { treeSpots } from '../../scenes/hero.ts'
import { pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { columns, wreath, ingot, rostrum, sign, trough } from '../props.ts'
import { arms, DATA, NODES, pieces, solve } from './diameter.nodes.ts'

/* ---------- 頁首：最長的一條路，攤平在量槽裡 ---------- */

function top(p: HeroPalette): Hero {
  const { parent, weight } = DATA
  const { tree, path, diameter, argThrough } = solve()
  const group = new Group()
  const spots = treeSpots(layoutRootedTree(tree), 5.4, 1.75).map((spot) => spot.clone().add(v(0, 1.6)))
  const on = (id: number) => path.includes(id)
  const plant = grove(p, parent, { at: spots, radius: 0.54, thick: 0.15, tone: (id) => (id === argThrough ? stained(p, 'current', 'paper', 0.1) : on(id) ? stained(p, 'chosen', 'paper', 0.25) : p.soft()) })
  group.add(plant.group)
  const ring = wreath(p, 0.68, 0.06)
  plant.medals[argThrough].add(ring)
  // 直徑經過的枝換成亮的，一段一段點過去。
  const ways = path.slice(1).map((id, i) => {
    const branch = plant.limbs.find(({ child, parent: up }) => (child === id && up === path[i]) || (up === id && child === path[i]))!
    branch.limb.material = stained(p, 'chosen', 'bark')
    return branch.limb
  })
  const unit = 0.44
  const scale = trough(p, diameter, unit, 0.9, 0.3)
  scale.group.position.set(0, -0.2, 0.7)
  group.add(scale.group)
  let used = 0
  const bars = path.map((id, i) => {
    const bar = ingot(p, weight[id], unit, id === argThrough ? stained(p, 'current', 'stone', 0.12) : stained(p, 'chosen', 'stone', i % 2 ? 0.1 : 0.28), id + 3, { high: 0.46 })
    const x = scale.x(used + weight[id] / 2)
    used += weight[id]
    scale.group.add(bar)
    return { bar, x, id }
  })
  return {
    group,
    seconds: 5.5,
    parts: [...plant.medals.map((face) => [face]), [scale.group]],
    told: () => true,
    pose(u, theme) {
      plant.grow(phase(u, 0, 0.34))
      ways.forEach((way, i) => shine([way], theme.chosen, bump(phase(u, 0.34 + i * 0.09, 0.56 + i * 0.09)) * 0.8 + phase(u, 0.34 + i * 0.09, 0.5 + i * 0.09) * 0.1))
      bars.forEach(({ bar, x, id }, i) => {
        const t = phase(u, 0.36 + i * 0.09, 0.64 + i * 0.09)
        const down = settle(t)
        bar.visible = t > 0
        bar.position.set(spots[id].x + (x - spots[id].x) * easeInOut(t), 0.02 + (1 - down) * 1.5, 0)
        shine([plant.medals[id]], theme.accent, bump(phase(u, 0.3 + i * 0.09, 0.5 + i * 0.09)) * 0.45)
      })
    },
  }
}

/* ---------- 屋脊兩側，各挂一條向下鏈 ---------- */

function ridge(p: HeroPalette): Hero {
  const [first, second, third] = arms()
  const group = new Group()
  const unit = 1.32
  const crest = 3.1
  const face = medal(p, 0.74, stained(p, 'current', 'paper', 0.1))
  face.position.y = crest
  face.add(wreath(p, 0.92, 0.07))
  group.add(face)
  const slope = 0.52
  const build = (length: number, side: number, chosen: boolean, seed: number) => Array.from({ length }, (_, k) => {
    const step = new Group()
    const link = ingot(p, 1, unit - 0.5, chosen ? stained(p, 'chosen', 'stone', 0.1) : p.shade('stone'), seed + k, { high: 0.3, deep: 0.46 })
    link.position.y = -0.15
    const stop = medal(p, 0.36, chosen ? stained(p, 'chosen', 'paper', 0.35) : p.deep())
    stop.position.set((side * unit) / 2, 0, 0)
    step.add(link, stop)
    return step
  })
  const sides = [{ length: first, side: -1 }, { length: second, side: 1 }].map(({ length, side }, i) => {
    const arm = new Group()
    const steps = build(length, side, true, i * 9 + 2)
    arm.add(...steps)
    arm.position.y = crest
    arm.rotation.z = -side * slope
    const reach = 0.86 + length * unit
    const foot = v(side * Math.cos(slope) * reach, crest - Math.sin(slope) * reach)
    const post = pedestal(p, p.soft('stone'), Math.max(0.3, foot.y - 0.1), 0.42, i + 5)
    post.position.set(foot.x - side * 0.1, -0.35, 0)
    group.add(arm, post)
    return { arm, steps, side }
  })
  const drop = new Group()
  const short = build(third, 1, false, 30)
  short.forEach((step) => drop.add(step))
  drop.position.set(0, crest, -0.1)
  drop.rotation.z = -Math.PI / 2
  group.add(drop)
  const base = rostrum(p, 3.9, 0.34, 4)
  base.scale.z = 0.36
  base.position.set(-0.45, -0.34, 0)
  group.add(base)
  return {
    group,
    seconds: 3.8,
    parts: [[face], ...sides.map(({ arm }) => [arm]), [drop]],
    told: () => true,
    pose(u, theme) {
      sides.forEach(({ steps, side }, i) => steps.forEach((step, k) => {
        const on = settle(phase(u, 0.1 + k * 0.14 + i * 0.08, 0.36 + k * 0.14 + i * 0.08))
        step.position.x = side * (0.84 + (k + 0.5) * unit - 0.1 - (1 - on) * 0.6)
        step.scale.setScalar(0.7 + 0.3 * on)
      }))
      short.forEach((step, k) => { step.position.x = 0.84 + (k + 0.5) * unit - 0.1 - (1 - settle(phase(u, 0.3, 0.55))) * 0.6 })
      shine(sides.map(({ arm }) => arm), theme.accent, bump(phase(u, 0.66, 0.9)) * 0.35)
      shine([face], theme.accent, bump(phase(u, 0.76, 1)) * 0.5)
    },
  }
}

/* ---------- 只留最大與次大 ---------- */

function best(p: HeroPalette): Hero {
  const { arrive } = DATA
  const [first, second] = arrive.toSorted((a, b) => b - a)
  const order = [arrive.indexOf(first), arrive.indexOf(second)]
  const group = new Group()
  const most = first
  const row = columns(p, arrive, 1.5, { most, high: 0.95, seed: 4, tone: (i) => (order.includes(i) ? stained(p, 'source', 'stone', 0.25) : p.deep('stone')), gem: (i) => (order.includes(i) ? stained(p, 'source', 'crystal') : p.shade('crystal')) })
  row.group.position.set(0, 0, 1.9)
  group.add(row.group)
  const podium = [{ value: first, x: -1.9, high: 2.1 }, { value: second, x: 0.6, high: 1.6 }].map(({ value, x, high }, i) => {
    const holder = new Group()
    const block = pedestal(p, p.pale('stone'), high, 0.95, i + 4)
    block.position.y = -0.68
    const spot = columns(p, [value], 1.05, { most, high: 1.5, legs: 0, seed: i + 7, tone: () => stained(p, 'chosen', 'stone', 0.2), gem: () => stained(p, 'chosen', 'crystal') })
    spot.group.position.y = high - 0.68 + 0.27
    holder.add(block, spot.group)
    holder.position.set(x, 0, -1.1)
    group.add(holder)
    return { holder, spot, value, x, high }
  })
  const total = sign(p, 0.72, stained(p, 'current', 'paper', 0.1), 1.8, 6)
  total.group.position.set(3.3, -0.68, -1.1)
  group.add(total.group)
  const ducts = podium.map(({ x, high }, i) => {
    const start = v(row.x(order[i]), 0.35, 1.35)
    const end = v(x, high - 0.62, -0.4)
    const duct = new Duct(p, [start, start.clone().add(v(0, 0.5, -0.6)), end.clone().add(v(0, 0.1, 0.9)), end], stained(p, 'source'), 0.08, i + 3)
    group.add(duct)
    return duct
  })
  const link = rail(p, v(-1.3, -0.35, -1.1), v(2.8, -0.35, -1.1), 0.06)
  group.add(link)
  return {
    group,
    seconds: 4.4,
    parts: [...arrive.map((_, i) => [row.tiles[i], row.gems[i]]), ...podium.map(({ holder }) => [holder]), [total.group]],
    told: () => true,
    pose(u, theme) {
      arrive.forEach((value, i) => row.lift(i, value, cue(u, i, arrive.length, 0, 0.5), theme))
      ducts.forEach((duct, i) => duct.grow(easeInOut(phase(u, 0.42 + i * 0.12, 0.62 + i * 0.12))))
      podium.forEach(({ spot, value }, i) => spot.lift(0, value, phase(u, 0.56 + i * 0.12, 0.8 + i * 0.12), theme))
      const on = settle(phase(u, 0.76, 0.96))
      total.face.scale.setScalar(0.72 + 0.28 * on)
      shine([total.face], theme.accent, bump(phase(u, 0.8, 1)) * 0.5)
    },
  }
}

/* ---------- 抽走重心，剩下的幾塊最平均 ---------- */

function centroid(p: HeroPalette): Hero {
  const { balance: parent } = DATA
  const { tree, sz, center, worst } = pieces()
  const group = new Group()
  const kids = tree.children[center]
  const xs = [-2.8, 0.95, 3.1]
  const spots = parent.map(() => v(0, 0))
  spots[center] = v(-0.65, 3.7)
  kids.forEach((child, i) => {
    spots[child] = v(xs[i], 1.7)
    const below = tree.children[child]
    below.forEach((id, k) => { spots[id] = v(xs[i] + (k - (below.length - 1) / 2) * 1.5, 0.2) })
  })
  const loose = parent.map((up) => (up === center ? -1 : up))
  const plant = grove(p, loose, { at: spots, radius: 0.5, thick: 0.14, tone: (id) => (id === center ? stained(p, 'chosen', 'paper', 0.1) : p.soft()) })
  group.add(plant.group)
  const heart = plant.medals[center]
  heart.scale.setScalar(1.2)
  heart.add(wreath(p, 0.64, 0.06))
  const stand = pedestal(p, p.pale('stone'), 3.5, 0.46, 6)
  stand.position.set(spots[center].x, -0.62, -1.5)
  const shelf = rail(p, v(spots[center].x, 3, -1.5), v(spots[center].x, 3.2, 0), 0.08)
  group.add(stand, shelf)
  const slabs = kids.map((child, i) => {
    const slab = rostrum(p, Math.max(0.85, tree.children[child].length * 0.72 + 0.1), 0.36, i + 3)
    slab.scale.z = 0.72
    slab.position.set(xs[i], sz[child] === 1 ? 0.92 : -0.6, 0)
    group.add(slab)
    if (sz[child] === 1) {
      const post = pedestal(p, p.soft('stone'), 1.2, 0.5, 9)
      post.position.set(xs[i], -0.6, 0)
      group.add(post)
    }
    return slab
  })
  // 原本連著重心的枝，現在只剩斷口。
  const stubs = kids.map((_, i) => {
    const limb = new Limb(p.deep('bark'), i * 5 + 4, { segments: 12, sides: 8, rough: 0.26 })
    group.add(limb)
    return { limb, shape: bough(spots[center].clone().add(v(0, -0.34, -0.1)), v(xs[i], 2.25), 0.14, 0.1, 0.2) }
  })
  return {
    group,
    seconds: 4,
    parts: [...plant.medals.map((face) => [face]), ...slabs.map((slab) => [slab])],
    told: () => true,
    pose(u, theme) {
      plant.grow(phase(u, 0, 0.36))
      const lift = settle(phase(u, 0.36, 0.62))
      heart.position.copy(spots[center]).add(v(0, (lift - 1) * 0.7))
      stubs.forEach(({ limb, shape }) => limb.lay(shape, 1 - 0.66 * easeInOut(phase(u, 0.36, 0.6))))
      shine([heart], theme.accent, bump(phase(u, 0.6, 0.84)) * 0.5)
      kids.forEach((child, i) => {
        const beat = bump(phase(u, 0.66 + i * 0.08, 0.86 + i * 0.08))
        const members = parent.flatMap((_, id) => (id === child || parent[id] === child ? [plant.medals[id]] : []))
        shine(members, sz[child] === worst[center] ? theme.accent : theme.gold, beat * 0.4)
      })
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.2, yaw: -0.2 }],
  ridge: [ridge, { pitch: 0.12, yaw: 0.06, room: [36, 14, 30, 14] }],
  best: [best, { pitch: 0.36, yaw: -0.12, room: [36, 14, 34, 14] }],
  centroid: [centroid, { pitch: 0.14, yaw: 0.06, room: [36, 14, 32, 14] }],
})
