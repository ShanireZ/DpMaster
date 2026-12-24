import { BoxGeometry, CatmullRomCurve3, CylinderGeometry, Group, Mesh, MeshBasicMaterial, QuadraticBezierCurve3, TorusGeometry, Vector3 } from 'three'
import type { MeshLambertMaterial } from 'three'
import { areCompatibleKingRows, legalKingRows } from '../../../algorithms/bitmask-board/internal.ts'
import { solveZeroOneKnapsack } from '../../../algorithms/knapsack/index.ts'
import { solveStoneMerge } from '../../../algorithms/stone-merge/index.ts'
import { buildRerootTree } from '../../../algorithms/reroot/index.ts'
import { buildRootedTree, layoutRootedTree } from '../../../algorithms/tree-dp/index.ts'
import { jumpChain, matrixProduct, mergeOrder } from '../heroModels.ts'
import { clamp, easeInOut, easeOut, facet, lerp, loft, pebble, phase, Rod, tileGeometry } from '../kit.ts'
import type { SceneFactory } from '../kit.ts'
import type { StagePart } from '../stageTypes.ts'
import { gemGeometry, glow, hero, Spark, Stem, treeSpots } from './hero.ts'
import type { Hero, HeroPalette } from './hero.ts'
import { itemGeometry } from './pieces.ts'

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z)
/** 第 i 段（共 n 段）自己的 0..1，結尾留一小段靜止。 */
const turn = (u: number, i: number, n: number, rest = 0.06) => phase(u, (i / n) * (1 - rest), ((i + 1) / n) * (1 - rest))

/* ---------- A 背包：秤重、取或不取、容量環填滿 ---------- */

function knapsack(p: HeroPalette): Hero {
  const items = [{ w: 2, v: 3 }, { w: 3, v: 4 }, { w: 4, v: 5 }]
  const capacity = 5
  const best = solveZeroOneKnapsack(items, capacity).value
  const taken = subsetWorth(items, capacity, best)
  const group = new Group()
  const bag = new Group()
  const cloth = p.pale()
  const side = p.bold()
  const leather = p.deep()
  const dark = p.shade()
  const add = (mesh: Mesh, x: number, y: number, z: number, parent: Group = bag) => {
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const quarter = Math.PI / 4
  add(p.carve(facet(loft([[0, 1.34, 0.98], [0.14, 1.5, 1.1], [1.2, 1.56, 1.16], [2.15, 1.42, 1.02], [2.5, 1.28, 0.9]], 8, Math.PI / 8), 5, 0.09, 0.22), cloth), 0, 0, 0)
  add(p.carve(facet(loft([[2.38, 1.1, 0.74], [2.515, 1.13, 0.77]], 8, Math.PI / 8), 6), dark), 0, 0, 0)
  for (const x of [-1, 1]) {
    add(p.carve(facet(loft([[0, 0.3, 0.62], [0.12, 0.36, 0.72], [0.9, 0.34, 0.68], [1.05, 0.24, 0.52]], 6), 8 + x, 0.05, 0.24), side), x * 1.36, 0.12, 0)
  }
  // 前袋
  add(p.carve(facet(loft([[0, 1.02, 0.3], [0.1, 1.12, 0.42], [0.74, 1.1, 0.4], [0.86, 1, 0.3]], 4, quarter), 12, 0.04, 0.24), side), 0, 0.18, 0.96)
  add(p.carve(facet(new BoxGeometry(1.64, 0.3, 0.72, 3, 1, 1), 13, 0.05), cloth), 0, 1.06, 1)
  // 背帶與提把
  for (const x of [-0.62, 0.62]) {
    const strap = new CatmullRomCurve3([v(x, 2.4, -0.82), v(x * 1.1, 2.2, -1.3), v(x * 1.25, 1.2, -1.42), v(x * 1.3, 0.35, -1.1), v(x * 1.2, 0.1, -0.86)])
    const mesh = new Stem(strap, 0.13, side, 9, 4, 7)
    bag.add(mesh)
  }
  add(p.carve(facet(new TorusGeometry(0.34, 0.075, 5, 9, Math.PI), 10), leather), 0, 2.52, -0.62)
  // 掀蓋：以後緣為軸
  const lid = new Group()
  lid.position.set(0, 2.5, -0.8)
  add(p.carve(facet(new BoxGeometry(2.5, 0.16, 1.86, 5, 1, 4), 14, 0.12, 0.2), cloth), 0, 0.06, 0.92, lid)
  add(p.carve(facet(new BoxGeometry(2.46, 0.86, 0.14, 5, 2, 1), 15, 0.09, 0.2), cloth), 0, -0.33, 1.86, lid)
  for (const x of [-0.66, 0.66]) {
    add(p.carve(facet(new BoxGeometry(0.2, 1.18, 0.07), 16), leather), x, -0.5, 1.98, lid)
    add(p.carve(facet(new BoxGeometry(0.34, 0.26, 0.08), 17), side), x, -0.62, 2.03, lid)
  }
  bag.add(lid)
  bag.position.set(0.5, 0, 0)
  bag.rotation.y = -0.42

  const plate = p.carve(facet(new CylinderGeometry(0.62, 0.7, 0.14, 8), 18), leather)
  plate.position.set(-1.75, 0.3, 1.7)
  const foot = p.carve(facet(new CylinderGeometry(0.12, 0.34, 0.26, 6), 19), dark)
  foot.position.set(-1.75, 0.12, 1.7)
  const track = new Mesh(new TorusGeometry(2.35, 0.022, 4, 80), new MeshBasicMaterial({ transparent: true, opacity: 0.3 }))
  const ring = new Mesh(new TorusGeometry(2.35, 0.055, 6, 80), new MeshBasicMaterial())
  for (const mesh of [track, ring]) {
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(0.5, 0.04, 0)
  }
  const goods = items.map((_, i) => p.carve(itemGeometry(i, 0.3), [p.bold(), p.soft(), p.pale()][i]))
  const shelf = items.map((_, i) => v(-3.05 + i * 0.2, 0.34, -0.6 + i * 1.15))
  group.add(bag, plate, foot, track, ring, ...goods)
  const scale = v(-1.75, 0.68, 1.7)
  const mouth = v(0.5, 2.5, 0.1)
  const at = v(0, 0)

  return {
    group,
    seconds: 7.5,
    size: { width: 7.2, height: 6.1, y: 1.85 },
    pose(u, theme) {
      track.material.color.copy(theme.accent)
      ring.material.color.copy(theme.accent)
      let used = 0
      let open = 0
      let press = 0
      goods.forEach((mesh, i) => {
        const t = turn(u, i, items.length, 0.12)
        const hop = easeInOut(phase(t, 0, 0.3))
        const go = easeInOut(phase(t, 0.5, 0.92))
        at.lerpVectors(shelf[i], scale, hop)
        at.y += Math.sin(Math.PI * hop) * 0.5
        press = Math.max(press, hop * (1 - go))
        if (taken.has(i)) {
          at.lerp(mouth, go)
          at.y += Math.sin(Math.PI * go) * 1.9
          at.y -= phase(go, 0.9, 1) * 0.8
          open = Math.max(open, phase(t, 0.38, 0.55) * (1 - phase(t, 0.94, 1)))
          used += items[i].w * phase(t, 0.8, 1)
        } else {
          at.lerp(shelf[i], go)
          at.y += Math.sin(Math.PI * go) * 0.6
        }
        mesh.position.copy(at)
        mesh.rotation.y = (hop + go) * Math.PI
        mesh.visible = !(taken.has(i) && go >= 1)
      })
      plate.position.y = 0.3 - press * 0.07
      lid.rotation.x = -open * 1.2
      ring.geometry.setDrawRange(0, Math.round((used / capacity) * 80) * 36)
    },
  }
}

/** 物品只有三件：直接枚舉出價值等於最優值的那個子集。 */
function subsetWorth(items: { w: number; v: number }[], capacity: number, best: number): Set<number> {
  for (let mask = 0; mask < 1 << items.length; mask++) {
    const picked = items.map((_, i) => i).filter((i) => (mask >> i) & 1)
    const total = (key: 'w' | 'v') => picked.reduce((sum, i) => sum + items[i][key], 0)
    if (total('w') <= capacity && total('v') === best) return new Set(picked)
  }
  return new Set()
}

/* ---------- B 線性：值沿鏈往後走，在更早的幾節裡選一個 ---------- */

function linear(p: HeroPalette): Hero {
  // 有負值，才看得到「跳過中間、從更早的一節接過來」。
  const values = [3, -2, 4, -3, -1, 5, 2]
  const chain = jumpChain(values)
  const group = new Group()
  const beam = p.soft()
  const gap = 1.08
  const spots = values.map((_, i) => v((i - 3) * gap, 0.95 - i * 0.05))
  const gems = values.map((value, i) => {
    const mesh = p.carve(gemGeometry(0.33 + value * 0.018, i + 2), p.pale())
    mesh.position.copy(spots[i])
    const stand = p.carve(facet(loft([[0, 0.24, 0.24], [0.42, 0.06, 0.06]], 5), i + 20), beam)
    stand.position.set(spots[i].x, 0.12 - i * 0.05, 0)
    group.add(mesh, stand)
    return mesh
  })
  const bar = p.carve(facet(new BoxGeometry(7.9, 0.26, 0.5, 9, 1, 1), 4, 0.12, 0.24), p.pale())
  bar.position.y = -0.18
  bar.rotation.z = -0.046
  const rod = new Rod(p.bold(), 0.045, 6)
  rod.place(v(-3.75, 0.975), v(3.85, 0.76))
  const tip = p.carve(facet(new CylinderGeometry(0, 0.15, 0.36, 6), 3), p.bold())
  tip.position.set(4, 0.752, 0)
  tip.rotation.z = -Math.PI / 2 - 0.046
  group.add(bar, rod, tip)

  const spark = new Spark(0.11)
  group.add(spark)
  const links: { arc: Stem; from: number; to: number; chosen: boolean }[] = []
  const quiet = p.pale()
  const lively = p.bold()
  values.forEach((_, to) => {
    for (let from = Math.max(0, to - 3); from < to; from++) {
      const a = spots[from].clone().setY(spots[from].y + 0.46)
      const b = spots[to].clone().setY(spots[to].y + 0.46)
      const mid = a.clone().add(b).multiplyScalar(0.5)
      mid.y += 0.45 + (to - from) * 0.72
      const chosen = chain.from[to] === from
      const arc = new Stem(new QuadraticBezierCurve3(a, mid, b), chosen ? 0.055 : 0.036, chosen ? lively : quiet, 16, 5)
      links.push({ arc, from, to, chosen })
      group.add(arc)
    }
  })
  const onPath = new Set(chain.path)

  return {
    group,
    seconds: 6.5,
    size: { width: 9.4, height: 4.9, y: 0.95 },
    pose(u, theme) {
      const steps = values.length - 1
      spark.visible = false
      for (const link of links) {
        const t = turn(u, link.to - 1, steps, 0.14)
        const back = u > 0.9 && link.chosen && onPath.has(link.to) ? 1 : 0
        const grown = easeOut(phase(t, 0, 0.55))
        const fades = link.chosen ? (onPath.has(link.to) ? 1 : 1 - phase(u, 0.88, 0.96)) : 1 - phase(t, 0.7, 1)
        link.arc.grow(Math.max(grown * (fades > 0 ? 1 : 0), back))
        link.arc.scale.y = Math.max(0.001, fades)
        link.arc.position.y = (1 - fades) * 1.2
        if (link.chosen && t > 0 && t < 1) {
          spark.ride(gems[link.from].position, gems[link.to].position, phase(t, 0.15, 0.8), theme.accent, 0.6 + (link.to - link.from) * 0.4)
        }
      }
      gems.forEach((gem, i) => {
        const arrived = i === 0 ? 1 : phase(turn(u, i - 1, steps, 0.14), 0.7, 1)
        const last = phase(u, 0.88, 0.98)
        const bright = onPath.has(i) ? Math.max(arrived * (1 - phase(turn(u, i, steps, 0.14), 0.7, 1)), last) : arrived * (1 - arrived)
        glow(gem, theme.accent, bright * 0.6)
        gem.scale.setScalar(1 + bright * 0.16)
      })
    },
  }
}

/* ---------- C 區間：相鄰小拱在分割點接成更寬的拱 ---------- */

function interval(p: HeroPalette): Hero {
  const stones = [7, 6, 5, 4, 8]
  const { splits } = solveStoneMerge(stones)
  const merges = mergeOrder((left, right) => splits[left][right], stones.length)
  const group = new Group()
  const gap = 1.5
  const x = (i: number) => (i - (stones.length - 1) / 2) * gap
  const base = p.carve(facet(new BoxGeometry(8, 0.42, 1.15, 12, 1, 2), 3, 0.17, 0.26), p.bold())
  base.position.y = -0.2
  group.add(base)
  const pillars = stones.map((size, i) => {
    const high = 0.5 + size * 0.075
    const pillar = p.carve(facet(loft([[0, 0.32, 0.32], [high * 0.62, 0.22, 0.22], [high, 0.001, 0.001]], 6), i + 6, 0.02, 0.26), p.soft())
    pillar.position.set(x(i), 0, 0)
    group.add(pillar)
    return high
  })
  const wide = p.bold()
  const arches = merges.map(({ left, split, right }, i) => {
    const span = right - left
    const high = 0.75 + span * 0.78
    // 頂點落在分割點正上方：左半由左段長出，右半由右段長出。
    const peak = v((x(split) + x(split + 1)) / 2, high + 0.4, 0)
    const foot = (index: number, inward: number) => v(x(index) + inward, pillars[index] * 0.55, 0)
    const a = foot(left, -0.02)
    const b = foot(right, 0.02)
    const half = (from: Vector3) => new CatmullRomCurve3([
      from,
      v(lerp(from.x, peak.x, 0.14), lerp(from.y, peak.y, 0.52)),
      v(lerp(from.x, peak.x, 0.5), lerp(from.y, peak.y, 0.88)),
      peak,
    ])
    const thick = 0.1 + span * 0.022
    const halves = [new Stem(half(a), thick, wide, 11, 6, i * 2 + 1), new Stem(half(b), thick, wide, 11, 6, i * 2 + 2)]
    const key = p.carve(gemGeometry(0.17 + span * 0.02, i + 3, 1.1), p.pale())
    key.position.copy(peak)
    group.add(...halves, key)
    return { halves, key }
  })

  return {
    group,
    seconds: 6,
    size: { width: 8.6, height: 5.4, y: 1.75 },
    pose(u, theme) {
      arches.forEach(({ halves, key }, i) => {
        const t = turn(u, i, arches.length, 0.08)
        for (const half of halves) half.grow(easeInOut(phase(t, 0, 0.72)))
        const met = easeOut(phase(t, 0.68, 1))
        key.visible = met > 0
        key.scale.setScalar(Math.max(0.001, met + Math.sin(Math.PI * met) * 0.5))
        glow(key, theme.accent, Math.sin(Math.PI * met) * 0.8)
      })
    },
  }
}

/* ---------- D 矩陣：兩塊板合攏，乘積逐格升起 ---------- */

function matrix(p: HeroPalette): Hero {
  const a = [[1, 2, 0], [0, 1, 3], [2, 1, 1]]
  const b = [[2, 1, 0], [1, 0, 2], [0, 3, 1]]
  const product = matrixProduct(a, b)
  const top = Math.max(...product.flat())
  const group = new Group()
  const frame = p.deep()
  const unit = 0.82
  const plateOf = (cells: number[][], face: MeshLambertMaterial) => {
    const plate = new Group()
    const back = p.carve(facet(new BoxGeometry(unit * 3 + 0.24, 0.14, unit * 3 + 0.24), 4), frame)
    plate.add(back)
    const blocks = cells.map((row, r) => row.map((value, c) => {
      const tile = p.carve(facet(tileGeometry(unit - 0.08, 0.14 + value * 0.13, unit - 0.08, 0.06), r * 3 + c + 2, 0, 0.2), face)
      tile.position.set((c - 1) * unit, 0.12 + value * 0.065, (r - 1) * unit)
      plate.add(tile)
      return tile
    }))
    return { plate, blocks }
  }
  const left = plateOf(a, p.soft())
  const right = plateOf(b, p.bold())
  const hinge = 1.36
  // 兩塊板各自繞中央的軸轉；板心離軸 hinge。
  const arms = [new Group(), new Group()]
  left.plate.position.x = -hinge - 0.1
  right.plate.position.x = hinge + 0.1
  arms[0].add(left.plate)
  arms[1].add(right.plate)
  arms.forEach((arm) => {
    arm.position.y = 1.5
    group.add(arm)
  })
  for (const z of [-1.2, 1.2]) {
    const boss = p.carve(facet(new CylinderGeometry(0.2, 0.2, 0.34, 8).rotateX(Math.PI / 2), 5), p.pale())
    boss.position.set(0, 1.5, z)
    group.add(boss)
  }
  const spine = new Rod(frame, 0.09, 6)
  spine.place(v(0, 1.5, -1.3), v(0, 1.5, 1.3))
  const stand = p.carve(facet(loft([[0, 1.7, 1.3], [0.16, 1.55, 1.2], [0.3, 0.5, 0.5], [1.44, 0.16, 0.3]], 7), 9, 0.06, 0.26), p.shade())
  stand.position.set(0, 0, -0.6)
  group.add(spine, stand)
  const out = plateOf(product.map((row) => row.map(() => 0)), p.pale())
  out.plate.position.set(0, 0.34, 2.35)
  group.add(out.plate)
  const cells = product.flat()
  const blocks = out.blocks.flat()

  return {
    group,
    seconds: 5.6,
    size: { width: 7, height: 7.3, y: 1.35 },
    pose(u, theme) {
      const shut = easeInOut(phase(u, 0.02, 0.3)) * (1 - easeInOut(phase(u, 0.7, 0.98)))
      const angle = lerp(0.62, 1.38, shut)
      arms[0].rotation.z = -angle
      arms[1].rotation.z = angle
      cells.forEach((value, i) => {
        const t = easeOut(phase(u, 0.28 + i * 0.045, 0.42 + i * 0.045))
        const block = blocks[i]
        const grow = 1 + (value / top) * 3.4 * t
        block.scale.y = grow
        block.position.y = 0.07 + 0.07 * grow
        glow(block, theme.accent, Math.sin(Math.PI * t) * 0.7)
      })
      // 正在相乘的那一行與那一列一起亮。
      const step = Math.floor((u - 0.28) / 0.045)
      const live = step >= 0 && step < 9
      left.blocks.forEach((row, r) => row.forEach((tile) => {
        tile.scale.y = live && r === Math.floor(step / 3) ? 1.25 : 1
      }))
      right.blocks.forEach((row) => row.forEach((tile, c) => {
        tile.scale.y = live && c === step % 3 ? 1.25 : 1
      }))
    },
  }
}

/* ---------- E 換根：根移到相鄰節點，整棵樹重新懸掛 ---------- */

function reroot(p: HeroPalette): Hero {
  const edges = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [4, 7]].map(([a, b]) => ({ u: a, v: b }))
  const count = 8
  const roots = [0, 1, 4]
  const poses = roots.map((root) => {
    const { parent } = buildRerootTree(count, edges, root)
    const tree = layoutRootedTree(buildRootedTree(parent, parent.map(() => 1)))
    const spots = treeSpots(tree, 5.8, 1.02, 0.42)
    const lift = 5.35 - spots[root].y
    return spots.map((spot) => spot.setY(spot.y + lift))
  })
  const group = new Group()
  const plinth = [
    p.carve(facet(loft([[0, 2.2, 1.7], [0.24, 2, 1.55]], 10), 3, 0.05, 0.26), p.deep()),
    p.carve(facet(loft([[0.22, 1.4, 1.1], [0.42, 1.28, 1]], 10), 4, 0.04, 0.24), p.bold()),
  ]
  group.add(...plinth)
  const gems = Array.from({ length: count }, (_, id) => {
    const mesh = p.carve(gemGeometry(0.34, id + 2, 1.2), id % 2 === 0 ? p.bold() : p.soft())
    group.add(mesh)
    return mesh
  })
  const branch = p.pale()
  const rods = edges.map(() => {
    const rod = new Rod(branch, 0.07, 6)
    group.add(rod)
    return rod
  })
  const crown = new Mesh(new TorusGeometry(0.72, 0.05, 6, 40), new MeshBasicMaterial())
  crown.rotation.x = Math.PI / 2 - 0.2
  const spark = new Spark(0.13)
  group.add(crown, spark)
  const at = v(0, 0)

  return {
    group,
    seconds: 6,
    size: { width: 7.2, height: 6.9, y: 2.95 },
    pose(u, theme) {
      const moves = roots.length - 1
      const index = Math.min(moves - 1, Math.floor(u * moves))
      const t = u >= 1 ? 1 : u * moves - index
      const hang = easeInOut(phase(t, 0.34, 0.9))
      gems.forEach((gem, id) => gem.position.lerpVectors(poses[index][id], poses[index + 1][id], hang))
      edges.forEach(({ u: a, v: b }, i) => rods[i].place(gems[a].position, gems[b].position))
      const pass = easeInOut(phase(t, 0.08, 0.36))
      const from = gems[roots[index]]
      const to = gems[roots[index + 1]]
      crown.position.copy(at.lerpVectors(from.position, to.position, pass))
      crown.material.color.copy(theme.gold)
      spark.ride(from.position, to.position, pass, theme.gold, 0.2)
      gems.forEach((gem, id) => {
        const share = id === roots[index + 1] ? pass : id === roots[index] ? 1 - pass : 0
        gem.scale.setScalar(1 + share * 0.42)
        glow(gem, theme.accent, share * 0.4)
      })
    },
  }
}

/* ---------- F 樹形：葉子把光往上送，每個父親只留最好的 ---------- */

function treeDp(p: HeroPalette): Hero {
  const parent = [-1, 0, 0, 0, 1, 1, 2, 2, 3, 3]
  const worth = [2, 1, 2, 1, 5, 3, 2, 4, 3, 6]
  const spots = [
    v(0, 4.35), v(-2, 2.75, 0.3), v(0, 2.4, 0.95), v(2, 2.75, 0.3),
    v(-2.95, 1.35, 0.2), v(-1.6, 1.15, 0.9), v(-0.62, 0.95, 1.55), v(0.66, 0.95, 1.55), v(1.6, 1.15, 0.9), v(2.95, 1.35, 0.2),
  ]
  const kids = (id: number) => parent.flatMap((up, child) => (up === id ? [child] : []))
  const total: number[] = [...worth]
  const keep: number[] = parent.map(() => -1)
  for (let id = parent.length - 1; id >= 0; id--) {
    for (const child of kids(id)) if (keep[id] < 0 || total[child] > total[keep[id]]) keep[id] = child
    if (keep[id] >= 0) total[id] += total[keep[id]]
  }
  const group = new Group()
  const bark = p.bold()
  const trunk = p.carve(facet(loft([[0, 1.05, 0.95], [0.3, 0.72, 0.66], [1.5, 0.42, 0.4], [2.6, 0.36, 0.34], [4, 0.2, 0.2]], 8), 5, 0.1, 0.26), bark)
  group.add(trunk)
  const bowls = spots.map((spot, id) => {
    const size = id === 0 ? 0.72 : id < 4 ? 0.52 : 0.36
    const bowl = p.carve(facet(loft([[-0.62 * size, 0.42 * size, 0.42 * size], [0, size, size], [0.02, size * 0.82, size * 0.82], [-0.22 * size, size * 0.6, size * 0.6]], 9), id + 3, 0.02, 0.26), p.soft())
    bowl.position.copy(spot)
    const light = p.carve(pebble(size * 0.66, id + 9), p.pale())
    light.position.copy(spot).setY(spot.y + size * 0.12)
    group.add(bowl, light)
    return { light, size, bowl }
  })
  const quiet = p.deep()
  const limbs = parent.flatMap((up, id) => {
    if (up < 0) return []
    const a = spots[id].clone().setY(spots[id].y - bowls[id].size * 0.5)
    const b = up === 0 ? v(spots[id].x * 0.1, 3.5, 0.15) : spots[up].clone().setY(spots[up].y - bowls[up].size * 0.5)
    const knee = v(lerp(a.x, b.x, 0.35), Math.min(a.y, b.y) - 0.12, lerp(a.z, b.z, 0.35))
    const kept = keep[up] === id
    const limb = new Stem(new QuadraticBezierCurve3(a, knee, b), id < 4 ? 0.16 : 0.09, kept ? p.bold() : quiet, 10, 6, id)
    const spark = new Spark(0.13)
    group.add(limb, spark)
    return [{ limb, spark, id, up, kept }]
  })
  const stageOf = (id: number) => (id < 4 ? 1 : 0)
  const scale = (value: number) => 0.55 + (value / total[0]) * 0.75

  return {
    group,
    seconds: 5,
    size: { width: 7.8, height: 6, y: 2.4 },
    pose(u, theme) {
      for (const { limb, spark, id, up, kept } of limbs) {
        const t = turn(u, stageOf(id), 2, 0.16)
        const rise = easeInOut(phase(t, 0.05 + (id % 3) * 0.05, 0.62 + (id % 3) * 0.05))
        spark.ride(spots[id], spots[up], rise, kept ? theme.gold : theme.source, 0.25)
        glow(limb, theme.accent, kept ? phase(t, 0.7, 1) * 0.42 : 0)
      }
      bowls.forEach(({ light, bowl }, id) => {
        const inner = keep[id] >= 0
        const t = inner ? phase(turn(u, stageOf(keep[id]), 2, 0.16), 0.66, 1) : 1
        light.scale.setScalar(scale(inner ? lerp(worth[id], total[id], easeOut(t)) : worth[id]))
        glow(light, theme.accent, inner ? t * 0.45 : 0.2)
        bowl.scale.setScalar(1 + (inner ? Math.sin(Math.PI * t) * 0.08 : 0))
      })
    },
  }
}

/* ---------- G 狀壓：位元翻動，只有合法的相鄰狀態才會連上 ---------- */

function bitmask(p: HeroPalette): Hero {
  const size = 4
  const rows = 3
  const legal = legalKingRows(size).filter((mask) => mask > 0)
  // 每行依序試合法擺法，直到與上一行相容。
  const tries: { mask: number; ok: boolean }[][] = []
  let above = 0
  for (let row = 0; row < rows; row++) {
    const attempts: { mask: number; ok: boolean }[] = []
    for (const mask of row % 2 === 0 ? legal : legal.toReversed()) {
      const ok = areCompatibleKingRows(mask, above)
      attempts.push({ mask, ok })
      if (ok) break
      if (attempts.length === 2) {
        attempts.push({ mask: legal.find((candidate) => areCompatibleKingRows(candidate, above)) ?? 0, ok: true })
        break
      }
    }
    above = attempts.at(-1)!.mask
    tries.push(attempts)
  }
  const group = new Group()
  const ground = p.carve(facet(loft([[0, 3.1, 2.5], [0.3, 2.8, 2.2], [0.42, 2.5, 1.95]], 9), 4, 0.16, 0.28), p.deep())
  group.add(ground)
  const wire = p.shade()
  const spot = (row: number, c: number) => v((c - 1.5) * 1.18, 3.75 - row * 1.15, -1.1 + row * 1.05)
  const gems = Array.from({ length: rows }, (_, row) => Array.from({ length: size }, (_, c) => {
    const material = p.soft()
    const gem = p.carve(gemGeometry(0.36, row * 4 + c + 2, 1.2), material)
    gem.position.copy(spot(row, c))
    const post = new Rod(wire, 0.024, 5)
    post.place(v(gem.position.x, 0.3, gem.position.z), gem.position)
    group.add(gem, post)
    return gem
  }))
  const chosen = p.pale()
  const bridges = Array.from({ length: rows - 1 }, (_, row) => {
    const from = tries[row].at(-1)!.mask
    const to = tries[row + 1].at(-1)!.mask
    const bits = (mask: number) => Array.from({ length: size }, (_, c) => c).filter((c) => (mask >> c) & 1)
    return bits(from).flatMap((a) => bits(to).map((b) => {
      const rod = new Rod(chosen, 0.05, 6)
      group.add(rod)
      return { rod, a: spot(row, a), b: spot(row + 1, b) }
    }))
  })
  const total = tries.reduce((sum, attempts) => sum + attempts.length, 0)

  return {
    group,
    seconds: 6.5,
    size: { width: 7.2, height: 6.5, y: 2 },
    pose(u, theme) {
      let step = 0
      tries.forEach((attempts, row) => {
        const lit = new Array<number>(size).fill(0)
        let wrong = 0
        attempts.forEach((attempt, i) => {
          const t = turn(u, step++, total, 0.1)
          const last = i === attempts.length - 1
          const on = easeOut(phase(t, 0, 0.35)) * (last ? 1 : 1 - phase(t, 0.82, 1))
          for (let c = 0; c < size; c++) if ((attempt.mask >> c) & 1) lit[c] = Math.max(lit[c], on)
          if (!attempt.ok) wrong = Math.max(wrong, phase(t, 0.35, 0.5) * (1 - phase(t, 0.82, 1)))
          if (last && row > 0) {
            for (const { rod, a, b } of bridges[row - 1]) rod.place(a, b, easeInOut(phase(t, 0.4, 0.9)))
          }
        })
        gems[row].forEach((gem, c) => {
          gem.scale.setScalar(0.68 + lit[c] * 0.5)
          gem.rotation.y = lit[c] * Math.PI
          glow(gem, wrong > 0 ? theme.invalid : theme.accent, lit[c] * clamp(0.5 + wrong * 0.4))
        })
      })
    },
  }
}

export const FAMILY_SCENES: Record<StagePart, SceneFactory<null>> = {
  a: hero(knapsack, { pitch: 0.24, yaw: 0.1 }),
  b: hero(linear, { pitch: 0.2, yaw: 0.16, floor: -0.6 }),
  c: hero(interval, { pitch: 0.22, yaw: 0.16, floor: -0.42 }),
  d: hero(matrix, { pitch: 0.42, yaw: 0.26 }),
  e: hero(reroot, { pitch: 0.2 }),
  f: hero(treeDp, { pitch: 0.24 }),
  g: hero(bitmask, { pitch: 0.24, yaw: 0.2 }),
}
