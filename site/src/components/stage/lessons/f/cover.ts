import { Group } from 'three'
import type { Craft } from '../../craft.ts'
import { block, bump, cue, Duct, medal, settle, shine, stack, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, phase } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { chessman, pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { beacon, chain, columns, hoop, rostrum, wreath } from '../props.ts'
import { DATA, greens, NODES, solve } from './cover.nodes.ts'

/* ---------- 頁首：兩座哨塔，看住五個路口 ---------- */

function top(p: HeroPalette): Hero {
  const { parent, cost } = DATA
  const { guards } = solve()
  const group = new Group()
  const spots = [v(-0.4, 0, 0), v(2, 0, 0.7), v(-2.3, 0, 1.4), v(-2, 0, -1.6), v(4.3, 0, -0.5)]
  const ground = rostrum(p, 4.1, 0.4, 3)
  ground.scale.z = 0.66
  ground.position.set(0.95, -0.04, 0)
  group.add(ground)
  parent.forEach((up, id) => {
    if (up < 0) return
    for (const side of [-0.13, 0.13]) {
      const across = spots[id].clone().sub(spots[up]).cross(v(0, 1)).normalize().multiplyScalar(side)
      group.add(rail(p, spots[up].clone().add(across).add(v(0, 0.06)), spots[id].clone().add(across).add(v(0, 0.06)), 0.045))
    }
  })
  const towers = spots.map((spot, id) => {
    const guard = guards.has(id)
    const high = guard ? 1.9 : 0.62
    const tower = beacon(p, guard ? 0.44 : 0.26, guard ? stained(p, 'chosen', 'crystal') : stained(p, 'source', 'crystal'), high, id + 3)
    tower.group.position.copy(spot)
    // 腳邊的石片有幾層，造價就是多少。
    const price = stack(p, cost[id], 0.27, p.pale('stone'), id + 2, 0.12)
    price.group.position.copy(spot).add(v(0.62, 0, 0.5))
    group.add(tower.group, price.group)
    const range = guard ? hoop(p, 1, 0.045) : null
    if (range) {
      range.position.copy(spot).add(v(0, 0.05))
      group.add(range)
    }
    return { tower, price, range, guard, high }
  })
  const beams = parent.flatMap((up, id) => {
    if (up < 0 || guards.has(up) === guards.has(id)) return []
    const [a, b] = guards.has(up) ? [up, id] : [id, up]
    const start = spots[a].clone().add(v(0, 2.5))
    const end = spots[b].clone().add(v(0, 1.36))
    const reach = end.clone().sub(start)
    start.addScaledVector(v(reach.x, 0, reach.z).normalize(), 0.42)
    const beam = new Duct(p, [start, start.clone().add(v(reach.x * 0.3, 0.5, reach.z * 0.3)), end.clone().add(v(-reach.x * 0.1, 0.9, -reach.z * 0.1)), end], stained(p, 'chosen'), 0.06, id + 3)
    group.add(beam)
    return [beam]
  })
  return {
    group,
    seconds: 5,
    parts: [...towers.map(({ tower }) => [tower.group]), towers.flatMap(({ price }) => [price.group])],
    told: () => true,
    pose(u, theme, drift) {
      towers.forEach(({ tower, price, range, guard }, id) => {
        const on = settle(cue(u, id, towers.length, 0, 0.42))
        tower.group.scale.set(1, 0.3 + 0.7 * on, 1)
        price.rise(cue(u, id, towers.length, 0.1, 0.5))
        const lit = guard ? phase(u, 0.4 + id * 0.05, 0.62 + id * 0.05) : phase(u, 0.72, 0.96)
        shine([tower.gem], guard ? theme.chosen : theme.source, bump(lit) * 0.6 + lit * 0.14)
        tower.gem.rotation.y = drift * (guard ? 0.3 : 0.1)
        if (range) range.scale.setScalar(0.3 + 0.7 * easeInOut(lit))
      })
      beams.forEach((beam, i) => beam.grow(easeInOut(phase(u, 0.52 + i * 0.07, 0.74 + i * 0.07))))
    },
  }
}

/* ---------- u 的三種處境：每一格階梯是父親、自己、孩子 ---------- */

function states(p: HeroPalette): Hero {
  const group = new Group()
  const levels = [{ z: 1.35, high: 0.5 }, { z: 0, high: 1.1 }, { z: -1.35, high: 1.7 }]
  const tones: Craft[] = [stained(p, 'chosen', 'stone', 0.2), stained(p, 'source', 'stone', 0.2), stained(p, 'invalid', 'stone', 0.3)]
  const cases = [-3.3, 0, 3.3].map((x, i) => {
    const holder = new Group()
    holder.position.x = x
    levels.forEach(({ z, high }, k) => {
      const step = block(p, 1.9, high, 1.3, k === 1 ? tones[i] : p.pale('stone'), i * 5 + k)
      step.position.set(0, high / 2 - 0.68, z)
      holder.add(step)
    })
    const up = (k: number) => levels[k].high - 0.68 + 0.02
    // 沒有警衛的位置放一塊矮石座。
    const stand = (k: number) => {
      const plate = rostrum(p, 0.42, 0.14, k + 3)
      plate.position.set(0, up(k), levels[k].z)
      plate.userData.rise = 0.14
      return plate
    }
    const pieces = levels.map((_, k) => {
      if ((i === 0 && k === 1) || (i === 1 && k === 0)) {
        const man = chessman(p, stained(p, 'chosen', 'stone', 0.05), i + 4, 1.3)
        man.position.set(0, up(k), levels[k].z)
        man.userData.rise = 0
        return man
      }
      return stand(k)
    })
    holder.add(...pieces)
    group.add(holder)
    return { holder, pieces, up }
  })
  const { up } = cases[1]
  const save = new Duct(p, [v(0.4, up(0) + 0.62, 1.35), v(1.35, up(0) + 1, 1.35), v(1.35, up(1) + 0.9, 0), v(0.56, up(1) + 0.24, 0)], stained(p, 'source'), 0.08, 4)
  group.add(save)
  // 第三種：從 u 拉一條鏈子上去，等父親來接。
  const wait = chain(p, v(3.3, up(1) + 0.35, 0), v(3.3, up(2) + 0.6, -1.3), 0.1)
  const ring = hoop(p, 0.42, 0.05)
  ring.position.set(3.3, up(2) + 0.62, -1.35)
  group.add(wait.group, ring)
  return {
    group,
    seconds: 4,
    parts: cases.map(({ holder }) => [holder]),
    told: () => true,
    pose(u, theme) {
      cases.forEach(({ pieces }, i) => pieces.forEach((piece, k) => {
        const on = settle(phase(u, i * 0.2 + k * 0.05, i * 0.2 + 0.3 + k * 0.05))
        piece.position.y = up(k) + (piece.userData.rise as number) + (1 - on) * 0.9
      }))
      save.grow(easeInOut(phase(u, 0.46, 0.68)))
      wait.grow(phase(u, 0.66, 0.9))
      ring.rotation.z = Math.sin(u * Math.PI * 4) * 0.12 * (1 - u)
      shine([cases[0].pieces[1]], theme.chosen, bump(phase(u, 0.24, 0.46)) * 0.5)
    },
  }
}

/* ---------- 兩格夠用，還是得多記一格 ---------- */

function ledger(p: HeroPalette): Hero {
  const group = new Group()
  const unit = 1.35
  const rack = (count: number, x: number, tone: (i: number) => Craft, gem: (i: number) => Craft) => {
    const row = columns(p, Array.from({ length: count }, () => 1), unit, { most: 1, high: 0.62, deep: 1.05, tone, gem, seed: count + 3 })
    row.group.position.x = x
    group.add(row.group)
    return row
  }
  const two = rack(2, -2.9, () => p.soft('stone'), () => p.crystal())
  const three = rack(3, 1.7, (i) => (i === 2 ? stained(p, 'invalid', 'stone', 0.35) : p.soft('stone')), (i) => (i === 2 ? stained(p, 'invalid', 'crystal') : p.crystal()))
  const father = new Group()
  const post = pedestal(p, p.pale('stone'), 2.4, 0.56, 6)
  const face = medal(p, 0.56, stained(p, 'chosen', 'paper', 0.1))
  face.position.y = 2.94
  face.add(wreath(p, 0.7))
  father.add(post, face)
  father.position.set(4.9, -0.68, -1.4)
  group.add(father)
  const third = v(1.7 + unit, 1.05)
  const owed = new Duct(p, [v(4.4, 2.05, -1.2), v(3.8, 2.3, -0.9), v(third.x + 0.3, 2.1, -0.2), third.clone().add(v(0.06, 0.12))], stained(p, 'chosen'), 0.085, 5)
  group.add(owed)
  return {
    group,
    seconds: 3.8,
    parts: [...two.tiles.map((tile, i) => [tile, two.gems[i]]), ...three.tiles.map((tile, i) => [tile, three.gems[i]]), [father], [two.group], [three.group]],
    told: () => true,
    pose(u, theme) {
      two.tiles.forEach((_, i) => two.lift(i, 1, cue(u, i, 2, 0, 0.34), theme))
      three.tiles.forEach((_, i) => three.lift(i, 1, cue(u, i, 3, 0.2, 0.66), theme))
      owed.grow(easeInOut(phase(u, 0.64, 0.9)))
      shine([face], theme.accent, bump(phase(u, 0.6, 0.84)) * 0.5)
    },
  }
}

/* ---------- 孩子各備三種顏色，父親挑不衝突的一對 ---------- */

function colour(p: HeroPalette): Hero {
  const { pick } = DATA
  const { rows, pairs } = greens()
  const chosen = pairs[pick]
  const group = new Group()
  const states = ['invalid', 'chosen', 'source'] as const
  const most = Math.max(...rows.flat())
  const rack = (values: readonly number[], x: number, y: number, z: number, legs: number, seed: number) => {
    const row = columns(p, values, 1.3, { most, high: 1.15, legs, seed, tone: (i) => stained(p, states[i], 'stone', 0.3), gem: (i) => stained(p, states[i], 'crystal') })
    row.group.position.set(x, y, z)
    group.add(row.group)
    return row
  }
  const kids = [rack(rows[0], -2.35, 0, 1.5, 0.42, 3), rack(rows[1], 2.35, 0, 1.5, 0.42, 6)]
  const above = rack(rows[2], 0, 1.3, -1.5, 1.72, 9)
  const frames = [...chosen.map((c, side) => ({ x: kids[side].group.position.x + kids[side].x(c), y: 0.12, z: 1.5 })), { x: above.x(pick), y: 1.42, z: -1.5 }].map(({ x, y, z }) => {
    const ring = hoop(p, 0.54, 0.055)
    ring.position.set(x, y + 0.08, z)
    group.add(ring)
    return ring
  })
  const ducts = chosen.map((c, side) => {
    const start = v(kids[side].group.position.x + kids[side].x(c), 0.4, 0.95)
    const end = v(above.x(pick) + (side === 0 ? -0.16 : 0.2), 1.02, -0.82)
    const duct = new Duct(p, [start, start.clone().add(v(0, 0.8, -0.5)), end.clone().add(v(side === 0 ? -0.2 : 0.4, 0, 1.2)), end], stained(p, 'current'), 0.075, side + 3)
    group.add(duct)
    return duct
  })
  return {
    group,
    seconds: 4.4,
    parts: [...kids.flatMap((row) => row.tiles.map((tile, i) => [tile, row.gems[i]])), ...above.tiles.map((tile, i) => [tile, above.gems[i]])],
    told: () => true,
    pose(u, theme) {
      kids.forEach((row, side) => rows[side].forEach((value, i) => row.lift(i, value, phase(u, side * 0.08 + i * 0.05, 0.26 + side * 0.08 + i * 0.05), theme)))
      frames.forEach((ring, i) => {
        const on = settle(phase(u, i < 2 ? 0.4 + i * 0.05 : 0.8, i < 2 ? 0.56 + i * 0.05 : 0.96))
        ring.visible = on > 0.02
        ring.scale.setScalar(1.5 - 0.5 * on)
      })
      ducts.forEach((duct, i) => duct.grow(easeInOut(phase(u, 0.52 + i * 0.05, 0.76 + i * 0.05))))
      rows[2].forEach((value, i) => above.lift(i, value, phase(u, i === pick ? 0.72 : 0.56, i === pick ? 0.94 : 0.8), theme))
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.4, yaw: -0.18 }],
  states: [states, { pitch: 0.4, yaw: -0.26, room: [16, 14, 36, 14] }],
  ledger: [ledger, { pitch: 0.32, yaw: 0.08, room: [36, 14, 34, 14] }],
  colour: [colour, { pitch: 0.42, yaw: -0.08, room: [36, 14, 32, 14] }],
})
