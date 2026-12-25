import { Group } from 'three'
import { layoutRerootTree } from '../../../../algorithms/reroot/index.ts'
import { block, bump, cue, medal, seated, settle, shine, stained, strip, v } from '../../diagrams/parts.ts'
import { easeInOut, lerp, phase } from '../../kit.ts'
import { bough, collarGeometry, Limb } from '../../scenes/flora.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { brassFrame, pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { bow, chain, columnGeometry, wreath, ingot, rostrum } from '../props.ts'
import { DATA, hang, NODES, solve } from './center.nodes.ts'

/* ---------- 頁首：把樹拎起來，從中心拎，垂得最短 ---------- */

function top(p: HeroPalette): Hero {
  const { center, radius, diameter } = solve()
  const group = new Group()
  const row = 1.22
  const crest = diameter * row + 0.7
  const spots = (root: number, wide: number) => layoutRerootTree(hang(root)).nodes.map(({ x, depth }) => v((x - 0.5) * wide, crest - depth * row, 0))
  const [before, after] = [spots(0, 2.6), spots(center, 4.6)]
  const tone = (id: number) => (id === center ? stained(p, 'chosen', 'paper', 0.1) : id === 0 || id === 4 ? p.bold() : p.soft())
  const medals = before.map((_, id) => {
    const face = medal(p, 0.44, tone(id))
    group.add(face)
    return face
  })
  const ring = wreath(p, 0.56, 0.06)
  medals[center].add(ring)
  const bark = p.deep('bark')
  const limbs = DATA.parent.flatMap((a, b) => {
    if (a < 0) return []
    const limb = new Limb(bark, b * 5 + 3, { segments: 12, sides: 8, rough: 0.26 })
    group.add(limb)
    return [{ limb, a, b }]
  })
  // 吊臂：一根高柱、一支橫樑，鉤子抓住當根的那個點。
  const post = pedestal(p, p.soft('stone'), crest + 1.5, 0.6, 5)
  post.position.set(-3.6, -0.6, -0.5)
  const arm = rail(p, v(-3.6, crest + 1.15, -0.5), v(0.5, crest + 1.15, 0), 0.1)
  const base = rostrum(p, 1.2, 0.36, 4)
  base.position.set(-3.6, -0.42, -0.5)
  group.add(post, arm, base)
  const line = chain(p, v(0, crest + 1.1, 0), v(0, crest + 0.5, 0), 0)
  group.add(line.group)
  // 一層一格的尺，標出最深垂到哪裡。
  const ruler = new Group()
  ruler.add(rail(p, v(3.2, crest), v(3.2, crest - diameter * row), 0.06))
  const marks = Array.from({ length: diameter + 1 }, (_, k) => {
    const mark = p.carve(collarGeometry(0.17, 0.16, k), k <= radius ? stained(p, 'chosen') : p.brass())
    mark.position.set(3.2, crest - k * row, 0)
    ruler.add(mark)
    return mark
  })
  const heel = pedestal(p, p.soft('stone'), 0.9, 0.5, 8)
  heel.position.set(3.2, crest - diameter * row - 0.95, 0)
  ruler.add(heel)
  const pointer = seated(p, 0.2, p.crystal(), 7)
  pointer.group.rotation.z = Math.PI / 2
  group.add(ruler, pointer.group)
  return {
    group,
    seconds: 6,
    parts: [...medals.map((face) => [face]), [pointer.group, ruler]],
    told: () => true,
    pose(u, theme, drift) {
      line.grow(phase(u, 0, 0.12))
      const t = easeInOut(phase(u, 0.34, 0.78))
      const swing = Math.sin(phase(u, 0.7, 1) * Math.PI * 3) * (1 - phase(u, 0.7, 1)) * 0.12
      medals.forEach((face, id) => {
        const drop = settle(cue(u, id, medals.length, 0, 0.26))
        face.position.copy(before[id]).lerp(after[id], t)
        face.position.z = Math.sin(t * Math.PI) * (id % 2 ? 0.9 : -0.5)
        face.position.x += swing * (crest - face.position.y) * 0.4
        face.position.y += (1 - drop) * 0.4
        face.rotation.y = drift * 0.05
        face.scale.setScalar(0.76 + 0.24 * drop)
      })
      for (const { limb, a, b } of limbs) {
        const [high, low] = medals[a].position.y >= medals[b].position.y ? [a, b] : [b, a]
        limb.lay(bough(medals[high].position.clone().add(v(0, -0.3, -0.1)), medals[low].position.clone().add(v(0, 0.36, -0.1)), 0.13, 0.09, 0.12), 1)
      }
      pointer.group.position.set(3.55, lerp(crest - diameter * row, crest - radius * row, t), 0)
      shine([medals[center]], theme.accent, bump(phase(u, 0.74, 0.96)) * 0.5)
      shine(marks.slice(0, radius + 1), theme.accent, bump(phase(u, 0.8, 1)) * 0.4)
    },
  }
}

/* ---------- 每個點最遠能走多遠 ---------- */

function ecc(p: HeroPalette): Hero {
  const { ecc: far, center, diameter } = solve()
  const group = new Group()
  const unit = 1.6
  const trunk = far.length - 1
  const tone = (id: number) => (id === center ? stained(p, 'chosen', 'stone') : p.pale('stone'))
  const row = strip(p, trunk, unit, tone, { deep: 1.2, seed: 3 })
  group.add(row.group)
  const branch = block(p, unit - 0.1, 0.2, 1.1, tone(trunk), 9)
  branch.position.set(row.x(DATA.parent[trunk]), 0.01, -1.5)
  const under = pedestal(p, p.soft('stone'), 0.36, 0.5, 6)
  under.position.set(branch.position.x, -0.42, -1.5)
  group.add(branch, under)
  const at = (id: number) => (id === trunk ? branch.position.clone() : v(row.x(id), 0.01, 0))
  const gems = far.map((_, id) => {
    const gem = p.carve(columnGeometry(0.36, id + 3), id === center ? stained(p, 'chosen', 'crystal') : p.crystal())
    gem.position.copy(at(id)).add(v(0, 0.1))
    group.add(gem)
    return gem
  })
  const ring = brassFrame(p, unit - 0.02, 1.2, 0.24)
  ring.position.set(row.x(center), 0.1, 0)
  group.add(ring)
  const high = (value: number) => value * 0.42
  const span = bow(p, v(row.x(0), 0.1 + high(far[0]) + 0.62, -0.2), v(row.x(trunk - 1), 0.1 + high(far[trunk - 1]) + 0.62, -0.2), 0.9, p.deep('bark'), 0.1, 4)
  group.add(span.group)
  // 直徑上的每一步是一節銅軌。
  const links = Array.from({ length: diameter }, (_, k) => {
    const link = rail(p, v(row.x(k) + 0.1, 0.24, 0.5), v(row.x(k + 1) - 0.1, 0.24, 0.5), 0.06)
    group.add(link)
    return link
  })
  return {
    group,
    seconds: 4,
    parts: [...gems.map((gem, id) => [gem, id === trunk ? branch : row.tiles[id]]), [span.group]],
    told: () => true,
    pose(u, theme) {
      gems.forEach((gem, id) => { gem.scale.y = 0.05 + high(far[id]) * settle(cue(u, id, gems.length, 0, 0.6)) })
      links.forEach((link, k) => { link.visible = u > 0.5 + k * 0.05 })
      span.grow(easeInOut(phase(u, 0.6, 0.88)))
      shine([gems[center]], theme.accent, bump(phase(u, 0.84, 1)) * 0.6)
    },
  }
}

/* ---------- 兩支較量，取長的 ---------- */

function arms(p: HeroPalette): Hero {
  const { picked: u } = DATA
  const { down1, up } = solve()
  const group = new Group()
  const unit = 1.35
  const post = pedestal(p, p.soft('stone'), 1.5, 0.8, 4)
  post.position.y = -0.42
  const face = medal(p, 0.72, stained(p, 'current', 'paper', 0.1))
  face.position.y = 1.9
  const ring = wreath(p, 0.9, 0.07)
  face.add(ring)
  group.add(post, face)
  const sides = [{ length: up[u], side: -1, tone: 'chosen' as const }, { length: down1[u], side: 1, tone: 'source' as const }].map(({ length, side, tone }, i) => {
    const arm = new Group()
    const steps = Array.from({ length }, (_, k) => {
      const step = new Group()
      const link = ingot(p, 1, unit - 0.42, stained(p, tone, 'stone', 0.1), i * 7 + k, { high: 0.34, deep: 0.5 })
      const stop = medal(p, 0.36, stained(p, tone, 'paper', 0.35))
      stop.position.set(side * (unit / 2 + 0.02), 0.17, 0)
      step.add(link, stop)
      step.position.set(side * (0.72 + 0.1 + (k + 0.5) * (unit + 0.12)), 1.73, 0)
      arm.add(step)
      return step
    })
    const end = steps.at(-1)!.position.x + side * unit * 0.5
    const foot = pedestal(p, p.soft('stone'), 1.82, 0.42, i + 7)
    foot.position.set(end, -0.42, 0)
    arm.add(foot)
    group.add(arm)
    return { arm, steps, side }
  })
  return {
    group,
    seconds: 3.6,
    parts: [[face], ...sides.map(({ arm }) => [arm])],
    told: () => true,
    pose(t, theme) {
      sides.forEach(({ steps, side }, i) => steps.forEach((step, k) => {
        const on = settle(phase(t, 0.08 + k * 0.16 + i * 0.06, 0.34 + k * 0.16 + i * 0.06))
        step.position.x = side * (0.82 + (k + 0.5) * (unit + 0.12)) - side * (1 - on) * 0.5
        step.scale.setScalar(0.72 + 0.28 * on)
      }))
      shine(sides[0].steps, theme.accent, bump(phase(t, 0.7, 0.92)) * 0.4)
      shine([face], theme.accent, bump(phase(t, 0.78, 1)) * 0.5)
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.14, yaw: -0.3 }],
  ecc: [ecc, { pitch: 0.42, yaw: -0.1, room: [40, 14, 14, 14] }],
  arms: [arms, { pitch: 0.16, yaw: -0.08, room: [34, 14, 34, 14] }],
})
