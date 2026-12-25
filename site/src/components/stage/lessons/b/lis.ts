import { Group } from 'three'
import { block, bump, cue, Duct, over, seated, settle, shine, stack, stained, strip, v } from '../../diagrams/parts.ts'
import { easeInOut, lerp, phase } from '../../kit.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { columnGeometry, columns } from '../props.ts'
import { best, DATA, NODES, run, slot } from './lis.nodes.ts'

/* ---------- 頁首：後排是原來的數，前排用石片疊出「以它結尾有多長」，被選的一條一路往上 ---------- */

function top(p: HeroPalette): Hero {
  const { values } = DATA
  const { lengths, previous, indices } = run()
  const n = values.length
  const unit = 1.08
  const on = (i: number) => indices.includes(i)
  const group = new Group()
  const back = columns(p, values, unit, { high: 2.1, legs: 0, seed: 3, tone: (i) => (on(i) ? p.pale('stone') : p.deep('stone')), gem: (i) => (on(i) ? p.crystal() : p.pale('crystal')) })
  back.group.position.set(0, 1.35, -1.6)
  group.add(back.group)
  for (const side of [-1, 0, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.55, 0.44, side + 4)
    post.position.set(side * (n * unit * 0.5 - 0.3), -0.45, -1.6)
    group.add(post)
  }
  const front = strip(p, n, unit, (i) => (on(i) ? p.pale('stone') : p.deep('stone')), { deep: 0.96, seed: 5 })
  front.group.position.set(0, 0, 1)
  group.add(front.group)
  const thick = 0.25
  const piles = lengths.map((length, i) => {
    const pile = stack(p, length, 0.4, on(i) ? stained(p, 'chosen', 'stone', 0.14) : p.soft('stone'), i + 1, thick)
    pile.group.position.set(front.x(i), 0.13, 1)
    group.add(pile.group)
    return pile
  })
  const tip = (i: number) => v(front.x(i), 0.16 + lengths[i] * thick, 1)
  const links = previous.flatMap((j, i) => {
    if (j < 0) return []
    const picked = on(i) && on(j)
    const duct = new Duct(p, over(tip(j), tip(i).add(v(-0.1, 0.04)), 0.42 + (i - j) * 0.09, 0.16), picked ? stained(p, 'chosen') : p.bold(), picked ? 0.075 : 0.035, i + 2)
    group.add(duct)
    return [{ duct, i }]
  })
  return {
    group,
    seconds: 6.5,
    parts: [...back.gems.map((gem, i) => [gem, back.tiles[i]]), ...piles.map((pile, i) => [pile.group, front.tiles[i]])],
    told: () => true,
    pose(u, theme) {
      values.forEach((value, i) => back.lift(i, value, cue(u, i, n, 0, 0.3), theme))
      piles.forEach((pile, i) => pile.rise(cue(u, i, n, 0.22, 0.9)))
      links.forEach(({ duct, i }) => duct.grow(easeInOut(cue(u, i, n, 0.2, 0.88))))
    },
  }
}

/* ---------- 九個數，挑出一路升高的五個 ---------- */

function setup(p: HeroPalette): Hero {
  const { values, chain } = DATA
  const unit = 1.02
  const on = (i: number) => chain.includes(i)
  const lane = columns(p, values, unit, { high: 2.3, seed: 3, tone: (i) => (on(i) ? stained(p, 'chosen', 'stone', 0.32) : p.pale('stone')), gem: (i) => (on(i) ? p.crystal() : p.pale('crystal')) })
  const { group } = lane
  // 不在鏈上的退後一步，鏈上的站到前面。
  const depth = (i: number) => (on(i) ? 0.16 : -0.22)
  lane.gems.forEach((gem, i) => { gem.position.z = depth(i) })
  const side = (i: number) => v(lane.x(i), 0.16 + lane.tall(values[i]) * 0.74, 0.42)
  const links = chain.slice(1).map((i, k) => {
    const [a, b] = [side(chain[k]).add(v(0.16, 0)), side(i).add(v(-0.2, 0))]
    const duct = new Duct(p, [a, v(lerp(a.x, b.x, 0.4), a.y, 0.95), v(lerp(a.x, b.x, 0.6), b.y - 0.1, 0.95), b], stained(p, 'chosen'), 0.075, k + 4)
    group.add(duct)
    return duct
  })
  const at = v(lane.x(8) + 1.75, 0, 0)
  const post = pedestal(p, p.soft('stone'), 0.9, 0.5, 6)
  post.position.copy(at).setY(-0.44)
  const total = seated(p, 0.44, p.crystal(), 7)
  total.group.position.copy(at).setY(0.46)
  group.add(post, total.group, rail(p, v(lane.x(8) + 0.7, -0.2, 0), at.clone().setY(-0.2), 0.045))
  return {
    group,
    seconds: 4.4,
    parts: [...lane.gems.map((gem, i) => [gem, lane.tiles[i]]), [total.group, post]],
    anchors: { ...Object.fromEntries(lane.gems.map((gem, i) => [i, [gem]])), [values.length]: [total.group] },
    told: () => true,
    pose(u, theme) {
      values.forEach((value, i) => lane.lift(i, value, cue(u, i, values.length, 0, 0.4), theme))
      links.forEach((duct, k) => duct.grow(easeInOut(phase(u, 0.36 + k * 0.12, 0.54 + k * 0.12))))
      const t = phase(u, 0.82, 1)
      total.gem.scale.setScalar(0.72 + 0.28 * settle(t))
      glow(total.gem, theme.accent, bump(t) * 0.8 + t * 0.12)
    },
  }
}

/* ---------- 左邊三條鏈，挑最長的接上自己 ---------- */

function decision(p: HeroPalette): Hero {
  const { before, now } = DATA
  const most = best()
  const first = before.findIndex(({ length }) => length === most)
  const group = new Group()
  const thick = 0.3
  const spots = [...before.map(({ value, length }, i) => ({ value, length, x: -3.9 + i * 2, chosen: i === first })), { value: now, length: most + 1, x: 3.2, chosen: false }]
  const seats = spots.map(({ value, length, x, chosen }, i) => {
    const mine = i === before.length
    const seat = new Group()
    seat.position.x = x
    seat.add(block(p, 1.55, 0.3, 1.55, mine ? p.pale('stone') : p.deep('stone'), i + 2))
    const pile = stack(p, length, 0.6, mine ? stained(p, 'current', 'stone', 0.16) : chosen ? stained(p, 'chosen', 'stone', 0.14) : stained(p, 'source', 'stone', 0.2), i + 2, thick)
    pile.group.position.y = 0.16
    const gem = p.carve(columnGeometry(0.36, i + 5), mine ? p.crystal() : p.pale('crystal'))
    gem.scale.y = 0.3 + value * 0.11
    gem.position.y = 0.16 + length * thick
    seat.add(pile.group, gem)
    group.add(seat)
    return { seat, pile, gem, rest: gem.position.y }
  })
  const ducts = before.map((_, i) => {
    const a = v(spots[i].x + 0.1, 0.2 + spots[i].length * thick * 0.6, 0.66)
    const b = v(spots[3].x - 0.62, 0.22 + most * thick, 0.35)
    const duct = new Duct(p, [a, a.clone().add(v(0.5, -0.1, 0.75 + (2 - i) * 0.3)), b.clone().add(v(-1.3, -0.35, 0.95 + (2 - i) * 0.3)), b], stained(p, i === first ? 'chosen' : 'source'), i === first ? 0.1 : 0.05, i + 3)
    group.add(duct)
    return duct
  })
  const base = strip(p, 2, 4.9, () => p.shade('stone'), { deep: 0.44, legs: 0.36, seed: 3 })
  base.group.position.y = -0.24
  group.add(base.group)
  return {
    group,
    seconds: 4.6,
    parts: seats.map(({ seat }, i) => [seat, ...(i < 3 ? [ducts[i]] : [])]),
    anchors: Object.fromEntries(seats.map(({ gem }, i) => [i, [gem]])),
    told: () => true,
    pose(u, theme) {
      seats.forEach(({ pile, gem, rest }, i) => {
        const [a, b] = i < 3 ? [i * 0.08, 0.3 + i * 0.08] : [0.66, 0.96]
        pile.rise(phase(u, a, b))
        gem.position.y = rest + (1 - settle(phase(u, a + 0.08, b + 0.04))) * 0.9
      })
      ducts.forEach((duct, i) => duct.grow(easeInOut(phase(u, 0.4 + i * 0.05, 0.68 + i * 0.05))))
      shine([seats[3].pile.discs.at(-1)!], theme.accent, bump(phase(u, 0.88, 1)) * 0.6)
    },
  }
}

/* ---------- 上排接在尾巴後面，下排把第一個不夠小的換下來 ---------- */

function patience(p: HeroPalette): Hero {
  const group = new Group()
  const unit = 1.5
  const rows = [DATA.append, DATA.replace].map((example, r) => {
    const at = slot(example)
    const added = at === example.tails.length
    const place = v(0, r === 0 ? 1.05 : 0, r === 0 ? -1.45 : 1.25)
    const lane = strip(p, 4, unit, (k) => (k < example.tails.length ? p.pale('stone') : p.deep('stone')), { deep: 0.86, legs: r === 0 ? 0 : 0.42, seed: r + 3 })
    lane.group.position.copy(place)
    group.add(lane.group)
    const tiles = example.tails.map((_, k) => {
      const cube = new Group()
      cube.add(block(p, 1.02, 0.52, 0.94, !added && k === at ? stained(p, 'invalid', 'stone', 0.24) : p.soft('stone'), r * 5 + k + 1))
      cube.position.copy(place).add(v(lane.x(k), 0.4, 0))
      group.add(cube)
      return { cube, rest: cube.position.clone() }
    })
    const fresh = new Group()
    fresh.add(block(p, 1.02, 0.52, 0.94, added ? stained(p, 'chosen', 'stone', 0.2) : p.bold('stone'), r + 9))
    const goal = place.clone().add(v(lane.x(at), added ? 0.4 : 1.02, 0))
    fresh.position.copy(goal)
    group.add(fresh)
    return { tiles, fresh, goal, at, added }
  })
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.25, 0.42, side + 4)
    post.position.set(side * 2.5, -0.5, -1.45)
    group.add(post)
  }
  const n = DATA.append.tails.length + 1
  return {
    group,
    seconds: 4.8,
    parts: rows.flatMap(({ tiles, fresh }) => [...tiles.map(({ cube }) => [cube]), [fresh]]),
    told: () => true,
    pose(u) {
      rows.forEach(({ tiles, fresh, goal, at, added }, r) => {
        tiles.forEach(({ cube, rest }, k) => { cube.position.copy(rest).add(v(0, (1 - settle(cue(u, r * n + k, n * 2, 0, 0.36))) * 0.6)) })
        const t = easeInOut(phase(u, 0.36 + r * 0.28, 0.62 + r * 0.28))
        // 新的數先掠過前面幾格比大小，再落到自己的位置。
        const from = goal.clone().add(v(-at * unit - 1.4, 0.8, 0))
        fresh.position.lerpVectors(from, goal, t)
        fresh.position.y = goal.y + Math.sin(Math.PI * t) * 0.35 + (1 - t) * 0.8
        fresh.visible = u > 0.34 + r * 0.28
        if (added) return
        const out = easeInOut(phase(u, 0.8, 1))
        const { cube, rest } = tiles[at]
        cube.position.copy(rest).add(v(0, -out * 0.1, out * 0.72))
        fresh.position.y -= out * 0.62
        cube.rotation.x = out * 0.34
      })
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.28, yaw: 0.2 }],
  setup: [setup, { pitch: 0.24, yaw: 0, room: [30, 14, 14, 14] }],
  decision: [decision, { pitch: 0.36, yaw: 0, room: [34, 14, 14, 14] }],
  patience: [patience, { pitch: 0.5, yaw: 0, room: [26, 14, 14, 14] }],
})
