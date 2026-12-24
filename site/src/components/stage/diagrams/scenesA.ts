import { Group } from 'three'
import type { Object3D } from 'three'
import { clamp, easeInOut, easeOut, phase } from '../kit.ts'
import { collarGeometry } from '../scenes/flora.ts'
import { jewelGeometry } from '../scenes/gems.ts'
import { glow, hero } from '../scenes/hero.ts'
import type { Hero, HeroPalette } from '../scenes/hero.ts'
import { pedestal, rail } from '../scenes/joinery.ts'
import { itemPiece } from '../scenes/pieces.ts'
import { satchel } from '../scenes/satchel.ts'
import { bugRows, DATA, DIAGRAM_NODES } from './diagramNodes.ts'
import { bench, bump, cue, Duct, over, seated, settle, shine, stack, stained, strip, v } from './parts.ts'

/* ---------- 三件物品站在自己的重量上，旁邊是容量八格的背包 ---------- */

function setup(p: HeroPalette): Hero {
  const { items, capacity } = DATA.setup
  const group = new Group()
  const floor = bench(p, 9.9, 2.9, p.shade('stone'), 0)
  group.add(floor)
  const tones = [p.bold, p.pale, p.soft]
  const goods = items.map(({ w }, i) => {
    const weight = stack(p, w, 0.56, p.pale('stone'), i + 1, 0.24)
    weight.group.position.set(-4.05 + i * 1.6, 0, 0.35)
    const piece = itemPiece(p, i, 0.4, (finish) => tones[i](finish), p.brass())
    piece.position.copy(weight.group.position)
    group.add(weight.group, piece)
    return { weight, piece }
  })
  const { bag, open } = satchel(p, { cloth: p.pale(), side: p.bold(), leather: p.deep('bark'), dark: p.shade(), roll: p.soft() })
  bag.scale.setScalar(0.86)
  bag.rotation.y = -0.3
  bag.position.set(2.05, 0, 0.1)
  group.add(bag)
  // 容量尺：一根銅柱串著八枚環，一環一份重量。
  const gauge = new Group()
  gauge.add(rail(p, v(0, 0.05), v(0, 0.35 + capacity * 0.29), 0.04))
  const rings = Array.from({ length: capacity }, (_, k) => {
    const ring = p.carve(collarGeometry(0.2, 0.17, k), p.crystal())
    gauge.add(ring)
    return ring
  })
  gauge.position.set(4.35, 0, 0.5)
  group.add(gauge)

  return {
    group,
    seconds: 3.6,
    parts: [...goods.map(({ piece, weight }) => [piece, weight.group]), [bag, gauge]],
    anchors: { 3: [bag] },
    pose(u, theme) {
      goods.forEach(({ weight, piece }, i) => {
        const t = cue(u, i, items.length, 0, 0.7)
        weight.rise(t)
        const landed = settle(phase(t, 0.6, 1))
        piece.position.y = weight.top + 0.44 + (1 - landed) * 0.8
        piece.rotation.y = 0.5 + (1 - landed) * 1.4
      })
      open(easeInOut(phase(u, 0.4, 0.8)))
      rings.forEach((ring, k) => {
        const t = cue(u, k, capacity, 0.45, 1)
        ring.position.y = 0.32 + k * 0.29
        ring.scale.setScalar(0.72 + 0.28 * settle(t))
        glow(ring, theme.accent, bump(t) * 0.8 + clamp(t) * 0.16)
      })
    },
  }
}

/* ---------- 上一行的兩格流進下一行的同一格 ---------- */

function decision(p: HeroPalette): Hero {
  const group = new Group()
  const [from, own] = [1, 5]
  const quiet = p.deep('stone')
  const lit = p.pale('stone')
  const back = strip(p, 7, 1.18, (c) => (c === from || c === own ? lit : quiet), { seed: 2 })
  back.group.position.set(0, 1.9, -1.05)
  const front = strip(p, 7, 1.18, (c) => (c === own ? p.bold('stone') : quiet), { seed: 5 })
  front.group.position.set(0, 0, 1.1)
  group.add(back.group, front.group)
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 2.05, 0.36, side + 4)
    post.position.set(side * 3.75, -0.62, -1.05)
    group.add(post)
  }
  const olds = [from, own].map((c, i) => {
    const seat = seated(p, 0.46, p.crystal(), i + 3)
    seat.group.position.set(back.x(c), 2.02, -1.05)
    group.add(seat.group)
    return seat
  })
  const answer = seated(p, 0.6, p.crystal(), 8)
  answer.group.position.set(front.x(own), 0.12, 1.1)
  group.add(answer.group)
  const skip = new Duct(p, [v(back.x(own) + 0.2, 2.55, -0.75), v(back.x(own) + 0.5, 2.7, 0.3), v(front.x(own) + 0.3, 2.1, 1), v(front.x(own) + 0.12, 1.28, 1.1)], p.pale(), 0.075, 4)
  const take = new Duct(p, [v(back.x(from) + 0.2, 2.55, -0.75), v(back.x(from) + 0.8, 2.9, 0.9), v(front.x(own) - 2.2, 1.6, 1.4), v(front.x(own) - 0.42, 0.95, 1.12)], stained(p, 'source', 'paper'), 0.075, 9)
  // 要補上的價值：一顆寶石套在「取」的管上。
  const bonus = new Group()
  bonus.add(p.carve(jewelGeometry(0.36, 5, 1.2), stained(p, 'source', 'crystal')), p.carve(collarGeometry(0.33, 0.14, 2), p.brass()))
  take.way.getPoint(0.55, bonus.position)
  group.add(skip, take, bonus)

  return {
    group,
    seconds: 4.2,
    parts: [[olds[0].group, back.tiles[from]], [olds[1].group, back.tiles[own]], [bonus], [answer.group, front.tiles[own]], [skip]],
    told: () => true,
    pose(u, theme) {
      olds.forEach(({ gem }, i) => glow(gem, theme.accent, 0.12 + bump(phase(u, i * 0.1, 0.3 + i * 0.1)) * 0.7))
      const first = easeInOut(phase(u, 0.12, 0.5))
      const second = easeInOut(phase(u, 0.28, 0.8))
      skip.grow(first)
      take.grow(second)
      const ring = settle(phase(u, 0.5, 0.68))
      bonus.scale.setScalar(0.7 + 0.3 * ring)
      bonus.rotation.set(0.3, ring * 1.6, -0.5)
      const done = phase(u, 0.78, 1)
      answer.gem.scale.setScalar(0.62 + 0.38 * settle(done))
      glow(answer.gem, theme.accent, bump(done) * 0.8 + done * 0.24)
    },
  }
}

/* ---------- 同一件物品：逆推每格都是一次，正推越疊越高 ---------- */

function bug(p: HeroPalette): Hero {
  const { columns } = DATA.bug
  const { reverse, forward } = bugRows()
  const group = new Group()
  const wrong = stained(p, 'invalid', 'stone', 0.3)
  const good = p.pale('stone')
  const row = (values: number[], y: number, z: number, tone: (i: number) => typeof good, seed: number) => {
    const lane = strip(p, columns.length, 1.85, () => p.deep('stone'), { deep: 0.62, seed })
    lane.group.position.set(0.45, y, z)
    group.add(lane.group)
    const piles = values.map((value, i) => {
      const pile = stack(p, value, 0.45, tone(i), seed + i, 0.155)
      const holder = new Group()
      holder.add(pile.group, ...(value === 0 ? [seated(p, 0.2, p.shade('crystal'), seed + i).group] : []))
      holder.position.set(lane.x(i) + 0.45, y + 0.12, z)
      group.add(holder)
      return { ...pile, holder }
    })
    return { lane, piles }
  }
  const above = row(reverse, 2.3, -1.15, () => good, 2)
  const below = row(forward, 0, 1.05, (i) => (i > 1 ? wrong : good), 7)
  const links = columns.slice(1).map((_, i) => {
    const [a, b] = [below.piles[i], below.piles[i + 1]]
    const start = a.holder.position.clone().add(v(0.12, Math.max(0.42, a.top) + 0.06, 0))
    const end = b.holder.position.clone().add(v(-0.16, b.top + 0.08, 0))
    const duct = new Duct(p, over(start, end, 0.62, 0.15), stained(p, 'invalid', 'paper'), 0.06, i + 3)
    group.add(duct)
    return duct
  })
  const marks = [{ y: 2.3, z: -1.15, tone: 'chosen' as const }, { y: 0, z: 1.05, tone: 'invalid' as const }].map(({ y, z, tone }, i) => {
    const mark = seated(p, 0.34, stained(p, tone, 'crystal'), i + 12)
    const stand = pedestal(p, p.soft('stone'), 0.6, 0.34, i + 3)
    const holder = new Group()
    mark.group.position.y = 0.6
    holder.add(stand, mark.group)
    holder.position.set(-3.95, y - 0.4, z)
    group.add(holder)
    return holder
  })
  for (const x of [-3.0, 3.9]) {
    const post = pedestal(p, p.soft('stone'), 2.45, 0.34, x > 0 ? 3 : 5)
    post.position.set(x, -0.62, -1.15)
    group.add(post)
  }
  const parts: Object3D[][] = [...above.piles, ...below.piles].map(({ holder }) => [holder])

  return {
    group,
    seconds: 5,
    parts: [...parts, ...marks.map((mark) => [mark])],
    told: () => true,
    pose(u, theme) {
      above.piles.forEach((pile, i) => pile.rise(cue(u, above.piles.length - 1 - i, above.piles.length, 0, 0.36)))
      below.piles.forEach((pile, i) => {
        const t = cue(u, i, below.piles.length, 0.36, 1)
        pile.rise(phase(t, 0.45, 1))
        if (i > 0) links[i - 1].grow(easeInOut(phase(t, 0, 0.55)))
        shine([pile.group], theme.invalid, i > 1 ? easeOut(t) * 0.12 : 0)
      })
    },
  }
}

export const SCENES = {
  'a/setup': hero(DIAGRAM_NODES['a/setup'], setup, { pitch: 0.26, yaw: 0.1, sway: 0, floor: -0.28, turnLimit: 0.6, room: [34, 12, 16, 12] }),
  'a/decision': hero(DIAGRAM_NODES['a/decision'], decision, { pitch: 0.36, yaw: -0.14, sway: 0, floor: -0.68, turnLimit: 0.6, room: [36, 12, 30, 12] }),
  'a/bug': hero(DIAGRAM_NODES['a/bug'], bug, { pitch: 0.24, yaw: 0.08, sway: 0, floor: -0.68, turnLimit: 0.6, room: [32, 12, 12, 18] }),
}
