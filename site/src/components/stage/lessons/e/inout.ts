import { Group } from 'three'
import type { Vector3 } from 'three'
import type { Craft } from '../../craft.ts'
import { bump, Duct, grove, settle, shine, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, phase } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { treeSpots } from '../../scenes/hero.ts'
import { brassFrame, pedestal } from '../../scenes/joinery.ts'
import { layoutRerootTree } from '../../../../algorithms/reroot/index.ts'
import { lesson } from '../kit.ts'
import { wreath, ingot, rostrum } from '../props.ts'
import { DATA, inside, NODES, solve } from './inout.nodes.ts'

/** 只拿樹的一部分來種：keep 裡沒有的節點不畫，父親不在裡面的就是新的根。 */
function part(p: HeroPalette, parent: readonly number[], spots: readonly Vector3[], keep: (id: number) => boolean, tone: (id: number) => Craft, radius = 0.46) {
  const ids = parent.flatMap((_, id) => (keep(id) ? [id] : []))
  const tree = grove(p, ids.map((id) => ids.indexOf(parent[id])), { at: ids.map((id) => spots[id]), radius, thick: 0.15, tone: (i) => tone(ids[i]) })
  return { tree, medal: (id: number) => tree.medals[ids.indexOf(id)] }
}

/** 子樹被往前抽出來：前面是「內」，後面是「外」，右邊把兩段距離疊在一起。 */
function split(p: HeroPalette): Hero {
  const { parent, picked: u } = DATA
  const { tree, down, up } = solve(parent)
  const within = inside(parent, u)
  const spots = treeSpots(layoutRerootTree(tree), 6.6, 1.3).map((spot) => spot.clone().add(v(-1.4, 0.4)))
  const group = new Group()
  const out = part(p, parent, spots, (id) => !within[id], (id) => (id === parent[u] ? p.bold() : p.soft()))
  const own = part(p, parent, spots, (id) => within[id], (id) => (id === u ? stained(p, 'current', 'paper', 0.1) : stained(p, 'source', 'paper', 0.2)))
  const far = v(1, 0.5, -1.1)
  const near = v(-1.7, -0.5, 1.2)
  out.tree.group.position.copy(far)
  group.add(out.tree.group, own.tree.group)
  const ring = wreath(p, 0.58, 0.06)
  own.medal(u).add(ring)
  // 兩塊石座，各托住自己的一半。
  const halves = [{ keep: true, move: near }, { keep: false, move: far }].map(({ keep, move }, i) => {
    const xs = spots.flatMap((spot, id) => (within[id] === keep ? [spot.x] : []))
    const slab = rostrum(p, Math.max(1.15, (Math.max(...xs) - Math.min(...xs)) / 2 + 0.5), 0.34, i + 5)
    slab.scale.z = 0.5
    slab.position.copy(move).add(v((Math.max(...xs) + Math.min(...xs)) / 2, Math.min(...spots.flatMap((spot, id) => (within[id] === keep ? [spot.y] : []))) - 0.72, 0))
    group.add(slab)
    return { slab, home: slab.position.clone() }
  })
  const bridge = new Duct(p, [spots[parent[u]].clone().add(far).add(v(-0.45, 0, 0.1)), spots[parent[u]].clone().add(far).add(v(-1.5, 0.3, 0.4)), spots[u].clone().add(near).add(v(0.1, 1.5)), spots[u].clone().add(near).add(v(0, 0.66))], stained(p, 'chosen'), 0.09, 4)
  group.add(bridge)
  const unit = 2.7 / (down[u] + up[u])
  const x = 4.9
  const post = pedestal(p, p.soft('stone'), 0.5, 0.8, 6)
  post.position.set(x, -0.95, 0)
  group.add(post)
  const pieces = [{ units: down[u], tone: stained(p, 'source', 'stone', 0.15) }, { units: up[u], tone: stained(p, 'chosen', 'stone', 0.15) }].map(({ units, tone }, i) => {
    const holder = new Group()
    const piece = ingot(p, units, unit, tone, i + 3, { high: 0.86, deep: 0.86 })
    piece.rotation.z = Math.PI / 2
    piece.position.x = 0.43
    holder.add(piece)
    group.add(holder)
    return { holder, middle: -0.42 + (i === 0 ? units / 2 : down[u] + units / 2) * unit }
  })
  const crown = brassFrame(p, 1.06, 1.06, 0.2)
  crown.position.set(x, -0.42 + 2.7, 0)
  group.add(crown)
  return {
    group,
    seconds: 5,
    parts: [...parent.map((_, id) => [(within[id] ? own : out).medal(id)]), ...pieces.map(({ holder }) => [holder]), [crown]],
    told: () => true,
    pose(t, theme) {
      out.tree.grow(easeInOut(phase(t, 0, 0.3)))
      own.tree.grow(easeInOut(phase(t, 0.08, 0.36)))
      const pull = easeInOut(phase(t, 0.3, 0.56))
      own.tree.group.position.copy(far).lerp(near, pull)
      halves[0].slab.position.copy(halves[0].home).add(v(0, 0, 0).copy(far).sub(near).multiplyScalar(1 - pull))
      bridge.grow(easeInOut(phase(t, 0.58, 0.78)))
      pieces.forEach(({ holder, middle }, i) => {
        const on = settle(i === 0 ? phase(t, 0.5, 0.7) : phase(t, 0.74, 0.94))
        holder.position.set(x, middle + (1 - on) * 0.9, 0)
        holder.scale.setScalar(0.7 + 0.3 * on)
      })
      shine([own.medal(u)], theme.accent, bump(phase(t, 0.7, 0.86)) * 0.5)
    },
  }
}

/* ---------- 兩遍：先收上來，再傳下去 ---------- */

function passes(p: HeroPalette): Hero {
  const { small } = DATA
  const { tree } = solve(small)
  const group = new Group()
  const layout = layoutRerootTree(tree)
  const sides = [-1, 1].map((side, k) => {
    const spots = treeSpots(layout, 4, 1.5).map((spot) => spot.clone().add(v(side * 2.7, 0.5)))
    const state = k === 0 ? 'source' : 'chosen'
    const plant = grove(p, small, { at: spots, radius: 0.5, thick: 0.13, tone: () => stained(p, state, 'paper', 0.3) })
    group.add(plant.group)
    const flows = small.flatMap((back, id) => {
      if (back < 0) return []
      const lean = Math.sign(spots[id].x - spots[back].x) || 1
      const [low, high] = [spots[id].clone().add(v(lean * 0.36, 0.42, 0.34)), spots[back].clone().add(v(lean * 0.52, -0.1, 0.34))]
      const path: [Vector3, Vector3, Vector3, Vector3] = [low, low.clone().add(v(lean * 0.12, 0.5, 0.1)), high.clone().add(v(lean * 0.55, 0, 0.1)), high]
      const flow = new Duct(p, k === 0 ? path : [path[3], path[2], path[1], path[0]], stained(p, state), 0.07, k * 9 + id)
      group.add(flow)
      return [{ flow, deep: tree.depth[id] }]
    })
    const base = rostrum(p, 2.35, 0.4, k + 3)
    base.scale.z = 0.45
    base.position.set(side * 2.7, -0.55, 0)
    group.add(base)
    return { plant, flows, base }
  })
  const levels = layout.maxDepth
  return {
    group,
    seconds: 5,
    parts: [...sides.flatMap(({ plant }) => plant.medals.map((face) => [face])), ...sides.map(({ base }) => [base])],
    told: () => true,
    pose(u, theme) {
      sides.forEach(({ plant, flows }, k) => {
        plant.grow(easeInOut(phase(u, k * 0.06, 0.26 + k * 0.06)))
        const start = 0.2 + k * 0.4
        flows.forEach(({ flow, deep }) => {
          const turn = k === 0 ? levels - deep : deep - 1
          flow.grow(easeInOut(phase(u, start + (turn / levels) * 0.34, start + ((turn + 1) / levels) * 0.34)))
        })
        plant.medals.forEach((face, id) => {
          const turn = k === 0 ? levels - tree.depth[id] : tree.depth[id]
          shine([face], theme.accent, bump(phase(u, start + (turn / (levels + 1)) * 0.36, start + ((turn + 1) / (levels + 1)) * 0.36)) * 0.4)
        })
      })
    },
  }
}

export default lesson(NODES, {
  top: [split, { pitch: 0.24, yaw: -0.34 }],
  split: [split, { pitch: 0.24, yaw: -0.3, room: [34, 64, 14, 14] }],
  passes: [passes, { pitch: 0.12, yaw: 0, room: [16, 14, 34, 14] }],
})
