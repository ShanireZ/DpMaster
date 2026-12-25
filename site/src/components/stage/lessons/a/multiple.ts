import { Group } from 'three'
import type { Object3D } from 'three'
import { bench, bump, cue, settle, stack, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, facet, lerp, phase, tileGeometry } from '../../kit.ts'
import { collarGeometry } from '../../scenes/flora.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { pedestal, plinth, rail } from '../../scenes/joinery.ts'
import { itemPiece } from '../../scenes/pieces.ts'
import { lesson } from '../kit.ts'
import { goods, ingot, itemTone, pack, sign, trough } from '../props.ts'
import { cover, DATA, NODES, packs, pairCounts } from './multiple.nodes.ts'

/* ---------- 頁首：十三枚石片從後排飛進四座銅籠 ---------- */

function top(p: HeroPalette): Hero {
  const { limit } = DATA
  const sizes = packs(limit)
  const group = new Group()
  const brass = p.brass()
  const thick = 0.26
  const shelf = plinth(p, 9.4, 1, p.pale('stone'), p.shade('stone'))
  shelf.position.set(0, 0.62, -1.9)
  group.add(shelf)
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.3, 0.4, side + 2)
    post.position.set(side * 3.6, -1.1, -1.9)
    group.add(post)
  }
  const cages = sizes.map((size, i) => {
    const cage = new Group()
    cage.position.set(-3.75 + i * 2.5, 0, 0.9)
    const base = pedestal(p, i % 2 ? p.soft('stone') : p.pale('stone'), 1.1, 0.72, i + 3)
    base.position.y = -1.1
    const high = size * thick + 0.5
    cage.add(base)
    // 三根銅柱、上下兩道圈：捆成一包，拿就得整包拿。
    for (const k of [0, 1, 2]) {
      const angle = (k / 3) * Math.PI * 2 + 0.5
      cage.add(rail(p, v(Math.cos(angle) * 0.74, 0.04, Math.sin(angle) * 0.74), v(Math.cos(angle) * 0.74, high, Math.sin(angle) * 0.74), 0.032))
    }
    for (const y of [0.1, high - 0.08]) {
      const ring = p.carve(collarGeometry(0.68, 0.1, i), brass)
      ring.position.y = y
      cage.add(ring)
    }
    group.add(cage)
    return { cage, high }
  })
  const starts = Array.from({ length: limit }, (_, k) => v((k - (limit - 1) / 2) * 0.7, 0.62, -1.9))
  let taken = 0
  const discs = sizes.flatMap((size, i) => Array.from({ length: size }, (_, layer) => {
    const disc = stack(p, 1, 0.56, [p.pale, p.bold, p.soft, p.deep][i]('stone'), taken + 1, thick).group
    const end = cages[i].cage.position.clone().add(v(0, 0.1 + layer * thick, 0))
    group.add(disc)
    return { disc, from: starts[taken++], end, pack: i }
  }))
  const row = new Group()
  // 後排留下十三個淺座：看得出原本是一件一件攤開的。
  starts.forEach((at, k) => {
    const seat = p.carve(collarGeometry(0.27, 0.06, k), brass)
    seat.position.copy(at).add(v(0, 0.02, 0))
    row.add(seat)
  })
  group.add(row)

  return {
    group,
    seconds: 6,
    parts: [...cages.map(({ cage }, i) => [cage, ...discs.filter((disc) => disc.pack === i).map(({ disc }) => disc)]), [row, shelf]],
    pose(u) {
      discs.forEach(({ disc, from, end }, k) => {
        const t = easeInOut(cue(u, k, discs.length, 0.06, 1))
        disc.position.lerpVectors(from, end, t)
        disc.position.y += bump(t) * 2.2
        disc.scale.setScalar(lerp(0.52, 1, t))
        disc.rotation.z = bump(t) * 0.5
      })
    },
  }
}

/* ---------- 有幾件就只有幾個格位 ---------- */

function setup(p: HeroPalette): Hero {
  const { items, capacity } = DATA
  const group = new Group()
  group.add(bench(p, 10.2, 3.7, p.shade('stone'), 0))
  const racks = items.map(({ w, m }, i) => {
    const rack = new Group()
    rack.position.set(-4.0 + i * 2.25, 0, 0)
    const front = goods(p, i, w)
    front.group.position.z = 0.95
    // 後面的格架：格位數就是件數，拿走一件就空一格。
    const cell = 1.02
    const high = m * cell + 0.2
    const back = p.carve(facet(tileGeometry(1.24, high, 0.16, 0.05), i + 3, 0, 0.2), p.deep('stone'))
    back.position.set(0, high / 2, -1.45)
    rack.add(front.group, back)
    const pieces = Array.from({ length: m }, (_, k) => {
      const board = p.carve(facet(tileGeometry(1.24, 0.12, 0.9, 0.03), k + 5, 0, 0.18), p.pale('stone'))
      board.position.set(0, 0.06 + k * cell, -1)
      const piece = itemPiece(p, i, 0.3, itemTone(p, i), p.brass())
      piece.position.set(0, 0.5 + k * cell, -0.95)
      rack.add(board, piece)
      return piece
    })
    for (const side of [-0.66, 0.66]) rack.add(rail(p, v(side, 0.05, -0.62), v(side, high, -0.62), 0.036))
    group.add(rack)
    return { rack, front, pieces, back }
  })
  const bag = pack(p, capacity)
  bag.group.position.set(1.95, 0, 0.1)
  group.add(bag.group)

  return {
    group,
    seconds: 3.8,
    parts: [...racks.map(({ rack }) => [rack]), [bag.group]],
    anchors: { 0: [racks[0].back], 1: [racks[1].back], 2: [bag.bag] },
    pose(u, theme) {
      racks.forEach(({ front, pieces }, i) => {
        front.drop(phase(u, i * 0.1, 0.42 + i * 0.1))
        pieces.forEach((piece, k) => {
          const t = settle(cue(u, k, pieces.length, 0.15 + i * 0.12, 0.7 + i * 0.12))
          piece.position.z = -0.95 + (1 - t) * 1.1
          piece.scale.setScalar(0.6 + 0.4 * t)
          piece.rotation.y = 0.4 + (1 - t) * 1.2
        })
      })
      bag.pose(phase(u, 0.35, 1), theme)
    },
  }
}

/* ---------- 每加一包，能湊出的件數就往右蓋過一段 ---------- */

function split(p: HeroPalette): Hero {
  const { limit } = DATA
  const sizes = packs(limit)
  const group = new Group()
  const unit = 0.78
  const lane = trough(p, limit, unit, 0.86)
  lane.group.position.set(0, 1.35, -1.25)
  group.add(lane.group)
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.6, 0.38, side + 6)
    post.position.set(side * 4.1, -0.6, -1.25)
    group.add(post)
  }
  let start = 0
  const loaves = sizes.map((size, i) => {
    const loaf = ingot(p, size, unit, i === sizes.length - 1 ? stained(p, 'source', 'stone', 0.34) : [p.pale, p.soft, p.bold][i]('stone'), i + 2, { high: 0.62 })
    const x = lane.x(start + size / 2)
    start += size
    group.add(loaf)
    return { loaf, x, reach: start }
  })
  group.add(bench(p, (limit + 1) * 0.74 + 0.3, 1.02, p.shade('stone')).translateZ(1.25))
  const quiet = p.deep('stone')
  const tiles = Array.from({ length: limit + 1 }, (_, k) => {
    const off = p.carve(facet(tileGeometry(0.66, 0.2, 0.76, 0.05), k + 4, 0, 0.2), quiet)
    const on = p.carve(facet(tileGeometry(0.66, 0.2, 0.76, 0.05), k + 4, 0, 0.2), p.pale('stone'))
    const holder = new Group()
    holder.position.set((k - limit / 2) * 0.74, 0.02, 1.25)
    holder.add(off, on)
    group.add(holder)
    // 要用到第幾包才湊得出 k。
    return { holder, off, on, need: Math.max(-1, ...cover(sizes, k)) }
  })

  return {
    group,
    seconds: 5.4,
    parts: [...loaves.map(({ loaf }) => [loaf]), ...tiles.map(({ holder }) => [holder])],
    told: () => true,
    pose(u, theme) {
      loaves.forEach(({ loaf, x }, i) => {
        const t = settle(phase(u, i * 0.24, i * 0.24 + 0.14))
        loaf.position.set(x, 1.37 + (1 - t) * 1.3, -1.25)
      })
      tiles.forEach(({ holder, off, on, need }, k) => {
        const begin = need < 0 ? 0 : need * 0.24 + 0.1
        const t = phase(u, begin + (k / (limit + 1)) * 0.1, begin + (k / (limit + 1)) * 0.1 + 0.08)
        holder.rotation.x = (1 - easeInOut(t)) * Math.PI
        on.visible = t > 0.5
        off.visible = !on.visible
        glow(on, theme.accent, bump(t) * 0.5)
      })
    },
  }
}

/* ---------- 同樣長的兩條：上面二十二塊，下面七塊 ---------- */

function naive(p: HeroPalette): Hero {
  const { pair } = DATA
  const counts = pairCounts()
  const unit = 0.46
  const gap = 1.1
  const group = new Group()
  const long = counts.naive * unit + gap
  const startOf = (k: number, at: number) => -long / 2 + (k === 0 ? at : pair[0] + at) * unit + k * gap
  const rows = [{ y: 1.75, z: -1.1 }, { y: 0, z: 1.05 }]
  rows.forEach(({ y, z }, r) => pair.forEach((m, k) => {
    const slab = bench(p, m * unit + 0.3, 1.15, p.shade('stone'), r === 0 ? 0 : 0.42)
    slab.position.set(startOf(k, m / 2), y, z)
    group.add(slab)
    if (r === 0) for (const side of [-1, 1]) {
      const post = pedestal(p, p.soft('stone'), 2.1, 0.32, k * 2 + side + 3)
      post.position.set(startOf(k, m / 2) + side * (m * unit / 2 - 0.25), y - 2.36, z)
      group.add(post)
    }
  }))
  const single: Object3D[] = pair.flatMap((m, k) => Array.from({ length: m }, (_, i) => {
    const bit = p.carve(facet(tileGeometry(unit - 0.09, 0.62, 0.62, 0.05), k * 20 + i, 0, 0.26), i % 2 ? p.pale('stone') : p.soft('stone'))
    bit.position.set(startOf(k, i + 0.5), 0, rows[0].z)
    group.add(bit)
    return bit
  }))
  const bundles = pair.flatMap((m, k) => {
    let at = 0
    return packs(m).map((size, i) => {
      const loaf = ingot(p, size, unit, [p.pale, p.soft, p.bold, p.deep][i]('stone'), k * 5 + i + 2, { high: 0.66, deep: 0.8 })
      loaf.position.set(startOf(k, at + size / 2), 0, rows[1].z)
      at += size
      group.add(loaf)
      return loaf
    })
  })
  const marks = [sign(p, 0.3, p.pale('stone'), 0.4, 3), sign(p, 0.3, stained(p, 'chosen'), 0.4, 5)]
  marks.forEach(({ group: mark }, r) => {
    mark.position.set(-long / 2 - 0.75, rows[r].y, rows[r].z)
    const base = bench(p, 0.9, 0.9, p.shade('stone'), r === 0 ? 0 : 0.42)
    base.position.copy(mark.position)
    group.add(mark, base)
  })
  const prop = pedestal(p, p.soft('stone'), 2.1, 0.32, 8)
  prop.position.set(-long / 2 - 0.75, rows[0].y - 2.36, rows[0].z)
  group.add(prop)

  return {
    group,
    seconds: 4.6,
    parts: [[marks[0].group, ...single], [marks[1].group], ...bundles.map((loaf) => [loaf])],
    anchors: { 0: [single[10], single[11]], 1: [marks[1].group] },
    told: () => true,
    pose(u) {
      single.forEach((bit, i) => {
        const t = cue(u, i, single.length, 0, 0.62)
        bit.visible = t > 0
        bit.position.y = rows[0].y + 0.32 + (1 - settle(t)) * 0.8
      })
      bundles.forEach((loaf, i) => {
        const t = cue(u, i, bundles.length, 0.5, 1)
        loaf.visible = t > 0
        loaf.position.y = rows[1].y + 0.02 + (1 - settle(t)) * 0.9
      })
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.3, yaw: 0.2 }],
  setup: [setup, { pitch: 0.3, yaw: 0.06, floor: -0.28 }],
  split: [split, { pitch: 0.42, yaw: 0, room: [34, 12, 12, 12] }],
  naive: [naive, { pitch: 0.36, yaw: 0, room: [34, 12, 12, 34] }],
})
