import { Group, TorusGeometry } from 'three'
import { bench, block, bump, cue, Duct, seated, settle, shine, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, facet, lerp, loft, phase } from '../../kit.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { chain, columnGeometry, columns, hoop } from '../props.ts'
import { DATA, NODES, route, run } from './fsm.nodes.ts'

/* ---------- 頁首：兩條並行的軌道，最好的一條路在兩軌之間換來換去 ---------- */

function top(p: HeroPalette): Hero {
  const { values } = DATA
  const { table, value: most } = run()
  const states = route()
  const n = values.length
  const unit = 1.42
  const group = new Group()
  const places = [v(0.3, 1.3, -1.75), v(0.3, 0, 0.75)]
  const lanes = table.map((row, s) => {
    const lane = columns(p, row, unit, { most, high: 1.25, legs: s === 0 ? 0 : 0.42, seed: s + 3, tone: (i) => (states[i] === s ? p.pale('stone') : s === 0 ? p.soft('stone') : p.deep('stone')), gem: (i) => (states[i] === s ? p.crystal() : p.pale('crystal')) })
    lane.group.position.copy(places[s])
    group.add(lane.group)
    return lane
  })
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.45, 0.46, side + 4)
    post.position.copy(places[0]).add(v(side * 3.6, -1.72))
    group.add(post)
  }
  // 最前面一排是原來的數，被選的那幾個套上銅圈。
  const items = values.map((value, i) => {
    const x = lanes[1].x(i + 1) + 0.3
    const seat = block(p, 0.92, 0.3, 0.8, p.pale('stone'), i + 4)
    seat.position.set(x, -0.26, 2.55)
    const gem = p.carve(columnGeometry(0.26, i + 7), p.bold('crystal'))
    gem.position.set(x, -0.1, 2.55)
    gem.scale.y = 0.16 + value * 0.09
    group.add(seat, gem)
    const ring = states[i + 1] === 1 ? hoop(p, 0.4, 0.055) : null
    if (ring) {
      ring.position.set(x, 0.02, 2.55)
      group.add(ring)
    }
    return { seat, gem, ring }
  })
  const at = (s: number, i: number, side: number) => places[s].clone().add(v(lanes[s].x(i) + side * 0.5, 0.3, 0))
  const feeds = values.flatMap((_, k) => {
    const i = k + 1
    return [[0, 0], [1, 0], [0, 1]].map(([a, b]) => {
      const picked = states[k] === a && states[i] === b
      const [from, to] = [at(a, k, 1), at(b, i, -1)]
      const bend = a === b ? 0.1 : 0.3
      const duct = new Duct(p, [from, from.clone().add(v(bend, 0.34, 0.3)), to.clone().add(v(-bend, 0.34, 0.3)), to], picked ? stained(p, 'chosen') : p.bold(), picked ? 0.085 : 0.032, i * 3 + a + b)
      group.add(duct)
      return { duct, i }
    })
  })
  return {
    group,
    seconds: 6.5,
    parts: [...items.map(({ gem, seat }) => [gem, seat]), ...lanes.flatMap((lane) => lane.gems.map((gem, i) => [gem, lane.tiles[i]]))],
    told: () => true,
    pose(u, theme) {
      items.forEach(({ gem, ring }, i) => {
        gem.scale.y = lerp(0.05, 0.16 + values[i] * 0.09, settle(cue(u, i, n, 0, 0.24)))
        if (!ring) return
        const t = settle(phase(u, 0.84, 1))
        ring.visible = u > 0.84
        ring.position.y = 0.02 + (1 - t) * 0.8
      })
      table.forEach((row, s) => row.forEach((value, i) => lanes[s].lift(i, value, i === 0 ? 1 : cue(u, i, n + 1, 0.16, 0.92), theme)))
      feeds.forEach(({ duct, i }) => duct.grow(easeInOut(cue(u, i - 1, n + 1, 0.2, 0.96))))
    },
  }
}

/* ---------- 四個數，相鄰的用鐵鏈扣在一起 ---------- */

function setup(p: HeroPalette): Hero {
  const { short } = DATA
  const states = route(short).slice(1)
  const group = new Group()
  const x = (i: number) => (i - 1.5) * 2.05 - 0.9
  const posts = short.map((value, i) => {
    const on = states[i] === 1
    const high = on ? 1.25 : 0.75
    const post = pedestal(p, on ? stained(p, 'chosen', 'stone', 0.32) : p.soft('stone'), high, 0.62, i + 3)
    post.position.set(x(i), -0.6, 0)
    const gem = p.carve(columnGeometry(0.42, i + 5), on ? p.crystal() : p.pale('crystal'))
    gem.position.set(x(i), high - 0.6, 0)
    gem.scale.y = 0.35 + value * 0.42
    group.add(post, gem)
    const ring = on ? hoop(p, 0.6, 0.075) : null
    if (ring) {
      ring.position.set(x(i), high - 0.38, 0)
      group.add(ring)
    }
    return { post, gem, ring, high }
  })
  const links = short.slice(1).map((_, i) => {
    const link = chain(p, v(x(i) + 0.42, posts[i].high - 0.85, 0.2), v(x(i + 1) - 0.42, posts[i + 1].high - 0.85, 0.2), 0.38)
    group.add(link.group)
    return link
  })
  const floor = bench(p, 9.4, 2, p.shade('stone'), 0)
  floor.position.set(-0.9, -0.62, 0)
  const at = v(5.1, 0, 0)
  const stand = pedestal(p, p.pale('stone'), 0.95, 0.6, 9)
  stand.position.copy(at).setY(-0.88)
  const total = seated(p, 0.5, p.crystal(), 8)
  total.group.position.copy(at).setY(0.07)
  group.add(floor, stand, total.group, rail(p, v(3.85, -0.74, 0), v(4.7, -0.74, 0), 0.05))
  return {
    group,
    seconds: 4,
    parts: [...posts.map(({ gem, post }) => [gem, post]), [total.group, stand]],
    anchors: { ...Object.fromEntries(posts.map(({ gem }, i) => [i, [gem]])), [short.length]: [total.group] },
    told: () => true,
    pose(u, theme) {
      posts.forEach(({ gem, ring, high }, i) => {
        gem.scale.y = lerp(0.05, 0.35 + short[i] * 0.42, settle(cue(u, i, short.length, 0, 0.36)))
        if (!ring) return
        const t = settle(phase(u, 0.6 + i * 0.05, 0.8 + i * 0.05))
        ring.visible = u > 0.6 + i * 0.05
        ring.position.y = high - 0.38 + (1 - t) * 1.6
      })
      links.forEach((link, i) => link.grow(phase(u, 0.28 + i * 0.1, 0.5 + i * 0.1)))
      const t = phase(u, 0.82, 1)
      total.gem.scale.setScalar(0.72 + 0.28 * settle(t))
      glow(total.gem, theme.accent, bump(t) * 0.8 + t * 0.12)
    },
  }
}

/* ---------- 兩欄兩態：三條通路，一座斷橋 ---------- */

function transition(p: HeroPalette): Hero {
  const group = new Group()
  const spot = (i: number, s: number) => v(i === 0 ? -2.9 : 2.9, s === 0 ? 0.95 : 0, s === 0 ? -1.35 : 1.35)
  const seats = [[0, 0], [0, 1], [1, 0], [1, 1]].map(([i, s], k) => {
    const at = spot(i, s)
    const seat = new Group()
    seat.position.copy(at)
    seat.add(bench(p, 2.0, 1.7, p.shade('stone'), s === 0 ? 0 : 0.42))
    const slab = block(p, 1.7, 0.24, 1.4, i === 1 ? p.pale('stone') : s === 0 ? stained(p, 'chosen', 'stone', 0.3) : stained(p, 'source', 'stone', 0.36), k + 2)
    slab.position.y = 0.06
    const gem = p.carve(columnGeometry(0.42, k + 4), i === 1 ? p.crystal() : p.pale('crystal'))
    gem.position.y = 0.18
    seat.add(slab, gem)
    if (s === 0) {
      const post = pedestal(p, p.soft('stone'), 1.12, 0.6, k + 6)
      post.position.y = -1.38
      seat.add(post)
    }
    group.add(seat)
    return { seat, gem, slab, high: [1.25, 1.0, 1.25, 1.5][k] }
  })
  const way = (i: number, s: number, side: number, z = 0) => spot(i, s).add(v(side, 0.24, z))
  const paths = [
    { a: way(0, 0, 0.95, -0.2), b: way(1, 0, -0.95, -0.2), to: 2, state: 'chosen' as const },
    { a: way(0, 1, 0.95, -0.35), b: way(1, 0, -0.95, 0.35), to: 2, state: 'source' as const },
    { a: way(0, 0, 0.95, 0.35), b: way(1, 1, -0.95, -0.35), to: 3, state: 'chosen' as const },
  ].map(({ a, b, state }, k) => {
    const duct = new Duct(p, [a, a.clone().add(v(1.2, 0.5 + k * 0.12, 0.1)), b.clone().add(v(-1.2, 0.5 + k * 0.12, 0.1)), b], stained(p, state), 0.09, k + 3)
    group.add(duct)
    return duct
  })
  // 斷橋：兩截石板往中間伸，中間一塊界石擋住。
  const bridge = new Group()
  for (const side of [-1, 1]) {
    const plank = block(p, 1.05, 0.18, 0.62, p.soft('stone'), side + 5)
    plank.position.set(side * 1.28, 0.06, 1.75)
    plank.rotation.z = side * 0.12
    bridge.add(plank)
  }
  const stone = block(p, 0.2, 0.95, 0.95, stained(p, 'invalid', 'stone', 0.14), 7)
  stone.position.set(0, 0.22, 1.75)
  bridge.add(stone)
  group.add(bridge)
  return {
    group,
    seconds: 4.4,
    parts: [...seats.map(({ seat }, k) => [seat, ...(k === 2 ? [paths[0], paths[1]] : k === 3 ? [paths[2]] : [])]), [bridge]],
    anchors: { ...Object.fromEntries(seats.map(({ gem, slab }, k) => [k, [k % 2 ? slab : gem]])), 4: [stone] },
    told: () => true,
    pose(u, theme) {
      seats.forEach(({ gem, high }, k) => {
        const t = k < 2 ? phase(u, k * 0.08, 0.24 + k * 0.08) : phase(u, 0.6 + (k - 2) * 0.12, 0.84 + (k - 2) * 0.12)
        gem.scale.y = lerp(0.05, high, settle(t))
        glow(gem, theme.accent, k < 2 ? 0 : bump(t) * 0.8 + t * 0.08)
      })
      paths.forEach((duct, k) => duct.grow(easeInOut(phase(u, 0.24 + k * 0.1, 0.56 + k * 0.1))))
      const t = settle(phase(u, 0.74, 0.94))
      stone.position.y = 0.22 + (1 - t) * 1.1
      stone.visible = u > 0.74
    },
  }
}

/* ---------- 空倉與持有兩座平臺，買賣是兩座橋，不動是各自的環 ---------- */

function stock(p: HeroPalette): Hero {
  const group = new Group()
  const spots = [v(-2.9, 0, 0), v(2.9, 0, 0)]
  const pads = spots.map((at, k) => {
    const pad = new Group()
    pad.position.copy(at)
    const drum = (r: number, y: number, high: number, tone: ReturnType<HeroPalette['pale']>, seed: number) => {
      const mesh = p.carve(facet(loft([[y, r, r], [y + high * 0.2, r + 0.05, r + 0.05], [y + high * 0.8, r + 0.05, r + 0.05], [y + high, r, r]], 20), seed, 0.008, 0.2), tone)
      pad.add(mesh)
    }
    drum(1.62, -0.5, 0.26, p.shade('stone'), k + 3)
    drum(1.66, -0.26, 0.06, p.brass(), 4)
    drum(1.48, -0.2, 0.22, k === 0 ? p.pale('stone') : p.deep('stone'), k + 5)
    drum(1.02, 0.02, 0.05, p.brass(), 6)
    drum(0.96, 0.02, 0.12, k === 0 ? p.soft('stone') : p.bold('stone'), k + 7)
    group.add(pad)
    return pad
  })
  // 空倉放一疊銅錢，持有放一顆晶體；都退到平臺後緣，字留在正面。
  const coins = new Group()
  for (let i = 0; i < 5; i++) {
    const coin = p.carve(facet(loft([[0, 0.34, 0.34], [0.03, 0.38, 0.38], [0.11, 0.38, 0.38], [0.14, 0.34, 0.34]], 14), i + 2, 0, 0.1), p.brass())
    coin.position.set(Math.sin(i * 2.1) * 0.05, 0.14 + i * 0.15, -0.35)
    coins.add(coin)
  }
  const share = seated(p, 0.5, p.crystal(), 5)
  share.group.position.set(0, 0.14, -0.35)
  pads[0].add(coins)
  pads[1].add(share.group)
  const bridge = (from: number, z: number, state: 'invalid' | 'chosen') => {
    const s = from === 0 ? 1 : -1
    const a = spots[from].clone().add(v(s * 1.25, 0.1, z))
    const b = spots[1 - from].clone().add(v(-s * 1.25, 0.1, z))
    const duct = new Duct(p, [a, v(a.x + s * 0.9, 1.25, z * 1.5), v(b.x - s * 0.9, 1.25, z * 1.5), b], stained(p, state), 0.12, z > 0 ? 3 : 5)
    group.add(duct)
    return duct
  }
  const buy = bridge(0, -0.75, 'invalid')
  const sell = bridge(1, 0.75, 'chosen')
  const loops = spots.map((at, k) => {
    const s = k === 0 ? -1 : 1
    const loop = new Group()
    const arc = p.carve(facet(new TorusGeometry(0.62, 0.1, 8, 30, Math.PI * 1.5), 3, 0, 0.12), p.soft())
    arc.rotation.z = Math.PI * 0.25 + (k === 0 ? 0 : Math.PI)
    arc.rotation.z = k === 0 ? Math.PI * 0.25 : -Math.PI * 0.75
    const tail = v(Math.cos(Math.PI * 0.25) * 0.62, 0.62 * Math.sin(Math.PI * 0.25))
    const tip = p.carve(facet(loft([[0, 0.24, 0.24], [0.44, 0.01, 0.01]], 8), 5, 0, 0.18), p.soft())
    tip.position.set(-s * tail.x, -tail.y, 0)
    tip.rotation.z = -s * Math.PI * 0.75 + (k === 0 ? Math.PI : Math.PI)
    loop.add(arc, tip)
    loop.position.copy(at).add(v(s * 1.72, 0.52, 0.1))
    group.add(loop)
    return loop
  })
  return {
    group,
    seconds: 5,
    parts: [[pads[0]], [pads[1]], [buy], [sell], [loops[0]], [loops[1]]],
    told: () => true,
    pose(u, theme) {
      pads.forEach((pad, k) => { pad.position.y = (1 - settle(phase(u, k * 0.08, 0.24 + k * 0.08))) * 0.7 })
      coins.children.forEach((coin, i) => {
        // 買入時付出三枚，賣出後加倍收回。
        const paid = easeInOut(phase(u, 0.3 + i * 0.02, 0.5 + i * 0.02)) * (i > 1 ? 1 : 0)
        const back = easeInOut(phase(u, 0.7 + i * 0.03, 0.92 + i * 0.03))
        coin.scale.setScalar(Math.max(0.02, 1 - paid + back * (i > 1 ? 1 : 0)))
      })
      buy.grow(easeInOut(phase(u, 0.24, 0.52)))
      sell.grow(easeInOut(phase(u, 0.56, 0.84)))
      const held = settle(phase(u, 0.42, 0.62))
      share.group.position.y = 0.14 + (1 - held) * 0.9
      share.group.visible = u > 0.42
      loops.forEach((loop, k) => {
        const s = k === 0 ? -1 : 1
        loop.rotation.y = (1 - settle(phase(u, 0.1 + k * 0.3, 0.4 + k * 0.3))) * s * 1.4
      })
      shine([share.group], theme.accent, bump(phase(u, 0.5, 0.7)) * 0.4)
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.38, yaw: 0.22 }],
  setup: [setup, { pitch: 0.2, yaw: 0 }],
  transition: [transition, { pitch: 0.44, yaw: 0, room: [30, 14, 34, 14] }],
  stock: [stock, { pitch: 0.42, yaw: 0, room: [30, 14, 26, 14] }],
})
