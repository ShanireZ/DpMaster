import { Group } from 'three'
import type { Vector3 } from 'three'
import { bench, block, bump, cue, Duct, grove, medal, over, seated, settle, shine, stained, strip, v } from '../../diagrams/parts.ts'
import { easeInOut, facet, phase, tileGeometry } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { brassFrame, pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { columnGeometry, glyph, ingot, itemTone } from '../props.ts'
import { DATA, joint, NODES, run, shape } from './tree.nodes.ts'

const depthOf = (branches: ReturnType<typeof shape>, id: number): number => (branches[id].parent < 0 ? 0 : depthOf(branches, branches[id].parent) + 1)

/* ---------- 頁首：樹懸在中序長桌上方，每個節點一根銅索垂到自己的位置 ---------- */

function top(p: HeroPalette): Hero {
  const { scores } = DATA
  const branches = shape()
  const n = scores.length
  const { dp } = run()
  const unit = 1.7
  const group = new Group()
  const table = strip(p, n, unit, (i) => itemTone(p, i === branches.find(({ parent }) => parent < 0)!.id ? 0 : 1)('stone'), { deep: 1.5, seed: 3 })
  group.add(table.group)
  const gems = scores.map((score, i) => {
    const gem = p.carve(columnGeometry(0.4, i + 3), p.crystal())
    gem.position.set(table.x(i), 0.12, 0.2)
    gem.scale.y = 0.16 + Math.sqrt(score) * 0.24
    group.add(gem)
    return gem
  })
  const levels = Math.max(...branches.map(({ id }) => depthOf(branches, id)))
  const at = branches.map(({ id }) => v(table.x(id), 2.0 + (levels - depthOf(branches, id)) * 1.3, -0.5))
  const tree = grove(p, branches.map(({ parent }) => parent), { at, radius: 0.5, thick: 0.17, tone: (id) => (branches[id].parent < 0 ? p.bold() : branches[id].lo === branches[id].hi ? p.pale() : p.soft()) })
  group.add(tree.group)
  // 每面圓牌上嵌一顆晶體，大小是整棵子樹的加分。
  const cores = tree.medals.map((face, id) => {
    const core = seated(p, 0.13 + Math.log10(dp[branches[id].lo][branches[id].hi] + 1) * 0.09, p.crystal(), id + 2)
    core.group.position.set(0, -0.2, 0.26)
    face.add(core.group)
    return core
  })
  const cords = at.map((spot) => {
    const cord = rail(p, v(spot.x, 0.16, -0.5), spot.clone().add(v(0, -0.5)), 0.028)
    const foot = brassFrame(p, 0.34, 0.34, 0.1)
    foot.position.set(spot.x, 0.14, -0.5)
    group.add(cord, foot)
    return cord
  })
  return {
    group,
    seconds: 6,
    parts: [...tree.medals.map((face) => [face]), ...gems.map((gem, i) => [gem, table.tiles[i]])],
    told: () => true,
    pose(u, theme, drift) {
      gems.forEach((gem, i) => {
        const t = cue(u, i, n, 0, 0.3)
        gem.scale.y = 0.05 + (0.11 + Math.sqrt(scores[i]) * 0.24) * settle(t)
      })
      tree.grow(easeInOut(phase(u, 0.3, 0.95)))
      tree.medals.forEach((face, id) => {
        const wait = 0.26 + depthOf(branches, id) * 0.2
        const t = phase(u, wait, wait + 0.24)
        face.scale.setScalar(0.72 + 0.28 * settle(t))
        face.position.y = at[id].y + (1 - settle(t)) * 0.5
        face.rotation.y = drift * 0.06
        cords[id].visible = t > 0.6
        shine([cores[id].gem], theme.accent, bump(t) * 0.8)
      })
    },
  }
}

/* ---------- 選一個當根，左右各成一半 ---------- */

function root(p: HeroPalette): Hero {
  const id = shape().find(({ parent }) => parent < 0)!.id
  const n = DATA.scores.length
  const unit = 1.45
  const group = new Group()
  const row = strip(p, n, unit, (i) => (i === id ? p.shade('stone') : p.pale('stone')), { deep: 1.3, seed: 4 })
  row.group.position.z = 0.9
  group.add(row.group)
  const post = pedestal(p, p.soft('stone'), 2.1, 0.4, 5)
  post.position.set(row.x(id), 0.1, -0.7)
  const crown = medal(p, 0.62, p.bold())
  crown.position.set(row.x(id), 2.75, -0.7)
  group.add(post, crown)
  const halves = [[0, id - 1], [id + 1, n - 1]].map(([lo, hi], k) => {
    const x = (row.x(lo) + row.x(hi)) / 2
    const slab = ingot(p, hi - lo + 1, unit, stained(p, 'chosen', 'stone', 0.34), k + 4, { high: 0.42, deep: 1 })
    slab.position.set(x, 1.2, -0.7)
    const stand = bench(p, (hi - lo + 1) * unit, 1.2, p.shade('stone'), 0)
    stand.position.set(x, 1.1, -0.7)
    group.add(slab, stand)
    for (const side of [-1, 1]) {
      const leg = pedestal(p, p.soft('stone'), 1.36, 0.26, k * 2 + side + 6)
      leg.position.set(x + side * (hi - lo) * unit * 0.5, -0.42, -0.7)
      group.add(leg)
    }
    const side = k === 0 ? -1 : 1
    const limb = new Duct(p, [v(row.x(id) + side * 0.55, 2.7, -0.7), v(row.x(id) + side * 1.2, 2.75, -0.7), v(x, 2.6, -0.7), v(x, 1.72, -0.7)], p.deep('bark'), 0.13, k + 3)
    group.add(limb)
    return { slab, limb, x }
  })
  return {
    group,
    seconds: 4,
    parts: [...row.tiles.map((tile, i) => (i === id ? [crown] : [tile])), ...halves.map(({ slab }) => [slab])],
    told: () => true,
    pose(u, theme) {
      const t = phase(u, 0, 0.36)
      crown.position.y = 2.75 - (1 - settle(t)) * 1.5
      crown.position.z = -0.7 + (1 - settle(t)) * 1.2
      halves.forEach(({ slab, limb }, k) => {
        limb.grow(easeInOut(phase(u, 0.34 + k * 0.1, 0.66 + k * 0.1)))
        const land = phase(u, 0.6 + k * 0.1, 0.9 + k * 0.1)
        slab.position.y = 1.2 + (1 - settle(land)) * 0.7
        shine([slab], theme.accent, bump(land) * 0.3)
      })
    },
  }
}

/* ---------- 一段區間，就是一棵子樹 ---------- */

function interval(p: HeroPalette): Hero {
  const { lo, hi, root: middle } = DATA.part
  const n = DATA.scores.length
  const unit = 1.45
  const inside = (i: number) => i >= lo && i <= hi
  const group = new Group()
  const row = strip(p, n, unit, (i) => (inside(i) ? stained(p, 'chosen', 'stone', 0.4) : p.deep('stone')), { deep: 1.3, seed: 6 })
  group.add(row.group)
  const cage = brassFrame(p, (hi - lo + 1) * unit, 1.42, 0.36)
  cage.position.x = row.x(middle)
  group.add(cage)
  const ids = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
  const at = ids.map((i) => v(row.x(i), i === middle ? 3.0 : 1.75, -0.3))
  const tree = grove(p, ids.map((i) => (i === middle ? -1 : ids.indexOf(middle))), { at, radius: 0.52, thick: 0.18, tone: (k) => (ids[k] === middle ? p.bold() : p.pale()) })
  group.add(tree.group)
  for (const [k, i] of ids.entries()) group.add(rail(p, v(row.x(i), 0.14, -0.42), at[k].clone().add(v(0, -0.52, -0.12)), 0.032))
  return {
    group,
    seconds: 4,
    parts: [...row.tiles.map((tile) => [tile]), [cage], ...tree.medals.map((face) => [face])],
    told: () => true,
    pose(u) {
      const t = settle(phase(u, 0, 0.32))
      cage.position.y = 0.04 + (1 - t) * 0.9
      tree.grow(easeInOut(phase(u, 0.5, 0.95)))
      tree.medals.forEach((face, k) => {
        const land = settle(ids[k] === middle ? phase(u, 0.28, 0.56) : cue(u, k, ids.length, 0.5, 1))
        face.position.y = at[k].y - (1 - land) * 0.9
      })
    },
  }
}

/* ---------- 左 × 右 + 根 ---------- */

function transition(p: HeroPalette): Hero {
  const { left, right, score, total } = joint()
  const values = [left, right, score]
  const group = new Group()
  const x = [-3, 0, 3]
  const table = bench(p, 8.4, 1.7, p.shade('stone'))
  table.position.z = 1
  group.add(table)
  const tall = (value: number) => 0.25 + Math.log10(value + 1) * 0.72
  const gems = values.map((value, k) => {
    const tile = block(p, 1.5, 0.22, 1.36, k === 2 ? p.pale('stone') : stained(p, 'chosen', 'stone', 0.36), k + 3)
    tile.position.set(x[k], 0.05, 1)
    const gem = p.carve(columnGeometry(0.44, k + 4), k === 2 ? p.pale('crystal') : p.crystal())
    gem.position.set(x[k], 0.16, 1)
    group.add(tile, gem)
    return { gem, tile, high: tall(value) }
  })
  const signs = [1, 1].map((kind, k) => {
    const sign = glyph(p, kind, 0.78)
    // 乘號是轉了 45° 的加號。
    if (k === 0) sign.rotation.z = Math.PI / 4
    const holder = new Group()
    holder.add(sign)
    holder.position.set((x[k] + x[k + 1]) / 2, 0.62, 1.1)
    const foot = p.carve(facet(tileGeometry(0.5, 0.16, 0.4, 0.04), k + 2, 0, 0.12), p.brass())
    foot.position.set(holder.position.x, 0.08, 1.1)
    group.add(holder, foot)
    return holder
  })
  const plinth = pedestal(p, p.soft('stone'), 1.3, 0.8, 7)
  plinth.position.set(0, -0.42, -1.5)
  const goal = p.carve(columnGeometry(0.6, 9), p.crystal())
  goal.position.set(0, 0.9, -1.5)
  const collar = brassFrame(p, 1.3, 1.3, 0.16)
  collar.position.set(0, 0.86, -1.5)
  group.add(plinth, goal, collar)
  const ducts = gems.map(({ high }, k) => {
    const from: Vector3 = v(x[k], 0.24 + high, 0.95)
    const to = v((k - 1) * 0.72, 1.35, -1.35)
    const duct = new Duct(p, k === 1 ? [from, from.clone().add(v(0, 0.5, -0.4)), to.clone().add(v(0, 0.6, 0.9)), to.clone().setZ(-0.85)] : over(from, to, 0.35), k === 2 ? p.soft() : stained(p, 'chosen'), 0.085, k + 3)
    group.add(duct)
    return duct
  })
  return {
    group,
    seconds: 4.4,
    parts: [...gems.map(({ gem, tile }) => [gem, tile]), [goal, collar]],
    told: () => true,
    pose(u, theme) {
      gems.forEach(({ gem, high }, k) => { gem.scale.y = 0.05 + high * settle(cue(u, k, 3, 0, 0.4)) })
      signs.forEach((sign, k) => { sign.rotation.y = (1 - settle(phase(u, 0.24 + k * 0.08, 0.5 + k * 0.08))) * -1.6 })
      ducts.forEach((duct, k) => duct.grow(easeInOut(phase(u, 0.4 + k * 0.08, 0.72 + k * 0.08))))
      const t = phase(u, 0.76, 1)
      goal.scale.y = 0.05 + tall(total) * settle(t)
      shine([goal], theme.accent, bump(t) * 0.7)
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.14, yaw: -0.28 }],
  root: [root, { pitch: 0.32, yaw: -0.1, room: [34, 14, 14, 14] }],
  interval: [interval, { pitch: 0.3, yaw: -0.14, room: [34, 14, 34, 14] }],
  transition: [transition, { pitch: 0.34, yaw: 0, room: [34, 14, 14, 14] }],
})
