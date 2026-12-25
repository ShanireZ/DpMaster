import { Group } from 'three'
import type { Vector3 } from 'three'
import { bench, block, bump, cue, Duct, seated, settle, shine, stained, strip, v } from '../../diagrams/parts.ts'
import { easeInOut, phase } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { brassFrame, pedestal } from '../../scenes/joinery.ts'
import { itemPiece } from '../../scenes/pieces.ts'
import { lesson } from '../kit.ts'
import { bow, ingot, itemTone } from '../props.ts'
import { DATA, NODES, origins, pairs, picked } from './palindrome.nodes.ts'

/* ---------- 頁首：越往中間越高的台階，對稱的棋形兩兩被拱連起來 ---------- */

function top(p: HeroPalette): Hero {
  const { mirror } = DATA
  const n = mirror.length
  const middle = (n - 1) / 2
  const unit = 1.5
  const group = new Group()
  const high = (i: number) => (middle - Math.abs(i - middle)) * 0.42
  const x = (i: number) => (i - middle) * unit
  const base = bench(p, n * unit + 0.3, 1.9, p.shade('stone'))
  group.add(base)
  const steps = mirror.map((kind, i) => {
    const step = block(p, unit - 0.08, high(i) + 0.42, 1.6, i === middle ? p.bold('stone') : i % 2 ? p.pale('stone') : p.soft('stone'), i + 3)
    step.position.set(x(i), (high(i) + 0.42) / 2, 0)
    const piece = itemPiece(p, kind, 0.4, itemTone(p, kind), p.brass())
    group.add(step, piece)
    return { step, piece, y: high(i) + 0.44 + 0.42 }
  })
  const arches = Array.from({ length: middle }, (_, k) => {
    const [i, j] = [middle - k - 1, middle + k + 1]
    const foot = (id: number): Vector3 => v(x(id), high(id) + 0.44, -0.62)
    const arch = bow(p, foot(i), foot(j), 1.55 + k * 1.05, k === middle - 1 ? stained(p, 'chosen') : itemTone(p, 2 - k)(), 0.1 + k * 0.015, k + 4)
    group.add(arch.group)
    return arch
  })
  const seat = brassFrame(p, unit - 0.02, 1.66, 0.14)
  seat.position.set(0, high(middle) + 0.36, 0)
  group.add(seat)
  return {
    group,
    seconds: 6,
    parts: [...steps.map(({ step, piece }) => [piece, step]), [seat], ...arches.map((arch) => [arch.group])],
    told: () => true,
    pose(u, theme, drift) {
      steps.forEach(({ piece, y }, i) => {
        const ring = Math.abs(i - middle)
        const t = phase(u, ring * 0.24, ring * 0.24 + 0.2)
        piece.position.set(x(i), y + (1 - settle(t)) * 1.2, 0.12)
        piece.rotation.y = 0.5 + drift * 0.12 * (i < middle ? 1 : -1)
        piece.visible = t > 0
      })
      arches.forEach((arch, k) => {
        const t = phase(u, 0.3 + k * 0.24, 0.52 + k * 0.24)
        arch.grow(easeInOut(t))
        shine([arch.group], theme.accent, bump(t) * 0.3)
      })
    },
  }
}

/* ---------- 一個單字：留下的字升起，兩兩連成拱 ---------- */

function setup(p: HeroPalette): Hero {
  const { word } = DATA
  const n = word.length
  const ids = picked(word)
  const unit = 1.12
  const { group, tiles, x } = strip(p, n, unit, (i) => (ids.includes(i) ? p.pale('stone') : p.deep('stone')), { deep: 1.2, seed: 3 })
  const lifts = ids.map((i) => {
    const slab = block(p, unit - 0.12, 0.5, 1.04, itemTone(p, 1)('stone'), i + 4)
    slab.position.x = x(i)
    group.add(slab)
    tiles[i].visible = false
    return slab
  })
  const center = ids[(ids.length - 1) / 2]
  const crown = brassFrame(p, unit - 0.1, 1.06, 0.12)
  crown.position.x = x(center)
  group.add(crown)
  const links = pairs(ids).map(([a, b], k) => {
    const link = bow(p, v(x(a), 0.66, -0.4), v(x(b), 0.66, -0.4), k === 0 ? 1.6 : 0.8, k === 0 ? stained(p, 'chosen') : p.bold(), 0.09, k + 3)
    group.add(link.group)
    return link
  })
  const slot = new Map(ids.map((id, k) => [id, k]))
  return {
    group,
    seconds: 4.2,
    parts: [...Array.from({ length: n }, (_, i) => [slot.has(i) ? lifts[slot.get(i)!] : tiles[i]]), [links[0].group]],
    told: () => true,
    pose(u) {
      const lift = (k: number) => settle(cue(u, k, ids.length, 0, 0.5))
      lifts.forEach((slab, k) => { slab.position.y = 0.1 + lift(k) * 0.26 })
      crown.position.y = 0.3 + lift((ids.length - 1) / 2) * 0.26
      links.forEach((link, k) => link.grow(easeInOut(phase(u, 0.72 - k * 0.22, 0.96 - k * 0.22))))
    },
  }
}

/* ---------- 兩端相同就裹住；不同就丟一端 ---------- */

function collapse(p: HeroPalette): Hero {
  const group = new Group()
  const unit = 0.92
  const n = 5
  const side = (at: Vector3, seed: number) => {
    const { group: row, x } = strip(p, n, unit, () => p.deep('stone'), { deep: 1.1, legs: at.y > 0.3 ? 0 : 0.42, seed })
    row.position.copy(at)
    group.add(row)
    if (at.y > 0.3) for (const edge of [-1, 1]) {
      const post = pedestal(p, p.soft('stone'), at.y + 0.2, 0.32, seed + edge)
      post.position.set(at.x + edge * 1.9, -0.42, at.z)
      group.add(post)
    }
    return (i: number) => at.x + x(i)
  }
  const chess = (kind: number, spot: Vector3) => {
    const piece = itemPiece(p, kind, 0.34, itemTone(p, kind), p.brass())
    piece.position.copy(spot)
    piece.rotation.y = 0.5
    group.add(piece)
    return piece
  }
  // 左：兩端同形，拱跨過里層。
  const left = v(-2.75, 0, 0.6)
  const xl = side(left, 3)
  const inner = ingot(p, 3, unit, p.pale('stone'), 4, { high: 0.42, deep: 0.8 })
  inner.position.set(left.x, 0.12, left.z)
  group.add(inner)
  const twins = [0, n - 1].map((i) => chess(1, v(xl(i), 0.5, left.z)))
  const wrap = bow(p, v(xl(0), 0.95, left.z), v(xl(n - 1), 0.95, left.z), 0.75, stained(p, 'chosen'), 0.1, 3)
  group.add(wrap.group)
  // 右：兩端不同，前後兩道各丟一端。
  const rows = [v(2.75, 0.62, -0.75), v(2.75, 0, 0.95)]
  const bars = rows.map((at, k) => {
    const x = side(at, k + 6)
    const bar = ingot(p, 4, unit, k === 0 ? p.pale('stone') : p.soft('stone'), k + 5, { high: 0.42, deep: 0.8 })
    bar.position.set((x(k === 0 ? 1 : 0) + x(k === 0 ? 4 : 3)) / 2, at.y + 0.12, at.z)
    group.add(bar)
    const lone = chess(k === 0 ? 0 : 2, v(x(k === 0 ? 0 : 4), at.y + 0.5, at.z))
    return { bar, lone, at }
  })
  const crest = seated(p, 0.36, p.crystal(), 4)
  crest.group.position.set(2.75, 2.1, -0.95)
  const stem = pedestal(p, p.soft('stone'), 1.45, 0.28, 8)
  stem.position.set(2.75, 0.68, -1.6)
  crest.group.position.z = -1.6
  // 兩種丟法的長度都送上去比。
  const climbs = [
    new Duct(p, [v(4.1, 1.2, -0.8), v(4.9, 1.9, -0.9), v(4.2, 2.7, -1.5), v(3.3, 2.45, -1.6)], p.soft(), 0.075, 11),
    new Duct(p, [v(1.45, 0.62, 0.9), v(0.5, 1.7, 0.5), v(1, 2.9, -1.3), v(2.2, 2.45, -1.6)], p.soft(), 0.075, 12),
  ]
  group.add(crest.group, stem, ...climbs)
  return {
    group,
    seconds: 4.8,
    parts: [[inner], [wrap.group, ...twins], [bars[0].bar, bars[0].lone], [bars[1].bar, bars[1].lone], [crest.group]],
    anchors: { 1: [wrap.group], 2: [bars[0].bar], 3: [bars[1].bar] },
    told: () => true,
    pose(u, theme) {
      twins.forEach((piece, k) => { piece.position.y = 0.5 + (1 - settle(phase(u, 0.05 + k * 0.05, 0.25 + k * 0.05))) * 0.9 })
      wrap.grow(easeInOut(phase(u, 0.24, 0.48)))
      // 落單的一端被推到格子外沿。
      bars.forEach(({ lone, at }, k) => {
        const t = easeInOut(phase(u, 0.42 + k * 0.14, 0.62 + k * 0.14))
        lone.position.y = at.y + 0.5 - t * 0.08
        lone.rotation.z = (k === 0 ? 1 : -1) * t * 0.5
        lone.position.x = (k === 0 ? rows[k].x - 2 * unit : rows[k].x + 2 * unit) + (k === 0 ? -1 : 1) * t * 0.16
      })
      climbs.forEach((climb, k) => climb.grow(easeInOut(phase(u, 0.56 + k * 0.06, 0.82 + k * 0.06))))
      const t = phase(u, 0.8, 1)
      crest.gem.position.y = 0.36 * 1.2 + (1 - settle(t)) * 0.8
      shine([crest.gem], theme.accent, bump(t) * 0.7)
    },
  }
}

/* ---------- 補上鏡像 ---------- */

function insert(p: HeroPalette): Hero {
  const { source } = DATA
  const { palindrome, from: spots } = origins(source)
  const unit = 1.2
  const group = new Group()
  const back = strip(p, source.length, unit, () => p.pale('stone'), { deep: 1.1, legs: 0, seed: 3 })
  const [high, deep] = [1.5, -1.5]
  back.group.position.set(0, high, deep)
  group.add(back.group)
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), high + 0.2, 0.42, side + 4)
    post.position.set(side * (source.length * unit * 0.5 - 0.2), -0.42, deep)
    group.add(post)
  }
  const front = strip(p, palindrome.length, unit, () => p.deep('stone'), { deep: 1.2, seed: 6 })
  front.group.position.z = 1
  group.add(front.group)
  const slabs = spots.map((spot, i) => {
    const slab = block(p, unit - 0.14, 0.44, 1.02, spot === null ? stained(p, 'source', 'stone', 0.3) : p.pale('stone'), i + 3)
    group.add(slab)
    return slab
  })
  const ducts = spots.flatMap((spot, i) => {
    if (spot === null) return []
    const duct = new Duct(p, [v(back.x(spot), high - 0.1, deep + 0.66), v(back.x(spot), high - 0.3, deep + 1.3), v(front.x(i), 1.3, 0.3), v(front.x(i), 0.6, 0.62)], p.soft(), 0.055, i + 2)
    group.add(duct)
    return [{ duct, i }]
  })
  const fresh = spots.flatMap((spot, i) => (spot === null ? [i] : []))
  const cage = brassFrame(p, fresh.length * unit, 1.3, 0.3)
  cage.position.x = (front.x(fresh[0]) + front.x(fresh.at(-1)!)) / 2
  group.add(cage)
  return {
    group,
    seconds: 4.6,
    parts: [...back.tiles.map((tile) => [tile]), ...slabs.map((slab) => [slab]), [cage]],
    told: () => true,
    pose(u, theme) {
      ducts.forEach(({ duct }, k) => duct.grow(easeInOut(cue(u, k, ducts.length, 0, 0.5))))
      slabs.forEach((slab, i) => {
        const order = ducts.findIndex((duct) => duct.i === i)
        const t = order < 0 ? phase(u, 0.62 + fresh.indexOf(i) * 0.08, 0.84 + fresh.indexOf(i) * 0.08) : cue(u, order, ducts.length, 0.14, 0.62)
        slab.position.set(front.x(i), 0.3 + (1 - settle(t)) * (order < 0 ? 1.4 : 0.5), 1)
        slab.visible = t > 0
        shine([slab], theme.accent, order < 0 ? bump(t) * 0.35 : 0)
      })
      const t = settle(phase(u, 0.86, 1))
      cage.visible = u > 0.86
      cage.position.set(cage.position.x, 0.04 + (1 - t) * 0.5, 1)
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.18, yaw: -0.26 }],
  setup: [setup, { pitch: 0.42, yaw: -0.08, room: [34, 14, 14, 14] }],
  collapse: [collapse, { pitch: 0.4, yaw: -0.06, room: [34, 14, 14, 14] }],
  insert: [insert, { pitch: 0.46, yaw: -0.1, room: [14, 14, 34, 14] }],
})
