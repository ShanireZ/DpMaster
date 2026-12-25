import { Group } from 'three'
import type { Vector3 } from 'three'
import { layoutRootedTree } from '../../../../algorithms/tree-dp/index.ts'
import type { Craft } from '../../craft.ts'
import { bench, bump, cue, Duct, grove, medal, settle, shine, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, facet, loft, phase } from '../../kit.ts'
import { along, collarGeometry } from '../../scenes/flora.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { treeSpots } from '../../scenes/hero.ts'
import { pedestal } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { chain, columns, gauge, wreath, ingot, rostrum, sign } from '../props.ts'
import { DATA, NODES, solve } from './knapsack.nodes.ts'

/** 掛著的蘋果：頂端一圈銅蒂，原點在蒂上。 */
function apple(p: HeroPalette, size: number, material: Craft, seed: number): Group {
  const group = new Group()
  const body = p.carve(facet(loft([[-1.9 * size, size * 0.3, size * 0.3], [-1.75 * size, size * 0.72, size * 0.72], [-1.1 * size, size, size], [-0.5 * size, size * 0.86, size * 0.86], [-0.2 * size, size * 0.42, size * 0.42], [-0.32 * size, size * 0.12, size * 0.12]], 10, seed), seed, 0.01, 0.2), material)
  const stem = p.carve(collarGeometry(size * 0.16, size * 0.7, seed), p.brass())
  group.add(body, stem)
  return group
}

/* ---------- 頁首：三條名額，剪掉不划算的一枝 ---------- */

function top(p: HeroPalette): Hero {
  const { parent, apples, keep } = DATA
  const { tree, kept } = solve()
  const group = new Group()
  const spots = treeSpots(layoutRootedTree(tree), 5.4, 2.1).map((spot) => spot.clone().add(v(-0.7, 0.5)))
  const radius = 0.52
  const plant = grove(p, parent, { at: spots, radius, thick: 0.17, tone: (id) => (id === 0 || kept.has(id) ? stained(p, 'chosen', 'paper', 0.35) : p.soft()) })
  group.add(plant.group)
  const fruit = plant.limbs.map(({ shape, child }) => {
    const bunch = new Group()
    const hang = Array.from({ length: apples[child] }, (_, k) => {
      const piece = apple(p, 0.2, kept.has(child) ? stained(p, 'current', 'crystal', 0.05) : p.shade('stone'), child * 7 + k)
      const spot = along(shape, 0.2 + (0.62 * (k + 0.5)) / apples[child])
      piece.position.copy(spot).add(v(0, -0.12, k % 2 ? 0.2 : -0.06))
      bunch.add(piece)
      return piece
    })
    group.add(bunch)
    return { bunch, hang, child, shape }
  })
  const cut = parent.findIndex((up, id) => up >= 0 && !kept.has(id))
  const homes = fruit.find(({ child }) => child === cut)!.hang.map((piece) => piece.position.clone())
  const base = rostrum(p, 3.6, 0.36, 4)
  base.scale.z = 0.46
  base.position.set(-0.7, -0.62, 0)
  const ruler = gauge(p, keep, 0.62, stained(p, 'chosen'))
  ruler.group.position.set(3.3, -0.62, 0.3)
  ruler.group.scale.setScalar(1.35)
  group.add(base, ruler.group)
  return {
    group,
    seconds: 5.5,
    parts: [...plant.medals.map((face) => [face]), ...fruit.map(({ bunch, child }) => [bunch, plant.limbs.find((limb) => limb.child === child)!.limb]), [ruler.group]],
    told: () => true,
    pose(u, theme, drift) {
      plant.grow(phase(u, 0, 0.4))
      const fall = phase(u, 0.6, 0.86)
      const sunk = settle(fall) * 0.62
      fruit.forEach(({ hang, child }, i) => {
        hang.forEach((piece, k) => {
          const on = settle(cue(u, i * 2 + k * 0.6, 12, 0.18, 0.6))
          piece.scale.setScalar(0.3 + 0.7 * on)
          piece.visible = u > 0.16
          piece.rotation.z = Math.sin(drift * 1.3 + k + i) * 0.05
        })
        // 剪下來的蘋果各自落到台面上。
        if (child === cut) hang.forEach((piece, k) => {
          const home = homes[k]
          piece.position.set(home.x - 0.3 * fall + k * 0.12 * fall, home.y + (-0.24 - home.y) * easeInOut(fall) ** 1.5, home.z + 0.75 * fall)
        })
        if (kept.has(child)) shine([plant.limbs[i].limb], theme.chosen, 0.12 + bump(cue(u, i, fruit.length, 0.5, 0.96)) * 0.5)
      })
      plant.medals[cut].position.copy(spots[cut]).add(v(-0.1 * fall, -sunk, 0))
      plant.medals[cut].rotation.z = fall * 0.22
      // 剪斷的枝只剩短短一截。
      const stub = plant.limbs.find(({ child }) => child === cut)!
      stub.collar.position.copy(spots[cut]).add(v(-0.1 * fall, radius * 1.02 - sunk, -0.08))
      if (fall > 0) stub.limb.lay(stub.shape, 1 - 0.62 * easeInOut(fall))
      ruler.fill(phase(u, 0.5, 0.96), theme)
    },
  }
}

/* ---------- 每個節點一張小表，孩子先算好 ---------- */

function tables(p: HeroPalette): Hero {
  const { parent } = DATA
  const { tree, rows: dp, ans } = solve()
  const group = new Group()
  const unit = 0.86
  // 越靠近根越高、越往後；葉子在最前面。
  const places: [number, number, number][] = [[0.2, 2.5, -2.3], [-1.5, 1.25, -0.2], [2.9, 1.25, -0.2], [-3.4, 0.42, 2], [-0.2, 0.42, 2]]
  const rows = parent.map((_, id) => {
    const [x, legs, z] = places[id]
    const plain = tree.children[id].length === 0
    const row = columns(p, dp[id], unit, { most: ans, high: 1.5, legs, seed: id + 2, tone: () => (id === 0 ? p.bold('stone') : plain ? p.deep('stone') : stained(p, 'source', 'stone', 0.25)), gem: () => (id === 0 ? p.crystal() : stained(p, 'source', 'crystal')) })
    row.group.position.set(x, legs - 0.42, z)
    group.add(row.group)
    return row
  })
  const turn = [4, 2, 3, 0, 1]
  const ducts = parent.flatMap((up, child) => {
    if (up < 0) return []
    const [a, b] = [rows[child].group.position, rows[up].group.position]
    const lean = Math.sign(a.x - b.x)
    const start = v(a.x, a.y + 0.4, a.z - 0.5)
    const end = v(b.x + lean * (dp[up].length * unit * 0.5 - 0.3), b.y - 0.06, b.z + 0.72)
    const path: [Vector3, Vector3, Vector3, Vector3] = [start, start.clone().add(v(0, 0.7, -0.3)), end.clone().add(v(lean * 0.3, 0.1, 1)), end]
    const duct = new Duct(p, path, stained(p, 'source'), 0.075, child + 2)
    group.add(duct)
    return [{ duct, child }]
  })
  return {
    group,
    seconds: 5,
    parts: rows.map(({ group: row }) => [row]),
    told: () => true,
    pose(u, theme) {
      rows.forEach((row, id) => dp[id].forEach((value, j) => row.lift(j, value, phase(u, turn[id] * 0.15 + j * 0.03, turn[id] * 0.15 + 0.2 + j * 0.03), theme)))
      ducts.forEach(({ duct, child }) => duct.grow(easeInOut(phase(u, turn[child] * 0.15 + 0.14, turn[child] * 0.15 + 0.34))))
    },
  }
}

/* ---------- 先付一條，把橋接上 ---------- */

function bridge(p: HeroPalette): Hero {
  const { j, t, w } = DATA.bridge
  const group = new Group()
  const unit = 1.05
  const left = new Group()
  left.add(bench(p, 3.1, 2.6, p.pale('stone')))
  left.position.x = -3
  const right = new Group()
  right.add(bench(p, 3.1, 2.6, stained(p, 'source', 'stone', 0.5)))
  right.position.x = 2.6
  const [u, c] = [sign(p, 0.62, p.bold(), 0.6, 4), sign(p, 0.62, stained(p, 'source', 'paper', 0.25), 0.6, 6)]
  u.group.position.set(0.2, 0, -0.6)
  c.group.position.set(-0.2, 0, -0.6)
  left.add(u.group)
  right.add(c.group)
  group.add(left, right)
  const gap = [-1.45, 1.05]
  const span = ingot(p, 1, gap[1] - gap[0] + 0.5, stained(p, 'chosen', 'stone', 0.1), 5, { high: 0.36, deep: 1 })
  const link = new Group()
  link.add(span)
  Array.from({ length: w }, (_, k) => {
    const piece = apple(p, 0.24, stained(p, 'current', 'crystal', 0.05), k + 2)
    piece.position.set((k - (w - 1) / 2) * 0.62, 0.36 + 0.45, 0)
    link.add(piece)
  })
  group.add(link)
  const pile = (count: number, material: Craft, seed: number) => {
    const holder = new Group()
    const pieces = Array.from({ length: count }, (_, k) => {
      const piece = ingot(p, 1, unit, material, seed + k, { high: 0.36, deep: 0.6 })
      piece.position.set((k - (count - 1) / 2) * (unit + 0.08), 0, 0.75)
      holder.add(piece)
      return piece
    })
    return { holder, pieces }
  }
  const own = pile(t - 1, stained(p, 'source', 'stone', 0.1), 7)
  const rest = pile(j - t, p.soft('stone'), 11)
  right.add(own.holder)
  left.add(rest.holder)
  return {
    group,
    seconds: 4.2,
    parts: [[u.face], [c.face], [link], [own.holder], [rest.holder]],
    told: () => true,
    pose(time, theme) {
      rest.pieces.forEach((piece) => { piece.position.y = (1 - settle(phase(time, 0, 0.22))) * 0.8 })
      const on = settle(phase(time, 0.2, 0.52))
      link.position.set((gap[0] + gap[1]) / 2 - (1 - on) * 1.4, -0.3 + (1 - on) * 1.6, 0)
      link.rotation.z = (1 - on) * 0.3
      shine([span], theme.chosen, bump(phase(time, 0.44, 0.66)) * 0.5)
      own.pieces.forEach((piece, k) => {
        const slide = easeInOut(phase(time, 0.56 + k * 0.14, 0.82 + k * 0.14))
        piece.visible = slide > 0.01
        piece.position.x = (k - (t - 2) / 2) * (unit + 0.08) - (1 - slide) * 2.4
        piece.position.y = bump(slide) * 0.4
      })
    },
  }
}

/* ---------- 虛根把三棵樹接成一棵 ---------- */

function forest(p: HeroPalette): Hero {
  const { forest: parent } = DATA
  const group = new Group()
  const xs = [-2.6, 0.2, 2.6]
  const spots = [v(xs[0], 1.9), v(xs[1], 1.9), v(xs[2], 1.9), v(xs[0] - 0.8, 0.3), v(xs[0] + 0.8, 0.3), v(xs[2], 0.3)]
  const plant = grove(p, parent, { at: spots, radius: 0.5, thick: 0.13, tone: (id) => (parent[id] < 0 ? p.bold() : p.pale()) })
  group.add(plant.group)
  xs.forEach((x, i) => {
    const slab = rostrum(p, [1.5, 0.8, 0.8][i], 0.36, i + 3)
    slab.scale.z = 0.7
    slab.position.set(x, -0.5, 0)
    group.add(slab)
  })
  // 中間那棵只有一個點，用石柱撐到同樣的高度。
  const post = pedestal(p, p.soft('stone'), 1.86, 0.5, 5)
  post.position.set(xs[1], -0.5, 0)
  group.add(post)
  const crown = new Group()
  const face = medal(p, 0.58, stained(p, 'current', 'paper', 0.1))
  crown.add(face, wreath(p, 0.68))
  crown.position.set(0, 4.1, 0)
  group.add(crown)
  const roots = parent.flatMap((up, id) => (up < 0 ? [id] : []))
  const links = roots.map((id) => {
    const link = chain(p, v(spots[id].x * 0.14, 3.6), spots[id].clone().add(v(0, 0.58)), 0.12)
    group.add(link.group)
    return link
  })
  return {
    group,
    seconds: 4,
    parts: [...plant.medals.map((piece) => [piece]), [crown]],
    told: () => true,
    pose(u, theme) {
      plant.grow(phase(u, 0, 0.4))
      const on = settle(phase(u, 0.3, 0.55))
      crown.position.y = 4.1 + (1 - on) * 1
      crown.scale.setScalar(0.7 + 0.3 * on)
      links.forEach((link, i) => link.grow(phase(u, 0.5 + i * 0.1, 0.76 + i * 0.1)))
      shine(roots.map((id) => plant.medals[id]), theme.accent, bump(phase(u, 0.74, 1)) * 0.4)
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.12, yaw: -0.22 }],
  tables: [tables, { pitch: 0.5, yaw: -0.12, room: [34, 14, 32, 14] }],
  bridge: [bridge, { pitch: 0.34, yaw: -0.12, room: [34, 14, 34, 14] }],
  forest: [forest, { pitch: 0.14, yaw: 0.08, room: [36, 14, 12, 14] }],
})
