import { Group, TorusGeometry } from 'three'
import { easeInOut, facet, lerp, phase, Rod } from '../kit.ts'
import { bowlGeometry, collarGeometry, rimGeometry } from '../scenes/flora.ts'
import { jewelGeometry } from '../scenes/gems.ts'
import { glow, hero } from '../scenes/hero.ts'
import type { Hero, HeroPalette } from '../scenes/hero.ts'
import { boulder, pedestal, rail } from '../scenes/joinery.ts'
import { DATA, DIAGRAM_NODES } from './diagramNodes.ts'
import { bench, bump, cue, Duct, grove, medal, shine, stack, stained, v } from './parts.ts'

/** 掛在橫桿下的銅環。 */
const hook = (p: HeroPalette) => p.carve(facet(new TorusGeometry(0.17, 0.045, 8, 20), 3, 0, 0.05), p.brass())

/* ---------- 同一棵樹，換一個根就重新走一遍 ---------- */

function brute(p: HeroPalette): Hero {
  const group = new Group()
  // 拎起不同的點，同三個節點的樹垂成不同的樣子；ids 依「根、下、下下」列出。
  const hangs = [
    { root: 1, at: { 1: [0, 0], 2: [-0.72, -1.35], 3: [0.72, -1.35] }, edges: [[1, 2], [1, 3]] },
    { root: 2, at: { 2: [0, 0], 1: [0.34, -1.25], 3: [-0.2, -2.5] }, edges: [[2, 1], [1, 3]] },
    { root: 3, at: { 3: [0, 0], 1: [-0.34, -1.25], 2: [0.2, -2.5] }, edges: [[3, 1], [1, 2]] },
  ] as const
  const plain = p.deep('tile')
  const top = p.pale('tile')
  const beam = rail(p, v(-4.7, 4.35), v(3.05, 4.35), 0.065)
  group.add(beam)
  for (const x of [-4.55, 2.9]) {
    const post = pedestal(p, p.soft('stone'), 4.75, 0.32, x > 0 ? 4 : 7)
    post.position.set(x, -0.4, -0.12)
    group.add(post)
  }
  const trees = hangs.map(({ root, at, edges }, i) => {
    const tree = new Group()
    const frame = new Group()
    tree.position.set(-3.2 + i * 2.35, 3.35, 0)
    const ring = hook(p)
    ring.position.y = 0.84
    const cord = new Rod(p.brass(), 0.028, 7)
    cord.place(v(0, 0.7), v(0, 0.4))
    frame.add(ring, cord)
    const spot = (id: 1 | 2 | 3) => v(at[id][0], at[id][1])
    for (const [a, b] of edges) {
      const duct = new Rod(p.bold('bark'), 0.06, 8)
      duct.place(spot(a), spot(b))
      duct.position.z = -0.1
      frame.add(duct)
    }
    tree.add(frame)
    const medals = ([1, 2, 3] as const).map((id) => {
      const piece = medal(p, id === root ? 0.46 : 0.38, id === root ? top : plain)
      piece.position.copy(spot(id))
      tree.add(piece)
      return piece
    })
    group.add(tree)
    // 每一遍一座刻度石：同一棵樹，走一遍立一座。
    const plinth = pedestal(p, i === 0 ? p.pale('stone') : p.soft('stone'), 0.34, 0.6, i + 11)
    plinth.position.set(tree.position.x, -0.4, 0.1)
    group.add(plinth)
    const order = [root, ...edges.map(([, b]) => b)]
    return { tree, frame, medals, order, plinth }
  })
  const count = stack(p, 9, 0.62, stained(p, 'invalid', 'stone', 0.34), 5, 0.27)
  const plinth = pedestal(p, p.soft('stone'), 0.6, 0.8, 8)
  const tally = new Group()
  count.group.position.y = 0.6
  tally.add(plinth, count.group)
  tally.position.set(4.35, -0.4, 0.1)
  group.add(tally)

  return {
    group,
    seconds: 5,
    parts: [...trees.map(({ frame, plinth }) => [frame, plinth]), [tally], ...trees.flatMap(({ medals }) => medals.map((piece) => [piece]))],
    anchors: Object.fromEntries(trees.map(({ plinth }, i) => [i, [plinth]])),
    pose(u, theme) {
      trees.forEach(({ tree, medals, order }, i) => {
        const t = phase(u, i * 0.3, i * 0.3 + 0.34)
        tree.rotation.z = Math.sin(t * Math.PI * 3) * 0.05 * (1 - t)
        order.forEach((id, k) => {
          const visit = phase(t, k * 0.26, k * 0.26 + 0.46)
          shine([medals[id - 1].children[0]], theme.accent, bump(visit) * 0.9 + (k === 0 ? visit * 0.1 : 0))
        })
      })
      count.rise(phase(u, 0.1, 1))
    },
  }
}

/* ---------- 第一遍往上收、第二遍往下傳 ---------- */

function passes(p: HeroPalette): Hero {
  const { parent } = DATA.passes
  const tones = [p.pale('tile'), p.soft('tile'), p.deep('tile')]
  const tree = grove(p, parent, { wide: 7.4, row: 1.75, radius: 0.55, tone: (id) => tones[id === 0 ? 0 : id < 3 ? 1 : 2], thick: 0.13 })
  const { group, spots, medals, limbs, depth } = tree
  const ring = hook(p)
  ring.position.copy(spots[0]).y += 0.76
  group.add(ring)
  const up = new Duct(p, [v(-4.35, 0.15, 0.1), v(-4.7, 2, 0.2), v(-3.3, 3.55, 0.2), v(-1, 3.8, 0.1)], stained(p, 'source', 'paper'), 0.09, 3)
  const down = new Duct(p, [v(1, 3.8, 0.1), v(3.3, 3.55, 0.2), v(4.7, 2, 0.2), v(4.35, 0.15, 0.1)], p.pale(), 0.09, 6)
  group.add(up, down)

  return {
    group,
    seconds: 5,
    parts: [...medals.map((piece) => [piece]), [up], [down]],
    told: () => true,
    pose(u, theme) {
      tree.grow(1)
      const first = phase(u, 0, 0.5)
      const second = phase(u, 0.5, 1)
      up.grow(easeInOut(first))
      down.grow(easeInOut(second))
      medals.forEach((piece, id) => {
        const rise = phase(first, (2 - depth[id]) * 0.3, (2 - depth[id]) * 0.3 + 0.4)
        const fall = phase(second, depth[id] * 0.3, depth[id] * 0.3 + 0.4)
        const later = fall > 0
        shine([piece.children[0]], later ? theme.gold : theme.source, later ? bump(fall) * 0.8 + fall * 0.1 : bump(rise) * 0.8)
        piece.scale.setScalar(1 + bump(later ? fall : rise) * 0.08)
      })
      for (const { limb, child } of limbs) {
        const fall = phase(second, (depth[child] - 1) * 0.3 + 0.1, (depth[child] - 1) * 0.3 + 0.5)
        glow(limb, fall > 0 ? theme.gold : theme.source, bump(fall > 0 ? fall : phase(first, (2 - depth[child]) * 0.3 + 0.1, (2 - depth[child]) * 0.3 + 0.5)) * 0.3)
      }
    },
  }
}

/* ---------- 根沿著邊走一步，天平兩側一近一遠 ---------- */

function move(p: HeroPalette): Hero {
  const { n, size } = DATA.move
  const group = new Group()
  group.add(bench(p, 7.6, 2, p.shade('stone'), 0.3))
  const pillar = pedestal(p, p.pale('stone'), 2.7, 0.6, 4)
  group.add(pillar)
  const beam = new Group()
  beam.position.y = 2.95
  beam.add(rail(p, v(-3.1, 0), v(3.1, 0), 0.085))
  const hub = p.carve(facet(new TorusGeometry(0.26, 0.09, 9, 24), 3, 0, 0.05), p.brass())
  beam.add(hub)
  group.add(beam)
  const pan = (count: number, tone: 'source' | null, seed: number) => {
    const holder = new Group()
    const bowl = p.carve(bowlGeometry(1.1, seed, 14), tone ? stained(p, tone, 'stone', 0.4) : p.soft('stone'))
    holder.add(bowl, p.carve(rimGeometry(1.1, 0.07, 14), p.brass()))
    const stone = tone ? stained(p, tone, 'stone', 0.2) : p.bold('stone')
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + seed
      const reach = i === count - 1 && count > 3 ? 0 : 0.5
      holder.add(boulder(p, 0.31, seed * 7 + i, stone, v(Math.cos(angle) * reach, reach === 0 ? 0.32 : 0.02, Math.sin(angle) * reach)))
    }
    for (const angle of [0.6, 2.7, 4.7]) {
      const cord = new Rod(p.brass(), 0.024, 6)
      cord.place(v(Math.cos(angle) * 1.08, 0, Math.sin(angle) * 1.08), v(0, 1.62))
      holder.add(cord)
    }
    group.add(holder)
    return holder
  }
  const near = pan(size, 'source', 3)
  const far = pan(n - size, null, 5)
  const root = new Group()
  root.add(p.carve(jewelGeometry(0.42, 6, 1.25), p.crystal()), p.carve(collarGeometry(0.37, 0.14, 2), p.brass()))
  group.add(root)

  return {
    group,
    seconds: 3.8,
    parts: [[near], [far], [root]],
    pose(u, theme) {
      const t = easeInOut(phase(u, 0.12, 0.62))
      // 根離開 u 一側往 v 走，v 的子樹靠近（上升），其餘的點遠離（下沉）。
      const sway = Math.sin(phase(u, 0.5, 1) * Math.PI * 3) * 0.035 * (1 - phase(u, 0.5, 1))
      const tilt = lerp(0.13, -0.13, t) + sway
      beam.rotation.z = tilt
      for (const [holder, side] of [[near, -1], [far, 1]] as const) {
        holder.position.set(Math.cos(tilt) * 3.05 * side, 2.95 + Math.sin(tilt) * 3.05 * side - 1.66, 0)
      }
      const x = lerp(1.9, -1.9, t)
      root.position.set(x, 2.95 + Math.tan(tilt) * x + 0.68, 0)
      root.rotation.y = t * 3
      shine([root.children[0]], theme.accent, 0.2 + bump(phase(u, 0.1, 0.66)) * 0.5)
      shine(near.children.slice(2, 2 + size), theme.source, cue(u, 1, 2, 0.4, 1) * 0.12)
    },
  }
}

export const SCENES = {
  'e/brute': hero(DIAGRAM_NODES['e/brute'], brute, { pitch: 0.08, yaw: 0.08, sway: 0, floor: -0.4, turnLimit: 0.6, room: [10, 12, 30, 12] }),
  'e/passes': hero(DIAGRAM_NODES['e/passes'], passes, { pitch: 0.1, yaw: 0, sway: 0, floor: null, turnLimit: 0.6, room: [12, 24, 12, 24] }),
  'e/move': hero(DIAGRAM_NODES['e/move'], move, { pitch: 0.2, yaw: 0.14, sway: 0, floor: -0.56, turnLimit: 0.6, room: [34, 12, 34, 12] }),
}
