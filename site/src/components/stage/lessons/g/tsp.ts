import { Group } from 'three'
import { bump, cue, Duct, medal, settle, shine, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, facet, phase, tileGeometry } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { brassFrame, chessman, feet, pedestal } from '../../scenes/joinery.ts'
import { street } from '../../scenes/map.ts'
import { lesson } from '../kit.ts'
import { bow, lamps, sign, wreath } from '../props.ts'
import { DATA, has, N, NODES, tour } from './tsp.nodes.ts'

/** 街區：四根石座立在點的位置上。 */
function district(p: HeroPalette, unit: number, lit: (i: number) => boolean, seed = 1) {
  const group = new Group()
  const xs = DATA.points.map(({ x }) => x)
  const ys = DATA.points.map(({ y }) => y)
  const [midX, midY] = [(Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2]
  const [wide, deep] = [(Math.max(...xs) - Math.min(...xs) + 1.9) * unit, (Math.max(...ys) - Math.min(...ys) + 1.9) * unit]
  const legs = feet(p, wide - 0.3, deep - 0.3, 0.34)
  legs.position.y = -0.5
  const slab = p.carve(facet(tileGeometry(wide, 0.24, deep, 0.05), seed + 7, 0, 0.2), p.shade('stone'))
  const frame = brassFrame(p, wide, deep, 0.3)
  slab.position.y = frame.position.y = -0.13
  group.add(slab, frame, legs)
  // 街道刻在石板上，路只沿著街道走。
  const mark = (w: number, d: number, x: number, z: number) => {
    const line = p.carve(facet(tileGeometry(w, 0.03, d, 0.006), seed), p.brass())
    line.position.set(x, 0.003, z)
    group.add(line)
  }
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++) mark(0.035, deep - 0.7, (x - midX) * unit, 0)
  for (let y = Math.min(...ys); y <= Math.max(...ys); y++) mark(wide - 0.7, 0.035, 0, (midY - y) * unit)
  const spots = DATA.points.map(({ x, y }) => v((x - midX) * unit, 0.06, (midY - y) * unit))
  const stands = spots.map((spot, i) => {
    const holder = new Group()
    const face = medal(p, 0.36, lit(i) ? stained(p, i === 0 ? 'current' : 'chosen', 'paper', 0.12) : p.pale())
    face.position.y = 0.92
    holder.add(pedestal(p, p.soft('stone'), 0.6, 0.27, i + seed), face)
    holder.position.copy(spot)
    group.add(holder)
    return { holder, face }
  })
  return { group, spots, stands, wide, deep }
}

function top(p: HeroPalette): Hero {
  const group = new Group()
  const { route } = tour()
  const map = district(p, 0.92, () => true)
  map.group.position.set(-0.5, 0, -0.9)
  const lanes = route.slice(1).map((to, k) => {
    const lane = street(p, map.spots[route[k]].clone().setY(0.1), map.spots[to].clone().setY(0.1), stained(p, 'chosen'), 0.085, k + 3)
    map.group.add(lane.group)
    return lane
  })
  const bits = lamps(p, (1 << N) - 1, N, 0.98, { seed: 5 })
  bits.group.position.set(-0.5, 0, 2.95)
  const total = sign(p, 0.6, stained(p, 'chosen', 'paper', 0.1), 1.1, 7)
  total.group.position.set(3.25, -0.6, 1.5)
  total.face.add(wreath(p, 0.74))
  total.face.rotation.x = -0.4
  group.add(map.group, bits.group, total.group)
  return {
    group,
    seconds: 5,
    parts: [...map.stands.map(({ holder }) => [holder]), ...bits.tiles.map((tile, k) => [tile, bits.gems[k]]), [total.group]],
    told: () => true,
    pose(u, theme) {
      // 走到哪個點，那一位才亮。
      route.forEach((id, k) => {
        const start = 0.04 + k * 0.2
        const t = phase(u, start, start + 0.16)
        const stand = map.stands[id]
        stand.holder.scale.setScalar(1 + bump(t) * 0.12)
        shine([stand.face], id === 0 ? theme.accent : theme.chosen, bump(t) * 0.5)
        bits.light(N - 1 - id, t, theme)
        if (k > 0) lanes[k - 1].grow(easeInOut(phase(u, start - 0.18, start)))
      })
      const on = settle(phase(u, 0.8, 1))
      total.face.scale.setScalar(0.8 + 0.2 * on)
      shine([total.face], theme.chosen, bump(phase(u, 0.8, 1)) * 0.5)
    },
  }
}

/** S 是哪些點走過，i 是人停在哪裡。 */
function state(p: HeroPalette): Hero {
  const { mask, at } = DATA.state
  const group = new Group()
  const unit = 1.35
  const bits = lamps(p, mask, N, unit, { seed: 3, high: 0.8 })
  group.add(bits.group)
  const k = N - 1 - at
  const man = chessman(p, stained(p, 'current', 'stone', 0.05), 5, 1.15)
  const perch = pedestal(p, p.soft('stone'), 1.9, 0.44, 6)
  perch.position.set(bits.x(k), -0.68, -1.25)
  man.position.set(bits.x(k), 1.24, -1.25)
  group.add(perch, man)
  // S 是整排燈：一道拱從頭跨到尾。
  const span = bow(p, v(bits.x(0), 1.02, 0.1), v(bits.x(N - 1), 1.02, 0.1), 0.75, stained(p, 'chosen'), 0.075, 4)
  group.add(span.group)
  return {
    group,
    seconds: 3.4,
    parts: [...bits.tiles.map((tile, i) => [tile, bits.gems[i]]), [man], [span.group]],
    told: () => true,
    pose(u, theme) {
      bits.tiles.forEach((_, i) => bits.light(i, cue(u, N - 1 - i, N, 0, 0.6), theme))
      const arch = phase(u, 0.4, 0.7)
      span.group.visible = arch > 0
      span.grow(easeInOut(arch))
      const on = settle(phase(u, 0.56, 0.84))
      man.position.y = 1.24 + (1 - on) * 0.9
      shine([man], theme.accent, bump(phase(u, 0.6, 0.94)) * 0.5)
    },
  }
}

/** 走一段路：集合多亮一位，人換一個點停。 */
function move(p: HeroPalette): Hero {
  const { mask, at, to } = DATA.move
  const group = new Group()
  const unit = 0.86
  const spots = [v(-2.9, 0, 0.8), v(2.9, 0.75, -0.6)]
  const racks = [mask, mask | (1 << to)].map((set, i) => {
    const holder = new Group()
    const bits = lamps(p, set, N, unit, { seed: i * 4 + 3, legs: 0.42 + spots[i].y, tone: i === 0 ? 'source' : 'chosen' })
    const man = chessman(p, stained(p, 'current', 'stone', 0.05), i + 4, 0.92)
    const x = bits.x(N - 1 - (i === 0 ? at : to))
    const perch = pedestal(p, p.soft('stone'), 1.5 + spots[i].y, 0.32, i + 6)
    perch.position.set(x, -0.68 - spots[i].y, -0.9)
    man.position.set(x, 0.84, -0.9)
    holder.add(bits.group, perch, man)
    holder.position.copy(spots[i])
    group.add(holder)
    return { holder, bits, man }
  })
  const start = v(spots[0].x + racks[0].bits.x(N - 1 - at) + 0.36, 1.6, 0)
  const end = v(spots[1].x + racks[1].bits.x(N - 1 - to) - 0.4, 2.4, -1.4)
  const way = new Duct(p, [start, v(start.x + 1, 2.9, -0.2), v(end.x - 1.1, 3.2, -1.2), end], stained(p, 'source'), 0.1, 7)
  group.add(way)
  return {
    group,
    seconds: 3.8,
    parts: [[racks[0].holder], [way], [racks[1].holder]],
    told: () => true,
    pose(u, theme) {
      racks.forEach(({ bits, man }, i) => {
        bits.tiles.forEach((_, k) => bits.light(k, i === 1 && k === N - 1 - to ? phase(u, 0.74, 0.96) : cue(u, k, N, i * 0.12, 0.36 + i * 0.12), theme))
        if (i === 1) {
          const on = settle(phase(u, 0.62, 0.84))
          man.position.y = 0.84 + (1 - on) * 0.8
          shine([man], theme.accent, bump(phase(u, 0.66, 0.92)) * 0.5)
        }
      })
      way.grow(easeInOut(phase(u, 0.38, 0.7)))
    },
  }
}

/** 0011：低兩位亮著，後面的圓牌是它們代表的點。 */
function mask(p: HeroPalette): Hero {
  const group = new Group()
  const unit = 1.5
  const bits = lamps(p, DATA.mask, N, unit, { seed: 4, high: 0.7 })
  group.add(bits.group)
  const stands = bits.tiles.map((_, k) => {
    const bit = N - 1 - k
    const on = has(DATA.mask, bit)
    const stand = sign(p, 0.5, on ? stained(p, 'chosen', 'paper', 0.12) : p.deep(), 1.5, k + 3)
    stand.group.position.set(bits.x(k), -0.68, -1.5)
    group.add(stand.group)
    return { stand, on }
  })
  return {
    group,
    seconds: 3,
    parts: bits.tiles.map((tile, k) => [tile, bits.gems[k], stands[k].stand.face]),
    told: () => true,
    pose(u, theme) {
      stands.forEach(({ stand, on }, k) => {
        const t = cue(u, N - 1 - k, N, 0, 0.6)
        stand.face.scale.setScalar(0.8 + 0.2 * settle(t))
        bits.light(k, phase(u, 0.44 + (N - 1 - k) * 0.08, 0.7 + (N - 1 - k) * 0.08), theme)
        if (on) shine([stand.face], theme.chosen, bump(t) * 0.4)
      })
    },
  }
}

/** 同一批點：左邊走完就停，右邊還要補一段回家的路。 */
function loop(p: HeroPalette): Hero {
  const group = new Group()
  const sides = [tour(), tour(true)].map(({ route }, side) => {
    const map = district(p, 0.68, () => true, side * 5 + 2)
    map.group.position.x = side === 0 ? -2.5 : 2.5
    const lanes = route.slice(1).map((to, k) => {
      const lane = street(p, map.spots[route[k]].clone().setY(0.1), map.spots[to].clone().setY(0.1), stained(p, 'chosen'), 0.08, k + 4)
      map.group.add(lane.group)
      return lane
    })
    group.add(map.group)
    return { map, lanes, route }
  })
  const { map, route } = sides[1]
  const [last, home] = [map.spots[route.at(-1)!].clone().add(v(0, 1.3)), map.spots[0].clone().add(v(0, 1.34))]
  const back = new Duct(p, [last, last.clone().add(v(-1.5, 0.9)), home.clone().add(v(-1.5, 0.7)), home], stained(p, 'current'), 0.08, 8)
  map.group.add(back)
  return {
    group,
    seconds: 4.4,
    parts: [[sides[0].map.group], [sides[1].map.group], [back]],
    told: () => true,
    pose(u, theme) {
      sides.forEach(({ lanes, map: ground, route: order }, side) => {
        lanes.forEach((lane, k) => lane.grow(easeInOut(phase(u, side * 0.06 + k * 0.16, side * 0.06 + 0.2 + k * 0.16))))
        order.forEach((id, k) => shine([ground.stands[id].face], k === 0 ? theme.accent : theme.chosen, bump(phase(u, k * 0.16, k * 0.16 + 0.2)) * 0.45))
      })
      back.grow(easeInOut(phase(u, 0.64, 0.9)))
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.62, yaw: -0.2 }],
  state: [state, { pitch: 0.3, yaw: -0.12, room: [38, 14, 34, 14] }],
  move: [move, { pitch: 0.3, yaw: -0.06, room: [40, 14, 34, 14] }],
  mask: [mask, { pitch: 0.32, yaw: -0.12, room: [16, 14, 34, 14] }],
  loop: [loop, { pitch: 0.56, yaw: -0.12, room: [36, 14, 32, 14] }],
})
