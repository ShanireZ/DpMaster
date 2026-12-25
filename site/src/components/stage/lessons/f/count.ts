import { CubicBezierCurve3, Group } from 'three'
import type { Vector3 } from 'three'
import { buildRootedTree, layoutRootedTree } from '../../../../algorithms/tree-dp/index.ts'
import { block, bump, cue, Duct, grove, settle, shine, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, phase } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { Stem, treeSpots } from '../../scenes/hero.ts'
import { pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { bow, columnGeometry, hoop, rostrum, sign, wreath } from '../props.ts'
import { brackets, DATA, hubs, NODES, pairsOf, solve } from './count.nodes.ts'

/** 石柱上立一根晶柱，柱高就是權。 */
function stake(p: HeroPalette, value: number, most: number, state: 'current' | 'source' | null, seed: number) {
  const group = new Group()
  const drum = pedestal(p, state === 'current' ? stained(p, 'current', 'stone', 0.25) : p.pale('stone'), 0.6, state === 'current' ? 0.62 : 0.48, seed)
  const gem = p.carve(columnGeometry(0.26, seed), state ? stained(p, state, 'crystal') : p.crystal())
  gem.position.y = 0.6
  group.add(drum, gem)
  const tall = 0.3 + (value / most) * 1.1
  return { group, gem, tall, tip: 0.6 + tall, lift: (t: number) => { gem.scale.y = 0.05 + tall * settle(t) } }
}

/* ---------- 頁首：每個中間點上方，鄰居兩兩搭起拱 ---------- */

function top(p: HeroPalette): Hero {
  const { parent, weight } = DATA
  const { neighbors } = solve()
  const list = hubs()
  const most = Math.max(...weight)
  const group = new Group()
  const spots = [v(-1.5, 0, 0), v(1.7, 0, 0.1), v(-3.1, 0, 1.5), v(-3, 0, -1.5), v(3.6, 0, 1.5), v(3.5, 0, -1.4)]
  const ground = rostrum(p, 4.5, 0.4, 4)
  ground.scale.z = 0.6
  ground.position.set(0.2, 0, 0)
  group.add(ground)
  parent.forEach((up, id) => { if (up >= 0) group.add(rail(p, spots[up].clone().add(v(0, 0.12)), spots[id].clone().add(v(0, 0.12)), 0.07)) })
  const stakes = weight.map((value, id) => {
    const post = stake(p, value, most, list.includes(id) ? 'current' : 'source', id + 3)
    post.group.position.copy(spots[id])
    if (list.includes(id)) {
      const ring = hoop(p, 0.74, 0.05)
      ring.position.y = 0.06
      post.group.add(ring)
    }
    group.add(post.group)
    return post
  })
  const arches = list.map((middle, k) => {
    const holder = new Group()
    const bows = pairsOf(neighbors[middle]).map(([a, b], i) => {
      const tip = (id: number) => spots[id].clone().add(v(0, stakes[id].tip + 0.08))
      const arch = bow(p, tip(a), tip(b), 0.75 + i * 0.3, stained(p, k === 0 ? 'chosen' : 'source'), 0.06, i + k * 5 + 2)
      holder.add(arch.group)
      return arch
    })
    group.add(holder)
    return { holder, bows }
  })
  return {
    group,
    seconds: 5.5,
    parts: [...stakes.map(({ group: post }) => [post]), ...arches.map(({ holder }) => [holder])],
    told: () => true,
    pose(u, theme) {
      stakes.forEach((post, id) => post.lift(cue(u, id, stakes.length, 0, 0.38)))
      arches.forEach(({ bows }, k) => {
        const start = 0.36 + k * 0.32
        bows.forEach((arch, i) => {
          const t = phase(u, start + i * 0.07, start + 0.18 + i * 0.07)
          arch.group.visible = t > 0
          arch.grow(easeInOut(t))
        })
        shine([stakes[list[k]].gem], theme.accent, bump(phase(u, start - 0.04, start + 0.3)) * 0.7)
      })
    },
  }
}

/* ---------- 一個中間點，鄰居兩兩配對 ---------- */

function pairs(p: HeroPalette): Hero {
  const { weight, hub } = DATA
  const near = solve().neighbors[hub]
  const most = Math.max(...near.map((id) => weight[id]))
  const group = new Group()
  const spots = [v(-2.9, 0, 0.5), v(0.1, 0, -1.9), v(2.9, 0, 0.5)]
  const ground = rostrum(p, 3.9, 0.38, 5)
  ground.scale.z = 0.72
  ground.position.z = -0.3
  group.add(ground)
  const heart = v(0, 0, 0.6)
  const middle = sign(p, 0.5, stained(p, 'current', 'paper', 0.1), 0.34, 4)
  middle.group.position.copy(heart)
  middle.face.add(wreath(p, 0.62))
  group.add(middle.group)
  const stakes = near.map((id, i) => {
    group.add(rail(p, heart.clone().add(v(0, 0.12)), spots[i].clone().add(v(0, 0.12)), 0.08))
    const post = stake(p, weight[id], most, 'source', i + 5)
    post.group.position.copy(spots[i])
    group.add(post.group)
    return post
  })
  const arches = pairsOf([0, 1, 2]).map(([a, b], i) => {
    const tip = (k: number) => spots[k].clone().add(v(0, stakes[k].tip + 0.08))
    const arch = bow(p, tip(a), tip(b), b - a === 2 ? 1.9 : 0.8, stained(p, 'chosen'), 0.075, i + 4)
    group.add(arch.group)
    return arch
  })
  return {
    group,
    seconds: 4,
    parts: [[middle.group], ...stakes.map(({ group: post }) => [post]), ...arches.map((arch) => [arch.group])],
    told: () => true,
    pose(u, theme) {
      stakes.forEach((post, i) => post.lift(cue(u, i, stakes.length, 0.04, 0.44)))
      arches.forEach((arch, i) => {
        const t = phase(u, 0.44 + i * 0.14, 0.68 + i * 0.14)
        arch.group.visible = t > 0
        arch.grow(easeInOut(t))
      })
      shine([middle.face], theme.accent, bump(phase(u, 0.4, 0.9)) * 0.4)
    },
  }
}

/* ---------- 樹上的鄰居：父親一個，孩子若干 ---------- */

function around(p: HeroPalette): Hero {
  const { parent, inner } = DATA
  const { neighbors } = solve()
  const near = neighbors[inner]
  const group = new Group()
  const spots = treeSpots(layoutRootedTree(buildRootedTree(parent, parent.map(() => 1))), 5.6, 1.8).map((spot) => spot.clone().add(v(0, 0.5)))
  const plant = grove(p, parent, { at: spots, radius: 0.54, thick: 0.14, tone: (id) => (id === inner ? stained(p, 'current', 'paper', 0.1) : id === parent[inner] ? stained(p, 'chosen', 'paper', 0.2) : near.includes(id) ? stained(p, 'source', 'paper', 0.2) : p.shade()) })
  group.add(plant.group)
  plant.medals[inner].add(wreath(p, 0.68))
  const base = rostrum(p, 3.4, 0.36, 4)
  base.scale.z = 0.4
  base.position.y = -0.36
  group.add(base)
  const flows = near.map((id, i) => {
    const down = id === parent[inner]
    const lean = Math.sign(spots[id].x - spots[inner].x) || 1
    const start = spots[id].clone().add(down ? v(-0.6, 0.1, 0.4) : v(lean * 0.36, 0.5, 0.36))
    const end = spots[inner].clone().add(down ? v(0.1, 0.68, 0.36) : v(lean * 0.62, -0.1, 0.36))
    const path: [Vector3, Vector3, Vector3, Vector3] = [start, start.clone().add(down ? v(-0.8, 0.05) : v(lean * 0.1, 0.5)), end.clone().add(down ? v(0, 0.6) : v(lean * 0.5, 0)), end]
    const flow = new Duct(p, path, stained(p, down ? 'chosen' : 'source'), 0.08, i + 4)
    group.add(flow)
    return flow
  })
  const total = sign(p, 0.6, stained(p, 'current', 'paper', 0.3), 1.5, 7)
  total.group.position.set(spots[inner].x - 2.3, -0.36, 0)
  group.add(total.group)
  const out = new Duct(p, [spots[inner].clone().add(v(-0.68, 0, 0.1)), spots[inner].clone().add(v(-1, 0, 0.1)), v(total.group.position.x + 0.9, 2, 0.1), v(total.group.position.x + 0.62, 1.78, 0.1)], stained(p, 'current'), 0.08, 9)
  group.add(out)
  return {
    group,
    seconds: 4,
    parts: [...plant.medals.map((face) => [face]), [total.face]],
    told: () => true,
    pose(u, theme) {
      plant.grow(phase(u, 0, 0.36))
      flows.forEach((flow, i) => flow.grow(easeInOut(phase(u, 0.32 + i * 0.1, 0.54 + i * 0.1))))
      shine([plant.medals[inner]], theme.accent, bump(phase(u, 0.6, 0.84)) * 0.5)
      out.grow(easeInOut(phase(u, 0.7, 0.88)))
      const on = settle(phase(u, 0.8, 1))
      total.face.scale.setScalar(0.72 + 0.28 * on)
    },
  }
}

/* ---------- 沿著根鏈往下，右括號扣回左括號 ---------- */

function bracket(p: HeroPalette): Hero {
  const { chain } = DATA
  const { f, match } = brackets()
  const group = new Group()
  const unit = 1.75
  const at = (i: number) => v((i - (chain.length - 1) / 2) * unit, (chain.length - 1 - i) * 0.34, 0)
  const steps = Array.from(chain).map((letter, i) => {
    const step = new Group()
    const high = at(i).y + 0.7
    const base = block(p, unit - 0.12, high, 1.5, f[i] > 0 ? stained(p, 'chosen', 'stone', 0.3) : p.pale('stone'), i + 3)
    base.position.y = high / 2 - 0.68
    // 括號本身：一道彎弓，左括號往左鼓，右括號往右鼓。
    const side = letter === '(' ? -1 : 1
    const sign_ = new Stem(new CubicBezierCurve3(v(-side * 0.2, 0.14), v(side * 0.36, 0.5), v(side * 0.36, 1.02), v(-side * 0.2, 1.38)), 0.13, letter === '(' ? stained(p, 'source') : stained(p, 'chosen'), 18, 9, i + 2)
    sign_.position.y = high - 0.68
    step.add(base, sign_)
    step.position.x = at(i).x
    group.add(step)
    return { step, sign: sign_, top: high - 0.68 + 1.38 }
  })
  const links = match.flatMap((mate, i) => {
    if (mate === null) return []
    const tip = (k: number) => v(at(k).x, steps[k].top + 0.12)
    const arch = bow(p, tip(mate), tip(i), 0.5 + (i - mate) * 0.32, p.deep('bark'), 0.085, i + 3)
    group.add(arch.group)
    return [{ arch, i, mate }]
  })
  return {
    group,
    seconds: 4,
    parts: [...steps.map(({ step }) => [step]), ...links.map(({ arch }) => [arch.group])],
    told: () => true,
    pose(u, theme) {
      steps.forEach(({ sign: letter }, i) => {
        letter.grow(easeInOut(phase(u, i * 0.12, i * 0.12 + 0.24)))
        shine([letter], theme.accent, bump(phase(u, i * 0.12 + 0.1, i * 0.12 + 0.34)) * 0.4)
      })
      links.forEach(({ arch }, k) => {
        const t = phase(u, 0.44 + k * 0.24, 0.68 + k * 0.24)
        arch.group.visible = t > 0
        arch.grow(easeInOut(t))
      })
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.36, yaw: -0.16 }],
  pairs: [pairs, { pitch: 0.34, yaw: -0.06, room: [36, 14, 30, 14] }],
  around: [around, { pitch: 0.14, yaw: 0.04, room: [38, 14, 32, 14] }],
  bracket: [bracket, { pitch: 0.2, yaw: -0.14, room: [38, 14, 32, 14] }],
})
