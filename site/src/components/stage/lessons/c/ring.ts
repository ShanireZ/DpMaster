import { Group } from 'three'
import type { Craft } from '../../craft.ts'
import { block, bump, cue, Duct, settle, shine, stack, stained, strip, v } from '../../diagrams/parts.ts'
import { clamp, easeInOut, facet, loft, phase, tileGeometry } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { brassFrame, pedestal } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { bow, columnGeometry, ingot, itemTone, rostrum } from '../props.ts'
import { DATA, N, NODES, run } from './ring.nodes.ts'

const TAU = Math.PI * 2
/** 第 i 堆的顏色在環上和兩份副本裡都一樣。 */
const tone = (p: HeroPalette, i: number): Craft => itemTone(p, i % N)('stone')

/* ---------- 頁首：石輪沿著長軌滾兩圈，把一圈石堆壓成首尾相接的兩份 ---------- */

function top(p: HeroPalette): Hero {
  const { ring } = DATA
  const { start } = run()
  const count = 2 * N
  const unit = 1.5
  const radius = (N * unit) / TAU
  const group = new Group()
  const { group: rail, tiles, x } = strip(p, count, unit, (i) => tone(p, i), { deep: 1.15, seed: 4 })
  rail.position.z = 0.9
  group.add(rail)
  const gems = tiles.map((_, i) => {
    const gem = p.carve(columnGeometry(0.34, i % N + 3), i >= start && i < start + N ? p.crystal() : p.pale('crystal'))
    gem.position.set(x(i), 0.12, 0.9)
    group.add(gem)
    return gem
  })
  // 後面一道矮牆是石輪的路。
  const wall = p.carve(facet(tileGeometry(count * unit + 0.5, 0.9, 1.1, 0.05), 5, 0, 0.2), p.shade('stone'))
  wall.position.set(0, 0.16, -0.75)
  const coping = brassFrame(p, count * unit + 0.5, 1.1, 0.14)
  coping.position.set(0, 0.56, -0.75)
  group.add(wall, coping)
  const wheel = new Group()
  const rims = ring.map((_, i) => {
    const part = new Group()
    for (let k = 0; k < 5; k++) {
      const angle = ((i * 5 + k + 0.5) / (N * 5)) * TAU
      const stone = p.carve(facet(tileGeometry((TAU * radius) / (N * 5) - 0.015, 0.34, 1.02, 0.04), i * 5 + k, 0, 0.2), tone(p, i))
      // 角度 0 在最下方：石輪往右滾時，先壓到地面的是第 0 堆。
      stone.position.set(Math.sin(angle) * (radius - 0.17), -Math.cos(angle) * (radius - 0.17), 0)
      stone.rotation.z = angle
      part.add(stone)
    }
    wheel.add(part)
    return part
  })
  const brass = p.brass()
  const hub = p.carve(facet(loft([[-0.62, 0.16, 0.16], [-0.56, 0.24, 0.24], [0.56, 0.24, 0.24], [0.62, 0.16, 0.16]], 12), 3, 0, 0.1).rotateX(Math.PI / 2), brass)
  wheel.add(hub)
  for (let k = 0; k < N; k++) {
    const spoke = p.carve(facet(tileGeometry(0.11, radius - 0.3, 0.2, 0.02), k, 0, 0.08), brass)
    const angle = (k / N) * TAU
    spoke.position.set(Math.sin(angle) * radius * 0.42, -Math.cos(angle) * radius * 0.42, 0)
    spoke.rotation.z = angle
    wheel.add(spoke)
  }
  wheel.position.set(0, 0.62 + radius, -0.75)
  group.add(wheel)
  const cage = brassFrame(p, N * unit, 1.3, 0.4)
  group.add(cage)
  return {
    group,
    seconds: 7,
    parts: [...rims.map((rim) => [rim]), ...gems.map((gem, i) => [gem, tiles[i]]), [cage]],
    told: () => true,
    pose(u, theme, drift) {
      const rolled = easeInOut(phase(u, 0, 0.78)) * count
      wheel.position.x = (rolled - N) * unit * 0.985
      wheel.rotation.z = -(rolled / N) * TAU
      gems.forEach((gem, i) => {
        const t = phase(rolled, i + 0.3, i + 1.5)
        const own = i % N
        gem.scale.y = 0.05 + (0.14 + ring[own] * 0.17) * settle(t)
        shine([gem], theme.accent, bump(t) * 0.7)
      })
      const t = phase(u, 0.82, 1)
      cage.visible = t > 0
      cage.position.set((x(start) + x(start + N - 1)) / 2, 0.02 + (1 - settle(t)) * 0.9, 0.9)
      hub.rotation.z = drift * 0.1
    },
  }
}

/** 環上的四堆：第 0、3 堆朝向讀者。 */
function circle(p: HeroPalette, radius: number, disc: number, thick: number) {
  const group = new Group()
  group.add(rostrum(p, radius + disc + 0.35, 0.42, 3))
  const spots = DATA.ring.map((_, i) => {
    const angle = TAU / 8 + (i * TAU) / N
    return v(Math.sin(angle) * radius, 0, Math.cos(angle) * radius)
  })
  const piles = DATA.ring.map((count, i) => {
    const pile = stack(p, count, disc, tone(p, i), i + 2, thick)
    pile.group.position.copy(spots[i])
    group.add(pile.group)
    return pile
  })
  return { group, spots, piles }
}

/* ---------- 四堆圍成環：多出來的那條邊 ---------- */

function setup(p: HeroPalette): Hero {
  const { group, spots, piles } = circle(p, 2.05, 0.66, 0.17)
  const links = spots.map((spot, i) => {
    const next = (i + 1) % N
    const extra = i === N - 1
    const reach = 0.72 / spot.distanceTo(spots[next])
    const [a, b] = [spot.clone().lerp(spots[next], reach).setY(0.12), spot.clone().lerp(spots[next], 1 - reach).setY(0.12)]
    const link = bow(p, a, b, extra ? 0.62 : 0.24, extra ? stained(p, 'chosen') : p.soft(), extra ? 0.14 : 0.07, i + 2)
    group.add(link.group)
    return link
  })
  return {
    group,
    seconds: 4,
    parts: [...piles.map(({ group: pile }) => [pile]), [links[N - 1].group]],
    told: () => true,
    pose(u, theme) {
      piles.forEach(({ rise }, i) => rise(cue(u, i, N, 0, 0.5)))
      links.slice(0, -1).forEach((link, i) => link.grow(easeInOut(cue(u, i, N, 0.3, 0.7))))
      const t = phase(u, 0.72, 1)
      links[N - 1].grow(easeInOut(t))
      shine([links[N - 1].group], theme.accent, bump(t) * 0.4)
    },
  }
}

/* ---------- 剪開一處，抄兩遍接成長鏈 ---------- */

function unroll(p: HeroPalette): Hero {
  const { start } = run()
  const group = new Group()
  const ring = circle(p, 1.12, 0.42, 0.1)
  ring.group.position.set(0, 1.5, -2.5)
  ring.group.rotation.y = -0.3
  const foot = pedestal(p, p.soft('stone'), 1.55, 1.1, 5)
  foot.position.set(0, -0.42, -2.5)
  const unit = 1.12
  const inside = (i: number) => i >= start && i < start + N
  const { group: rail, x } = strip(p, 2 * N, unit, (i) => (inside(i) ? stained(p, 'chosen', 'stone', 0.4) : i < N ? p.pale('stone') : p.soft('stone')), { deep: 1.05, seed: 7 })
  rail.position.z = 0.8
  group.add(ring.group, foot, rail)
  const piles = Array.from({ length: 2 * N }, (_, i) => {
    const pile = stack(p, DATA.ring[i % N], 0.4, tone(p, i), (i % N) + 2, 0.1)
    pile.group.position.set(x(i), 0.12, 0.8)
    group.add(pile.group)
    return pile
  })
  // 剪開的地方立一片刀，左右兩段各抄一遍。
  const knife = block(p, 0.12, 0.8, 0.7, stained(p, 'chosen'), 3)
  const cut = ring.spots[start].clone().lerp(ring.spots[(start + N - 1) % N], 0.5)
  knife.position.copy(cut).add(v(0, 0.42))
  knife.rotation.y = Math.atan2(cut.x, cut.z)
  ring.group.add(knife)
  const ways = [-1, 1].map((side) => {
    const way = new Duct(p, [v(side * 1.75, 1.35, -2.1), v(side * 3, 1.5, -1.9), v(side * 2.5 * unit, 1.9, -0.6), v(side * 2 * unit, 1.32, 0.5)], p.soft(), 0.08, side + 4)
    group.add(way)
    return way
  })
  const cage = brassFrame(p, N * unit, 1.2, 0.34)
  group.add(cage)
  return {
    group,
    seconds: 5,
    parts: [...ring.piles.map(({ group: pile }) => [pile]), ...piles.map(({ group: pile }) => [pile]), [cage]],
    told: () => true,
    pose(u, theme) {
      ring.piles.forEach(({ rise }) => rise(1))
      const chop = phase(u, 0, 0.2)
      knife.position.y = 0.42 + (1 - settle(chop)) * 1
      shine([knife], theme.accent, bump(chop) * 0.4)
      ways.forEach((way, k) => way.grow(easeInOut(phase(u, 0.14 + k * 0.26, 0.4 + k * 0.26))))
      piles.forEach(({ rise }, i) => rise(phase(u, 0.24 + Math.floor(i / N) * 0.26 + (i % N) * 0.03, 0.48 + Math.floor(i / N) * 0.26 + (i % N) * 0.03)))
      const t = phase(u, 0.82, 1)
      cage.visible = t > 0
      cage.position.set((x(start) + x(start + N - 1)) / 2, 0.02 + (1 - settle(t)) * 0.8, 0.8)
    },
  }
}

/* ---------- 四個窗口：同一圈，起點逐格右移 ---------- */

function windows(p: HeroPalette): Hero {
  const { start } = run()
  const unit = 0.92
  const group = new Group()
  const bars = DATA.ring.map((_, i) => {
    const place = v(0, (N - 1 - i) * 0.5, (i - (N - 1) / 2) * 1.28)
    const track = strip(p, 2 * N, unit, () => p.deep('stone'), { deep: 0.98, legs: i === N - 1 ? 0.42 : 0, seed: i + 2 })
    track.group.position.copy(place)
    if (i < N - 1) for (const side of [-1, 1]) {
      const post = pedestal(p, p.soft('stone'), place.y + 0.2, 0.3, i * 2 + side + 3)
      post.position.set(side * (N * unit - 0.35), -0.42, place.z)
      group.add(post)
    }
    const bar = ingot(p, N, unit, i === start ? stained(p, 'chosen', 'stone', 0.3) : p.pale('stone'), i + 3, { high: 0.36, deep: 0.74 })
    bar.position.copy(place)
    group.add(track.group, bar)
    return { bar, place, goal: (track.x(i) + track.x(i + N - 1)) / 2, home: (track.x(0) + track.x(N - 1)) / 2 }
  })
  return {
    group,
    seconds: 4.4,
    parts: bars.map(({ bar }) => [bar]),
    told: () => true,
    pose(u, theme) {
      bars.forEach(({ bar, place, goal, home }, i) => {
        const land = settle(cue(u, i, N, 0, 0.45))
        const slide = easeInOut(cue(u, i, N, 0.34, 0.86))
        bar.position.set(home + (goal - home) * slide, place.y + 0.12 + (1 - land) * 0.8, place.z)
        shine([bar], theme.accent, i === start ? bump(phase(u, 0.86, 1)) * 0.5 + clamp((u - 0.9) * 10) * 0.05 : 0)
      })
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.3, yaw: -0.24 }],
  setup: [setup, { pitch: 0.5, yaw: 0, room: [34, 24, 34, 24] }],
  unroll: [unroll, { pitch: 0.36, yaw: -0.1, room: [14, 14, 34, 14] }],
  windows: [windows, { pitch: 0.62, yaw: -0.12, room: [14, 14, 14, 14] }],
})
