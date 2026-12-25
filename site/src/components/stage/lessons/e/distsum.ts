import { Group } from 'three'
import type { Vector3 } from 'three'
import { block, bump, cue, Duct, over, seated, settle, shine, stained, strip, v } from '../../diagrams/parts.ts'
import { easeInOut, phase } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { chessman, pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { columnGeometry, hoop, itemTone, rostrum } from '../props.ts'
import { DATA, line, NODES, villages } from './distsum.nodes.ts'

/** 六個村在地圖上的位置。 */
const MAP = [v(0, 0, -0.9), v(-2.7, 0, 0.5), v(2.4, 0, 0.2), v(-5.1, 0, -0.7), v(-3.5, 0, 3), v(4.6, 0, 1.6)]

/** 一群人：每枚棋子是一個人，圍著村中央站。 */
function crowd(p: HeroPalette, count: number, seed: number, tone = p.pale('stone'), high = 0.95, spread = 0.42) {
  const group = new Group()
  const people = Array.from({ length: count }, (_, i) => {
    const man = chessman(p, tone, seed + i, high)
    const turn = (i / count) * Math.PI * 2 + 0.7
    man.position.set(count === 1 ? 0 : Math.sin(turn) * spread, 0, count === 1 ? 0 : Math.cos(turn) * spread)
    group.add(man)
    return man
  })
  return {
    group, people,
    arrive(t: number) {
      people.forEach((man, i) => {
        const on = settle(cue(t, i, count))
        man.scale.setScalar(0.7 + 0.3 * on)
        man.position.y = (1 - on) * 0.4
      })
    },
  }
}

/** 路是一塊塊石板，有幾塊就有多長。 */
function road(p: HeroPalette, a: Vector3, b: Vector3, length: number, seed: number) {
  const group = new Group()
  const way = b.clone().sub(a)
  const turn = -Math.atan2(way.z, way.x)
  const inner = 0.98
  const clear = way.length() - inner * 2
  const step = clear / length
  const slabs = Array.from({ length }, (_, k) => {
    const slab = block(p, step - 0.1, 0.16, 0.66, k % 2 ? p.soft('stone') : p.pale('stone'), seed + k)
    slab.position.copy(a).addScaledVector(way.clone().normalize(), inner + (k + 0.5) * step).add(v(0, -0.16))
    slab.rotation.y = turn
    group.add(slab)
    return slab
  })
  const side = way.clone().normalize().cross(v(0, 1, 0)).multiplyScalar(0.4)
  for (const k of [-1, 1]) {
    const from = a.clone().addScaledVector(way.clone().normalize(), inner).addScaledVector(side, k).add(v(0, -0.02))
    const to = b.clone().addScaledVector(way.clone().normalize(), -inner).addScaledVector(side, k).add(v(0, -0.02))
    group.add(rail(p, from, to, 0.04))
  }
  return { group, slabs }
}

function land(p: HeroPalette, best: number) {
  const group = new Group()
  const homes = MAP.map((spot, id) => {
    const home = new Group()
    home.position.copy(spot)
    home.add(rostrum(p, 0.98, 0.4, id + 2))
    const people = crowd(p, DATA.people[id], id * 5 + 1, id === best ? stained(p, 'chosen', 'stone') : itemTone(p, id)('stone'))
    people.group.position.z = 0.12
    home.add(people.group)
    group.add(home)
    return { home, people }
  })
  const roads = DATA.parent.flatMap((up, id) => {
    if (up < 0) return []
    const way = road(p, MAP[up], MAP[id], DATA.length[id], id * 3 + 1)
    group.add(way.group)
    return [way]
  })
  return { group, homes, roads }
}

/* ---------- 頁首：每個村後面立一根柱，在哪裡集合總路程最短，那根就最矮 ---------- */

function top(p: HeroPalette): Hero {
  const { dist, bestNode, best } = villages()
  const { group, homes } = land(p, bestNode)
  const most = Math.max(...dist)
  const high = (value: number) => 0.45 + ((value - best) / (most - best)) * 2.3
  const towers = dist.map((_, id) => {
    const tower = p.carve(columnGeometry(0.3, id + 3), id === bestNode ? stained(p, 'chosen', 'crystal') : p.crystal())
    tower.position.copy(MAP[id]).add(v(0, 0.02, -0.68))
    group.add(tower)
    return tower
  })
  const ring = hoop(p, 0.86, 0.06)
  group.add(ring)
  // 集合點從 1 村出發，沿著路一村一村挪向總路程最短的地方。
  const path = [0]
  while (path.at(-1) !== bestNode) {
    const here = path.at(-1)!
    path.push(DATA.parent.flatMap((up, id) => (up === here ? [id] : id === here && up >= 0 ? [up] : [])).reduce((a, b) => (dist[b] < dist[a] ? b : a)))
  }
  return {
    group,
    seconds: 6,
    parts: homes.map(({ home }, id) => [home, towers[id]]),
    told: () => true,
    pose(u, theme) {
      homes.forEach(({ people }, id) => people.arrive(phase(u, id * 0.04, 0.24 + id * 0.04)))
      towers.forEach((tower, id) => {
        const t = phase(u, 0.24 + id * 0.05, 0.46 + id * 0.05)
        tower.scale.y = 0.06 + high(dist[id]) * settle(t)
      })
      const walk = phase(u, 0.62, 0.94) * (path.length - 1)
      const leg = Math.min(path.length - 2, Math.floor(walk))
      ring.position.copy(MAP[path[leg]]).lerp(MAP[path[leg + 1]], easeInOut(walk - leg)).add(v(0, 0.14 + Math.sin(Math.PI * (walk - leg)) * 0.7))
      shine([towers[bestNode]], theme.accent, bump(phase(u, 0.9, 1)) * 0.6)
    },
  }
}

/* ---------- 人數與路長 ---------- */

function setup(p: HeroPalette): Hero {
  const { bestNode } = villages()
  const { group, homes, roads } = land(p, bestNode)
  const ring = hoop(p, 0.86, 0.06)
  ring.position.copy(MAP[bestNode]).add(v(0, 0.06))
  group.add(ring)
  return {
    group,
    seconds: 3.4,
    parts: homes.map(({ home }) => [home]),
    told: () => true,
    pose(u) {
      roads.forEach(({ slabs }, i) => slabs.forEach((slab, k) => { slab.position.y = -0.16 - (1 - settle(phase(u, i * 0.08 + k * 0.05, 0.24 + i * 0.08 + k * 0.05))) * 0.3 }))
      homes.forEach(({ people }, id) => people.arrive(phase(u, 0.3 + id * 0.06, 0.62 + id * 0.06)))
      ring.scale.setScalar(0.7 + 0.3 * settle(phase(u, 0.84, 1)))
    },
  }
}

/* ---------- 每個集合點各走一遍 ---------- */

function brute(p: HeroPalette): Hero {
  const { dist, bestNode } = line()
  const n = DATA.chain.length
  const group = new Group()
  const unit = 1.7
  const most = Math.max(...dist)
  const rows = Array.from({ length: n }, (_, root) => {
    const z = (root - 1) * 2.1
    const row = strip(p, n, unit, (i) => (i === root ? stained(p, 'current', 'stone') : p.pale('stone')), { deep: 1.35, seed: root * 4 + 2 })
    row.group.position.set(-1.1, 0, z)
    group.add(row.group)
    const people = DATA.chain.map((count, id) => {
      const men = crowd(p, count, root * 9 + id * 3, itemTone(p, id)('stone'), 0.78, 0.36)
      men.group.position.set(-1.1 + row.x(id), 0.12, z)
      group.add(men.group)
      return men
    })
    const walks = DATA.chain.flatMap((_, id) => {
      if (id === root) return []
      const walk = new Duct(p, over(v(-1.1 + row.x(id), 1.1, z), v(-1.1 + row.x(root), 1.1, z), 0.34), p.soft(), 0.05, root * 3 + id)
      group.add(walk)
      return [walk]
    })
    const total = p.carve(columnGeometry(0.34, root + 5), root === bestNode ? stained(p, 'chosen', 'crystal') : p.crystal())
    total.position.set(2.7, 0.1, z)
    const seat = rostrum(p, 0.62, 0.5, root + 3)
    seat.position.set(2.7, 0.1, z)
    group.add(seat, total)
    return { people, walks, total, high: 0.25 + (dist[root] / most) * 1.3 }
  })
  return {
    group,
    seconds: 5,
    parts: rows.flatMap(({ people, total }) => [...people.map((men) => [men.group]), [total]]),
    told: () => true,
    pose(u, theme) {
      rows.forEach(({ people, walks, total, high }, root) => {
        const t = phase(u, root * 0.28, 0.4 + root * 0.28)
        people.forEach((men) => men.arrive(phase(t, 0, 0.4)))
        walks.forEach((walk, k) => walk.grow(easeInOut(phase(t, 0.3 + k * 0.12, 0.66 + k * 0.12))))
        total.scale.y = 0.06 + high * settle(phase(t, 0.7, 1))
        shine([total], theme.accent, bump(phase(t, 0.7, 1)) * 0.5)
      })
    },
  }
}

/* ---------- 秤：哪一邊人多，集合點就往哪邊挪 ---------- */

function coef(p: HeroPalette): Hero {
  const { sz, totalW } = villages()
  const { v: next } = DATA.move
  const loads = [sz[next], totalW - sz[next]]
  const group = new Group()
  const post = pedestal(p, p.soft('stone'), 3, 0.75, 4)
  post.position.y = -0.42
  group.add(post)
  const beam = new Group()
  beam.position.y = 2.75
  beam.add(rail(p, v(-3.1, 0), v(3.1, 0), 0.11))
  const hub = seated(p, 0.34, p.crystal(), 3)
  hub.group.position.y = 0.02
  beam.add(hub.group)
  group.add(beam)
  const pans = loads.map((count, i) => {
    const side = i === 0 ? -1 : 1
    const pan = new Group()
    const plate = rostrum(p, 1.3, 0.24, i + 6)
    plate.position.y = -1.8
    pan.add(plate)
    for (let k = 0; k < 3; k++) {
      const turn = (k / 3) * Math.PI * 2 + 0.5
      pan.add(rail(p, v(0, 0), v(Math.sin(turn) * 1.14, -1.78, Math.cos(turn) * 1.14), 0.026))
    }
    const men = crowd(p, count, i * 8 + 2, stained(p, i === 0 ? 'chosen' : 'invalid', 'stone', 0.2), 0.86, 0.78)
    men.group.position.y = -1.78
    pan.add(men.group)
    group.add(pan)
    return { pan, men, side }
  })
  const lean = 0.2
  return {
    group,
    seconds: 4,
    parts: [...pans.map(({ pan }) => [pan]), [hub.group]],
    told: () => true,
    pose(u, theme) {
      pans.forEach(({ men }, i) => men.arrive(phase(u, i * 0.12, 0.42 + i * 0.12)))
      const t = phase(u, 0.5, 1)
      // 先過頭一點，再晃回來停住。
      const tilt = lean * (easeInOut(phase(t, 0, 0.55)) + Math.sin(t * Math.PI * 3) * 0.16 * (1 - t))
      beam.rotation.z = tilt
      pans.forEach(({ pan, side }) => pan.position.set(side * 3.1 * Math.cos(tilt), 2.75 + side * 3.1 * Math.sin(tilt), 0))
      shine([hub.gem], theme.accent, bump(phase(u, 0.8, 1)) * 0.6)
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.46, yaw: -0.16 }],
  setup: [setup, { pitch: 0.62, yaw: -0.08, room: [30, 14, 34, 14] }],
  brute: [brute, { pitch: 0.5, yaw: -0.16, room: [20, 34, 14, 14] }],
  coef: [coef, { pitch: 0.2, yaw: -0.12, room: [34, 14, 34, 14] }],
})
