import { BoxGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4 } from 'three'
import { bench, block, bump, cue, Duct, medal, over, settle, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, easeOut, facet, loft, phase } from '../../kit.ts'
import { collarGeometry } from '../../scenes/flora.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { pedestal, rail } from '../../scenes/joinery.ts'
import { itemPiece } from '../../scenes/pieces.ts'
import { seeded } from '../../heroModels.ts'
import { lesson } from '../kit.ts'
import { ingot, itemTone, trough } from '../props.ts'
import { DATA, density, greedy, NODES, swap } from './fractional.nodes.ts'

/** 銅刃：刀背厚、刃口薄，兩端各有把手。刃口在原點，朝下。 */
function blade(p: HeroPalette, deep: number): Group {
  const group = new Group()
  const edge = p.carve(facet(loft([[0, 0.012, deep / 2], [0.55, 0.05, deep / 2], [0.8, 0.09, deep / 2 + 0.04]], 4, Math.PI / 4), 3, 0, 0.1), p.brass())
  group.add(edge)
  for (const side of [-1, 1]) {
    const grip = p.carve(facet(new CylinderGeometry(0.1, 0.12, 0.5, 9), 5 + side, 0.01, 0.2), p.deep('bark'))
    grip.position.set(0, 1.02, side * (deep / 2 - 0.12))
    const ring = p.carve(collarGeometry(0.11, 0.09), p.brass())
    ring.position.set(0, 0.78, side * (deep / 2 - 0.12))
    group.add(grip, ring)
  }
  return group
}

/** 三塊金條排進量槽；高度是單位價值，長度是佔用的容量。 */
function filling(p: HeroPalette, unit: number, deep: number) {
  const { fills } = greedy()
  const tall = (id: number) => 0.35 + (density(id) - 1) * 1.9
  let start = 0
  const loaves = fills.map(({ id, units, w }) => {
    const loaf = ingot(p, units, unit, itemTone(p, id)('stone'), id + 3, { high: tall(id), deep })
    const at = start + units / 2
    start += units
    return { id, loaf, at, units, w, high: tall(id) }
  })
  const last = loaves.at(-1)!
  const rest = ingot(p, last.w - last.units, unit, itemTone(p, last.id)('stone'), 9, { high: last.high, deep })
  return { loaves, last, rest }
}

/* ---------- 頁首：高的先進槽，最後一塊被銅刃切開 ---------- */

function top(p: HeroPalette): Hero {
  const unit = 1.08
  const deep = 1.25
  const group = new Group()
  const { loaves, last, rest } = filling(p, unit, deep)
  const lane = trough(p, DATA.capacity, unit, deep + 0.12, 0.42)
  group.add(lane.group, rest, ...loaves.map(({ loaf }) => loaf))
  const cut = lane.x(DATA.capacity) + 0.04
  const knife = blade(p, deep + 0.35)
  group.add(knife)
  // 槽尾的石墩：容量到這裡為止。
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.pale('stone'), 2.3, 0.3, side + 4)
    post.position.set(cut, -0.4, side * (deep / 2 + 0.55))
    group.add(post)
  }
  const yoke = rail(p, v(cut, 2.05, -(deep / 2 + 0.55)), v(cut, 2.05, deep / 2 + 0.55), 0.07)
  const table = bench(p, 1.9, 1.7, p.shade('stone'), 0.42)
  table.position.set(cut + 1.6, -0.35, 0)
  group.add(yoke, table)

  return {
    group,
    seconds: 6,
    parts: [...loaves.map(({ loaf }) => [loaf]), [lane.group]],
    pose(u, theme) {
      loaves.forEach(({ loaf, at, high }, i) => {
        const t = easeOut(phase(u, i * 0.17, 0.26 + i * 0.17))
        loaf.position.set(lane.x(at), 0.02 + (1 - t) * (1.6 + high), 0)
        loaf.visible = t > 0
      })
      const third = easeOut(phase(u, 0.34, 0.6))
      const chop = easeInOut(phase(u, 0.62, 0.74))
      const away = easeInOut(phase(u, 0.76, 0.96))
      rest.visible = third > 0
      rest.position.set(cut + unit / 2 + away * 1.05, 0.02 + (1 - third) * (1.6 + last.high) - away * 0.34, 0)
      rest.rotation.y = away * 0.35
      knife.position.set(cut, 1.15 - chop * 1.08 + easeOut(phase(u, 0.84, 1)) * 0.95, 0)
      loaves.forEach(({ loaf }, i) => {
        for (const child of loaf.children) glow(child as never, theme.accent, bump(cue(u, i, 3, 0.8, 1)) * 0.3)
      })
    },
  }
}

/* ---------- 箱子只能整件，金粉可以舀 ---------- */

function divisible(p: HeroPalette): Hero {
  const group = new Group()
  const left = bench(p, 3.3, 2.7, p.shade('stone'), 0.42)
  left.position.x = -3.1
  const right = bench(p, 5.3, 2.7, p.shade('stone'), 0.42)
  right.position.x = 1.9
  group.add(left, right)
  const crate = itemPiece(p, 0, 0.86, p.bold, p.brass())
  group.add(crate)
  // 麻袋：束口翻邊，裡面堆著金粉。
  const sack = new Group()
  sack.position.set(0.65, 0, 0)
  sack.add(p.carve(facet(loft([[0, 0.72, 0.62], [0.16, 0.98, 0.86], [0.75, 1.06, 0.94], [1.25, 0.9, 0.8], [1.45, 1.0, 0.9], [1.52, 0.9, 0.8], [1.2, 0.8, 0.7]], 13), 5, 0.06, 0.28), p.pale()))
  sack.add(p.carve(facet(loft([[1.2, 0.93, 0.83], [1.26, 0.98, 0.88], [1.32, 0.93, 0.83]], 13), 3, 0, 0.1), p.deep('bark')))
  const heap = p.carve(facet(loft([[1.2, 0.8, 0.7], [1.46, 0.6, 0.52], [1.7, 0.28, 0.24], [1.78, 0.02, 0.02]], 14), 8, 0.05, 0.4), p.brass())
  sack.add(heap)
  group.add(sack)
  const dish = new Group()
  dish.position.set(3.35, 0, 0.1)
  dish.add(p.carve(facet(loft([[0, 0.42, 0.42], [0.08, 0.5, 0.5], [0.2, 0.2, 0.2], [0.36, 0.3, 0.3], [0.5, 0.82, 0.82], [0.58, 0.86, 0.86], [0.56, 0.74, 0.74], [0.42, 0.4, 0.4]], 14), 4, 0.01, 0.2), p.soft('stone')))
  const half = p.carve(facet(loft([[0.42, 0.72, 0.72], [0.6, 0.56, 0.56], [0.82, 0.26, 0.26], [0.9, 0.02, 0.02]], 14), 6, 0.04, 0.4), p.brass())
  dish.add(half)
  group.add(dish)
  // 金粉一粒一粒流過去。
  const grains = new InstancedMesh(facet(new BoxGeometry(0.09, 0.09, 0.09), 2), p.brass(), 60)
  grains.frustumCulled = false
  group.add(grains)
  const random = seeded(7)
  const seeds = Array.from({ length: 60 }, () => [random() - 0.5, random(), random() - 0.5])
  const way = over(v(0.75, 1.75, 0), v(3.35, 0.75, 0.1), 0.9, 0.35)
  const duct = new Duct(p, way, p.brass(), 0.04, 3)
  const matrix = new Matrix4()

  return {
    group,
    seconds: 4.6,
    parts: [[crate], [sack], [dish]],
    pose(u) {
      const down = settle(phase(u, 0, 0.26))
      crate.position.set(-3.1, 0.93 + (1 - down) * 1.2, 0)
      crate.rotation.y = 0.45
      const pour = phase(u, 0.3, 0.86)
      heap.scale.set(1, 1 - 0.1 * easeInOut(pour), 1)
      const full = easeInOut(phase(u, 0.4, 0.92))
      half.visible = full > 0
      half.scale.set(0.5 + 0.5 * full, 0.45 + 0.55 * full, 0.5 + 0.5 * full)
      half.position.y = 0.42 * (1 - half.scale.y)
      seeds.forEach(([dx, lag, dz], i) => {
        const t = phase(pour, lag * 0.7, lag * 0.7 + 0.3)
        const point = duct.way.getPoint(t)
        const on = t > 0 && t < 1 ? 1 : 0
        grains.setMatrixAt(i, matrix.makeScale(on, on, on).setPosition(point.x + dx * 0.2, point.y + dz * 0.2, point.z + dz * 0.2))
      })
      grains.instanceMatrix.needsUpdate = true
    },
  }
}

/* ---------- 換掉一格，容量不變，價值變高 ---------- */

function exchange(p: HeroPalette): Hero {
  const { cells, high, before, after } = swap()
  const group = new Group()
  const unit = 1.05
  const rows = [0, 1].map((r) => {
    const lane = trough(p, cells, unit, 0.86, r === 0 ? 0 : 0.42)
    lane.group.position.set(0, r === 0 ? 1.5 : 0, r === 0 ? -1.2 : 1.1)
    group.add(lane.group)
    return lane
  })
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.7, 0.36, side + 3)
    post.position.set(side * 2.5, -0.56, -1.2)
    group.add(post)
  }
  const cube = (r: number, c: number, rich: boolean, seed: number) => {
    const piece = ingot(p, 1, unit, rich ? p.bold('stone') : stained(p, 'invalid', 'stone', 0.32), seed, { high: rich ? 0.92 : 0.46, deep: 0.8, caps: rich })
    piece.position.set(rows[r].x(c + 0.5), rows[r].group.position.y + 0.02, rows[r].group.position.z)
    group.add(piece)
    return piece
  }
  const first = Array.from({ length: high }, (_, c) => cube(0, c, true, c + 1))
  const poor = cube(0, high, false, 9)
  const second = Array.from({ length: high }, (_, c) => cube(1, c, true, c + 11))
  const rich = cube(1, high, true, 19)
  const swapWay = new Duct(p, [poor.position.clone().add(v(0.35, 0.3, 0.35)), poor.position.clone().add(v(0.95, 0.1, 0.9)), rich.position.clone().add(v(0.95, 1.4, 0.1)), rich.position.clone().add(v(0.45, 0.75, 0))], stained(p, 'chosen'), 0.08, 4)
  group.add(swapWay)
  // 左端的圓牌高度就是總價值。
  const scores = [before, after].map((value, r) => {
    const stand = pedestal(p, p.soft('stone'), value * 0.09, 0.34, r + 5)
    const face = medal(p, 0.36, r === 0 ? p.pale('stone') : stained(p, 'chosen'))
    const at = v(rows[r].x(0) - 0.95, rows[r].group.position.y - (r === 0 ? 0.1 : 0.4), rows[r].group.position.z)
    stand.position.copy(at)
    face.position.copy(at).add(v(0, value * 0.09 + 0.35))
    group.add(stand, face)
    return { stand, face }
  })

  return {
    group,
    seconds: 4.6,
    parts: [...scores.map(({ stand, face }, r) => [face, stand, ...(r === 0 ? first : second)]), [poor], [rich, swapWay]],
    anchors: { 0: [scores[0].face], 1: [scores[1].face], 2: [poor], 3: [rich] },
    told: () => true,
    pose(u, theme) {
      const drop = (piece: Group, r: number, t: number) => {
        piece.visible = t > 0
        piece.position.y = rows[r].group.position.y + 0.02 + (1 - settle(t)) * 0.9
      }
      first.forEach((piece, c) => drop(piece, 0, cue(u, c, high + 1, 0, 0.34)))
      drop(poor, 0, cue(u, high, high + 1, 0, 0.34))
      second.forEach((piece, c) => drop(piece, 1, cue(u, c, high + 1, 0.3, 0.62)))
      swapWay.grow(easeInOut(phase(u, 0.56, 0.78)))
      const t = phase(u, 0.76, 0.96)
      drop(rich, 1, t)
      for (const child of rich.children) glow(child as never, theme.chosen, bump(t) * 0.6)
    },
  }
}

/* ---------- 量槽：高的先裝，最後一塊切開填滿 ---------- */

function greedyFill(p: HeroPalette): Hero {
  const unit = 0.98
  const group = new Group()
  const { loaves, rest } = filling(p, unit, 0.8)
  const lane = trough(p, DATA.capacity, unit, 0.92, 0.42)
  lane.group.position.x = -0.9
  group.add(lane.group, rest, ...loaves.map(({ loaf }) => loaf))
  const cut = lane.x(DATA.capacity) - 0.9
  const knife = blade(p, 1.2)
  group.add(knife)
  const dish = bench(p, 1.5, 1.2, p.shade('stone'), 0.42)
  dish.position.set(cut + 1.75, 0, 0)
  const pad = block(p, 1.2, 0.12, 0.92, p.pale('stone'), 6)
  pad.position.set(cut + 1.75, 0.04, 0)
  group.add(dish, pad)

  return {
    group,
    seconds: 5,
    parts: [...loaves.map(({ loaf }) => [loaf]), [lane.group], [rest, dish]],
    anchors: { 4: [rest] },
    told: () => true,
    pose(u) {
      loaves.forEach(({ loaf, at }, i) => {
        const t = easeOut(phase(u, i * 0.17, 0.24 + i * 0.17))
        loaf.visible = t > 0
        loaf.position.set(lane.x(at) - 0.9, 0.02 + (1 - t) * 1.7, 0)
      })
      const third = easeOut(phase(u, 0.34, 0.58))
      const chop = easeInOut(phase(u, 0.6, 0.72))
      const away = easeInOut(phase(u, 0.74, 0.94))
      rest.visible = third > 0
      rest.position.set(cut + unit / 2 + away * (1.75 - unit / 2), 0.02 + (1 - third) * 1.7 + bump(away) * 0.5 + away * 0.06, 0)
      knife.position.set(cut, 1.5 - chop * 1.44 + easeOut(phase(u, 0.8, 1)) * 1.2, 0)
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.36, yaw: 0.36 }],
  divisible: [divisible, { pitch: 0.34, yaw: 0, room: [34, 14, 14, 14] }],
  exchange: [exchange, { pitch: 0.4, yaw: 0, room: [30, 14, 14, 74] }],
  greedy: [greedyFill, { pitch: 0.34, yaw: 0.06, room: [16, 14, 34, 14] }],
})
