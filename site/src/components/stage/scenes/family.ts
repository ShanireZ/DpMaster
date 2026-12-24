import { BoxGeometry, CubicBezierCurve3, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, TorusGeometry, Vector3 } from 'three'
import type { Object3D } from 'three'
import type { Craft } from '../craft.ts'
import { solveStoneMerge } from '../../../algorithms/stone-merge/index.ts'
import { buildRerootTree } from '../../../algorithms/reroot/index.ts'
import { buildRootedTree, layoutRootedTree } from '../../../algorithms/tree-dp/index.ts'
import { jumpChain, matrixProduct, mergeOrder } from '../heroModels.ts'
import { bestBranch, bitmaskTries, FAMILY_NODES, SPEC, takenItems } from '../heroNodes.ts'
import { clamp, easeInOut, easeOut, facet, lerp, loft, phase, Rod, tileGeometry } from '../kit.ts'
import type { SceneFactory } from '../kit.ts'
import type { HeroProps, StagePart } from '../stageTypes.ts'
import { bough, bowlGeometry, collarGeometry, Limb, masonry, rimGeometry, roots } from './flora.ts'
import type { LimbShape } from './flora.ts'
import { crystalGeometry, gemGeometry, jewelGeometry } from './gems.ts'
import { satchel } from './satchel.ts'
import { arcade, brassFrame, feet, pedestal, plinth } from './joinery.ts'
import { glow, hero, Spark, treeSpots } from './hero.ts'
import type { Hero, HeroPalette } from './hero.ts'

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z)
/** 第 i 段（共 n 段）自己的 0..1，結尾留一小段靜止。 */
const turn = (u: number, i: number, n: number, rest = 0.06) => phase(u, (i / n) * (1 - rest), ((i + 1) / n) * (1 - rest))

/* ---------- A 背包：秤重、取或不取、容量環填滿 ---------- */

function knapsack(p: HeroPalette): Hero {
  const { items, capacity } = SPEC.knapsack
  const taken = takenItems(items, capacity)
  const group = new Group()
  const { bag, open: unfold } = satchel(p, { cloth: p.pale(), side: p.bold(), leather: p.deep(), dark: p.shade(), roll: p.soft() })
  const brass = p.brass()
  const add = <T extends Object3D>(mesh: T, x: number, y: number, z: number, parent: Group = group): T => {
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  bag.position.set(0.5, 0, 0)
  bag.rotation.y = -0.42

  // 秤：石座、銅柱、有刻度的盤。
  const scaleAt = v(-1.95, 0, 1.75)
  const plate = new Group()
  add(p.carve(facet(loft([[0, 0.5, 0.5], [0.06, 0.72, 0.72], [0.13, 0.76, 0.76], [0.15, 0.68, 0.68], [0.11, 0.62, 0.62]], 14), 18, 0, 0.12), brass), 0, 0, 0, plate)
  add(p.carve(facet(new CylinderGeometry(0.09, 0.11, 0.34, 8), 19), brass), 0, -0.16, 0, plate)
  plate.position.copy(scaleAt).setY(0.4)
  const foot = p.carve(facet(loft([[0, 0.52, 0.52], [0.1, 0.52, 0.52], [0.18, 0.42, 0.42], [0.26, 0.2, 0.2]], 9), 20, 0.02, 0.3), p.shade('stone'))
  foot.position.copy(scaleAt)
  const track = new Mesh(new TorusGeometry(2.5, 0.022, 4, 96), new MeshBasicMaterial({ transparent: true, opacity: 0.3, toneMapped: false }))
  const ring = new Mesh(new TorusGeometry(2.5, 0.055, 6, 96), new MeshBasicMaterial({ toneMapped: false }))
  for (const mesh of [track, ring]) {
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(0.5, 0.05, 0)
  }
  // 容量刻度：一格一顆銅釘，看得出環填到第幾格。
  const ticks = Array.from({ length: capacity }, (_, i) => {
    const angle = (i / capacity) * Math.PI * 2
    const tick = p.carve(facet(loft([[0, 0.13, 0.13], [0.09, 0.13, 0.13], [0.15, 0.07, 0.07]], 7), i, 0, 0.1), p.brass())
    tick.position.set(0.5 + Math.cos(angle) * 2.5, 0, -Math.sin(angle) * 2.5)
    return tick
  })
  const goods = items.map((_, i) => {
    const kind = i % 3
    if (kind === 1) return p.carve(crystalGeometry(0.36, i + 4, 1.3), p.crystal())
    if (kind === 2) return p.carve(facet(new IcosahedronGeometry(0.34, 1), i + 3, 0.09, 0.4), p.soft('stone'))
    const crate = p.carve(facet(new BoxGeometry(0.52, 0.5, 0.52), 2, 0.01), p.bold('bark'))
    for (const y of [-0.21, 0.21]) add(p.carve(facet(new BoxGeometry(0.57, 0.07, 0.57), 3), brass), 0, y, 0, crate as unknown as Group)
    return crate
  })
  const shelf = items.map((_, i) => v(-3.3 + i * 0.16, 0.36, -0.75 + i * 1.1))
  group.add(bag, plate, foot, track, ring, ...ticks, ...goods)
  const scale = scaleAt.clone().setY(0.86)
  // 取走的物品最後從袋口露出上半截：看得見它在包裡，也點得到。
  const packed = [...taken]
  const mouth = items.map((_, i) => v(0.5 + (packed.indexOf(i) - (packed.length - 1) / 2) * 0.9, 3.0, 0.1))
  const at = v(0, 0)

  return {
    group,
    seconds: 8,
    size: { width: 7.9, height: 6.5, y: 2.1 },
    parts: [...goods.map((mesh) => [mesh]), [bag], [ring, track, ...ticks]],
    pose(u, theme, drift) {
      track.material.color.copy(theme.accent)
      ring.material.color.copy(theme.accent)
      let used = 0
      const open = settle(phase(turn(u, 0, items.length, 0.1), 0.34, 0.66))
      let press = 0
      let swell = 0
      goods.forEach((mesh, i) => {
        const t = turn(u, i, items.length, 0.1)
        const hop = easeInOut(phase(t, 0, 0.3))
        const go = easeInOut(phase(t, 0.5, 0.92))
        at.lerpVectors(shelf[i], scale, hop)
        at.y += Math.sin(Math.PI * hop) * 0.6
        press = Math.max(press, hop * (1 - go))
        if (taken.has(i)) {
          at.lerp(mouth[i], go)
          at.y += Math.sin(Math.PI * go) * 1.7
          used += items[i].w * phase(t, 0.8, 1)
          swell = Math.max(swell, Math.sin(Math.PI * phase(t, 0.88, 1)))
          glow(mesh, theme.accent, 0.06 + phase(t, 0.86, 1) * 0.3)
        } else {
          at.lerp(shelf[i], go)
          at.y += Math.sin(Math.PI * go) * 0.6
          glow(mesh, theme.accent, 0)
        }
        mesh.position.copy(at)
        mesh.rotation.y = (hop + go) * Math.PI + i * 0.5
        mesh.rotation.z = Math.sin(Math.PI * go) * 0.35
      })
      plate.position.y = 0.42 - press * 0.09 + Math.sin(press * 14) * 0.008
      unfold(open, Math.sin(drift * 0.8) * 0.012)
      // 東西落進去的一刻，袋身微微一沉。
      bag.scale.set(0.94 + swell * 0.018, 1.22 - swell * 0.035, 0.94 + swell * 0.018)
      ring.geometry.setDrawRange(0, Math.round((used / capacity) * 96) * 36)
      ticks.forEach((tick, i) => glow(tick, theme.accent, used > i ? 0.5 : 0))
    },
  }
}

/* ---------- B 線性：值沿鏈往後走，在更早的幾節裡選一個 ---------- */

function linear(p: HeroPalette): Hero {
  const { values, reach } = SPEC.linear
  const chain = jumpChain(values, reach)
  const onPath = new Set(chain.path)
  const group = new Group()
  const brass = p.brass()
  const marble = p.pale('stone')
  const gap = 1.1
  const spots = values.map((_, i) => v((i - 3) * gap, 1.42 - i * 0.05))
  const stands: Group[] = []
  const claw = (scale: number) => {
    const setting = new Group()
    for (let k = 0; k < 6; k++) {
      const angle = (k / 6) * Math.PI * 2 + Math.PI / 6
      const prong = new Rod(brass, 0.02, 5)
      prong.place(v(Math.cos(angle) * 0.1, -0.5, Math.sin(angle) * 0.1), v(Math.cos(angle) * 0.37 * scale, -0.02, Math.sin(angle) * 0.37 * scale))
      setting.add(prong)
    }
    return setting
  }
  const gems = values.map((value, i) => {
    const mesh = p.carve(jewelGeometry(0.33 + value * 0.018, i + 2, 1.4), p.soft('crystal'))
    mesh.position.copy(spots[i])
    const stand = pedestal(p, marble, 0.62, 0.36, i + 20)
    stand.position.set(spots[i].x, 0.2 - i * 0.05, 0)
    // 六爪鑲座托住寶石的腰。
    const setting = claw(0.92 + value * 0.045)
    setting.position.y = spots[i].y - stand.position.y
    stand.add(setting)
    group.add(mesh, stand)
    stands.push(stand)
    return mesh
  })
  // 整條鏈架在連拱石樑上：一節一墩，節與節的間距就是拱的跨度。
  const beams = arcade(p, spots.map((spot) => spot.x), 0.98, 0.86, p.soft('stone'), p.pale('stone'))
  beams.position.y = 0.04
  beams.rotation.z = -0.046
  const rod = new Rod(brass, 0.036, 8)
  rod.place(v(-3.85, 1.46), v(3.85, 1.24))
  const tip = p.carve(facet(new CylinderGeometry(0, 0.14, 0.4, 8), 3), brass)
  tip.position.set(4.02, 1.232, 0)
  tip.rotation.z = -Math.PI / 2 - 0.046
  const knob = p.carve(facet(new IcosahedronGeometry(0.12, 1), 3), brass)
  knob.position.set(-3.9, 1.463, 0)
  group.add(beams, rod, tip, knob)

  const spark = new Spark(0.11)
  group.add(spark)
  const quiet = p.shade()
  const links = values.flatMap((_, to) => Array.from({ length: Math.min(to, reach) }, (_, k) => {
    const from = Math.max(0, to - reach) + k
    const a = spots[from].clone().setY(spots[from].y + 0.5)
    const b = spots[to].clone().setY(spots[to].y + 0.52)
    const lift = 0.55 + (to - from) * 0.78
    const chosen = chain.from[to] === from
    const path: LimbShape['path'] = [a, v(a.x + (b.x - a.x) * 0.12, a.y + lift * 1.1, 0), v(b.x - (b.x - a.x) * 0.12, b.y + lift * 1.1, 0), b]
    const arc = new Limb(chosen ? p.bold() : quiet, to * 7 + from, { segments: 18, sides: 6, rough: 0.12 })
    group.add(arc)
    const ferrules = (chosen && onPath.has(to) ? [a, b] : []).map((end) => {
      const ferrule = p.carve(collarGeometry(0.1, 0.16, to), brass)
      ferrule.position.copy(end).y += 0.02
      group.add(ferrule)
      return ferrule
    })
    return { arc, ferrules, way: new CubicBezierCurve3(...path), shape: { path, from: chosen ? 0.075 : 0.035, to: chosen ? 0.045 : 0.022 }, from, to, chosen }
  }))

  return {
    group,
    seconds: 7.5,
    size: { width: 9.4, height: 6.2, y: 1.15 },
    parts: gems.map((gem, i) => [gem, stands[i]]),
    pose(u, theme, drift) {
      const steps = values.length - 1
      spark.visible = false
      for (const link of links) {
        const t = turn(u, link.to - 1, steps, 0.14)
        const grown = easeInOut(phase(t, link.chosen ? 0.12 : 0, 0.55))
        const kept = link.chosen && onPath.has(link.to)
        // 沒被選的縮回自己的起點；不在最終路徑上的，等收尾時一起退場。
        const leave = kept ? 0 : link.chosen ? phase(u, 0.88, 0.96) : phase(t, 0.68, 1)
        link.arc.lay(link.shape, grown * (1 - easeInOut(leave)))
        link.ferrules.forEach((ferrule, end) => ferrule.scale.setScalar(Math.max(0.001, settle(phase(grown, end * 0.8, end * 0.8 + 0.2)))))
        glow(link.arc, theme.accent, link.chosen ? Math.sin(Math.PI * phase(t, 0.3, 1)) * 0.6 + (kept ? phase(u, 0.9, 1) * 0.35 : 0) : 0)
        if (link.chosen && t > 0 && t < 1) {
          const ride = phase(t, 0.2, 0.75)
          spark.visible = ride > 0 && ride < 1
          link.way.getPoint(easeInOut(ride), spark.position)
          spark.material.color.copy(theme.gold)
          spark.rotation.y = ride * 9
        }
      }
      gems.forEach((gem, i) => {
        const arrived = i === 0 ? 1 : phase(turn(u, i - 1, steps, 0.14), 0.7, 1)
        const last = phase(u, 0.88, 0.98)
        const bright = onPath.has(i) ? Math.max(arrived * (1 - phase(turn(u, i, steps, 0.14), 0.7, 1)), last) : arrived * (1 - arrived)
        glow(gem, theme.accent, 0.05 + bright * 0.75)
        gem.scale.setScalar(1 + bright * 0.16)
        gem.position.y = spots[i].y + bright * 0.06 + Math.sin(drift * 1.1 + i * 0.8) * 0.018
        gem.rotation.y = drift * 0.22 + i
      })
    },
  }
}

/* ---------- C 區間：一塊塊拱石砌起來，在分割點合龍 ---------- */

function interval(p: HeroPalette): Hero {
  const { stones } = SPEC.interval
  const { splits } = solveStoneMerge(stones)
  const merges = mergeOrder((left, right) => splits[left][right], stones.length)
  const group = new Group()
  const brass = p.brass()
  const gap = 1.5
  const x = (i: number) => (i - (stones.length - 1) / 2) * gap
  const base = plinth(p, 7.5, 1.3, p.bold('stone'), p.deep('stone'))
  base.position.y = 0.06
  group.add(base)
  const posts: Group[] = []
  const tops = stones.map((size, i) => {
    const high = 0.52 + size * 0.075
    const post = new Group()
    const shaft = p.soft('stone')
    post.add(
      p.carve(facet(loft([[0, 0.42, 0.42], [0.1, 0.42, 0.42], [0.16, 0.34, 0.34], [0.22, 0.27, 0.27], [high * 0.82, 0.23, 0.23], [high * 0.9, 0.3, 0.3], [high, 0.36, 0.36]], 8, Math.PI / 8), i + 6, 0.015, 0.3), shaft),
    )
    const collar = p.carve(collarGeometry(0.26, 0.09), brass)
    collar.position.y = high * 0.84
    post.add(collar)
    post.position.set(x(i), 0.05, 0)
    group.add(post)
    posts.push(post)
    return high + 0.05
  })
  const arches = merges.map(({ left, split, right }, i) => {
    const span = right - left
    const peak = v((x(split) + x(split + 1)) / 2, 1.15 + span * 0.9, 0)
    const shift = (span - 1) * 0.06
    const [a, b] = [v(x(left) - shift, tops[left], 0), v(x(right) + shift, tops[right], 0)]
    // 兩腿各是四分之一個橢圓，起腳垂直、合龍處水平。
    const at = (t: number) => {
      const foot = t < 0.5 ? a : b
      const angle = (t < 0.5 ? t : 1 - t) * Math.PI
      return v(peak.x + (foot.x - peak.x) * Math.cos(angle), foot.y + (peak.y - foot.y) * Math.sin(angle), 0)
    }
    const count = 9 + span * 4
    const thick = 0.24 + span * 0.035
    const tones = [p.bold('stone'), p.bold('stone'), p.deep('stone')]
    const blocks = Array.from({ length: count }, (_, k) => {
      const middle = (count - 1) / 2
      const from = at(k / count)
      const to = at((k + 1) / count)
      const long = from.distanceTo(to)
      const block = p.carve(facet(tileGeometry(long * 0.94, thick, thick * 1.35, 0.035), i * 20 + k, 0.018, 0.3), tones[k % 3])
      const home = from.clone().add(to).multiplyScalar(0.5)
      const lean = Math.atan2(to.y - from.y, to.x - from.x)
      block.rotation.z = lean
      group.add(block)
      // 由兩腳往中間砌：離拱頂越近越晚放。
      return { block, home, lean, order: 1 - Math.abs(k - middle) / middle, outward: v(-Math.sin(lean), Math.cos(lean), 0) }
    })
    const key = p.carve(crystalGeometry(0.2 + span * 0.025, i + 3, 1.25), p.crystal())
    const seat = p.carve(collarGeometry(0.14 + span * 0.015, 0.12), brass)
    seat.position.copy(peak).y += thick * 0.6
    key.position.copy(peak).y += thick * 0.6 + 0.24
    group.add(key, seat)
    return { blocks, key, seat }
  })

  return {
    group,
    seconds: 8,
    size: { width: 8.8, height: 6.4, y: 2.35 },
    parts: [...posts.map((post) => [post]), ...arches.map(({ blocks, key, seat }) => [key, seat, ...blocks.map(({ block }) => block)])],
    pose(u, theme, drift) {
      arches.forEach(({ blocks, key, seat }, i) => {
        const t = turn(u, i, arches.length, 0.06)
        blocks.forEach(({ block, home, lean, order, outward }) => {
          const laid = easeOut(phase(t, order * 0.5, order * 0.5 + 0.22))
          block.visible = laid > 0
          block.position.copy(home).addScaledVector(outward, (1 - laid) * 0.9)
          block.position.z = (1 - laid) * 0.5
          block.rotation.set((1 - laid) * 0.8, 0, lean + (1 - laid) * 0.5)
          block.scale.setScalar(0.72 + 0.28 * laid)
          glow(block, theme.accent, Math.sin(Math.PI * phase(t, 0.72 + (1 - order) * 0.12, 0.94 + (1 - order) * 0.06)) * 0.5)
        })
        const met = easeOut(phase(t, 0.7, 0.9))
        key.visible = seat.visible = met > 0
        seat.scale.setScalar(Math.max(0.001, met))
        key.scale.setScalar(Math.max(0.001, met + Math.sin(Math.PI * met) * 0.4))
        key.rotation.y = drift * 0.4 + i
        glow(key, theme.accent, 0.15 + Math.sin(Math.PI * phase(t, 0.7, 1)) * 0.9)
      })
    },
  }
}

/* ---------- D 矩陣：兩塊板合攏，乘積逐格升起 ---------- */

function matrix(p: HeroPalette): Hero {
  const { a, b } = SPEC.matrix
  const product = matrixProduct(a, b)
  const top = Math.max(...product.flat())
  const group = new Group()
  const brass = p.brass()
  const slate = p.shade('stone')
  const unit = 0.84
  /** 一塊板：石底、銅框與格間銅條，每格一個石座嵌一顆切面晶體；晶體高度就是數值。 */
  const plateOf = (cells: readonly (readonly number[])[], socket: Craft, stud: () => Craft) => {
    const plate = new Group()
    const wide = unit * 3 + 0.3
    plate.add(p.carve(facet(tileGeometry(wide, 0.16, wide, 0.04), 4, 0, 0.2), slate))
    const frame = brassFrame(p, wide, wide, 0.24)
    frame.position.y = 0.02
    // 背板有內凹的鑲板：板子立起來時背面也看得見。
    const back = p.carve(facet(tileGeometry(wide - 0.5, 0.08, wide - 0.5, 0.05), 6, 0, 0.24), socket)
    back.position.y = -0.1
    const boss = p.carve(facet(loft([[-0.1, 0.12, 0.12], [-0.04, 0.3, 0.3], [0, 0.34, 0.34]], 12), 3, 0, 0.1), brass)
    boss.position.y = -0.13
    plate.add(frame, back, boss)
    for (const line of [-0.5, 0.5]) for (const across of [true, false]) {
      const rib = p.carve(facet(tileGeometry(across ? wide - 0.1 : 0.05, 0.1, across ? 0.05 : wide - 0.1, 0.015), 5, 0, 0.06), brass)
      rib.position.set(across ? 0 : line * unit, 0.12, across ? line * unit : 0)
      plate.add(rib)
    }
    const blocks = cells.map((row, r) => row.map((value, c) => {
      const cell = new Group()
      cell.add(p.carve(facet(tileGeometry(unit - 0.1, 0.12, unit - 0.1, 0.05), r * 3 + c + 2, 0, 0.24), socket))
      const seat = p.carve(facet(loft([[0.05, 0.36, 0.36], [0.11, 0.36, 0.36], [0.13, 0.31, 0.31], [0.08, 0.28, 0.28]], 6, r + c), 2, 0, 0.08), brass)
      cell.add(seat)
      const gem = p.carve(facet(loft([[0, 0.27, 0.27], [0.72, 0.27, 0.27], [0.94, 0.17, 0.17], [1, 0.12, 0.12]], 6, r + c), r * 3 + c + 11, 0, 0.5), stud())
      gem.scale.y = 0.1 + value * 0.14
      gem.position.y = 0.05
      cell.add(gem)
      cell.position.set((c - 1) * unit, 0.13, (r - 1) * unit)
      plate.add(cell)
      return { cell, gem }
    }))
    return { plate, blocks }
  }
  const left = plateOf(a, p.soft('stone'), () => p.soft('crystal'))
  const right = plateOf(b, p.deep('stone'), () => p.bold('crystal'))
  const hinge = 1.5
  // 兩塊板各自繞中央的軸轉；板心離軸 hinge。
  const arms = [new Group(), new Group()]
  left.plate.position.x = -hinge - 0.1
  right.plate.position.x = hinge + 0.1
  arms[0].add(left.plate)
  arms[1].add(right.plate)
  arms.forEach((arm) => {
    arm.position.y = 1.55
    group.add(arm)
  })
  for (const z of [-1.1, -0.36, 0.36, 1.1]) {
    const knuckle = p.carve(collarGeometry(0.15, 0.56, 4), brass)
    knuckle.rotation.x = Math.PI / 2
    knuckle.position.set(0, 1.55, z)
    group.add(knuckle)
  }
  for (const z of [-1.52, 1.52]) {
    const finial = p.carve(crystalGeometry(0.16, 5, 1.2), p.crystal())
    finial.position.set(0, 1.55, z)
    group.add(finial)
  }
  // 銅軸兩端各有一座石架托住：看得出兩塊板繞同一根軸開合。
  const axle = new Rod(brass, 0.07, 10)
  axle.place(v(0, 1.55, -1.62), v(0, 1.55, 1.62))
  const deck = p.carve(facet(loft([[0, 1.5, 2.15], [0.12, 1.5, 2.15], [0.2, 1.36, 2.0], [0.26, 1.36, 2.0]], 4, Math.PI / 4), 9, 0, 0.2), p.deep('stone'))
  deck.scale.set(0.8, 1, 1.3)
  group.add(axle, deck)
  for (const z of [-1.52, 1.52]) {
    const yoke = p.carve(facet(loft([[0.2, 0.62, 0.26], [0.36, 0.56, 0.24], [0.5, 0.3, 0.2], [1.2, 0.2, 0.18], [1.36, 0.3, 0.2], [1.72, 0.3, 0.2], [1.8, 0.2, 0.16]], 8, Math.PI / 8), 9, 0, 0.26), p.deep('stone'))
    yoke.position.z = z
    const girdle = p.carve(collarGeometry(0.25, 0.1), brass)
    girdle.position.set(0, 0.58, z)
    group.add(yoke, girdle)
  }
  const out = plateOf(product.map((row) => row.map(() => 0)), p.pale('stone'), () => p.crystal())
  out.plate.position.set(0, 0.42, 2.55)
  const legs = feet(p, 2.3, 2.3, 0.36)
  legs.position.z = 2.55
  group.add(legs)
  group.add(out.plate)
  const cells = product.flat()
  const blocks = out.blocks.flat()
  const drops = [new Spark(0.1), new Spark(0.1)]
  group.add(...drops)
  const from = v(0, 0)
  const to = v(0, 0)

  return {
    group,
    seconds: 7,
    size: { width: 7.6, height: 7.6, y: 1.5 },
    parts: [left, right, out].flatMap(({ blocks: grid }) => grid.flat().map(({ cell }) => [cell])),
    pose(u, theme) {
      const shut = easeInOut(phase(u, 0.02, 0.24)) * (1 - easeInOut(phase(u, 0.78, 0.98)))
      const angle = lerp(0.6, 1.24, shut)
      arms[0].rotation.z = -angle
      arms[1].rotation.z = angle
      const each = 0.055
      cells.forEach((value, i) => {
        const t = settle(phase(u, 0.27 + i * each, 0.27 + i * each + 0.12))
        const { gem } = blocks[i]
        gem.scale.y = 0.08 + (value / top) * 0.95 * t
        glow(gem, theme.accent, Math.sin(Math.PI * clamp(t)) * 0.9 + 0.12 * clamp(t))
      })
      // 正在相乘的那一行與那一列一起亮，各送一點光落進結果格。
      const run = (u - 0.24) / each
      const step = Math.floor(run)
      const live = step >= 0 && step < 9
      const pulse = live ? Math.sin(Math.PI * (run - step)) : 0
      left.blocks.forEach((row, r) => row.forEach(({ gem }) => glow(gem, theme.accent, live && r === Math.floor(step / 3) ? 0.2 + pulse * 0.8 : 0.03)))
      right.blocks.forEach((row) => row.forEach(({ gem }, c) => glow(gem, theme.accent, live && c === step % 3 ? 0.2 + pulse * 0.8 : 0.03)))
      drops.forEach((drop, side) => {
        drop.visible = false
        if (!live) return
        const source = side === 0 ? left.blocks[Math.floor(step / 3)][1].cell : right.blocks[1][step % 3].cell
        source.updateWorldMatrix(true, false)
        blocks[step].cell.updateWorldMatrix(true, false)
        group.worldToLocal(source.getWorldPosition(from))
        group.worldToLocal(blocks[step].cell.getWorldPosition(to))
        drop.ride(from, to, easeInOut(clamp(run - step)), side === 0 ? theme.source : theme.gold, 0.5)
      })
    },
  }
}

/* ---------- E 換根：樹掛在銅架上；根移到相鄰節點，整棵樹重新懸掛 ---------- */

function reroot(p: HeroPalette): Hero {
  const { count, edges, roots: order } = SPEC.reroot
  const hook = v(0, 5.35, 0.35)
  const depths: number[][] = []
  const poses = order.map((root, k) => {
    const { parent } = buildRerootTree(count, edges, root)
    const tree = layoutRootedTree(buildRootedTree(parent, parent.map(() => 1)))
    const spots = treeSpots(tree, 4.9, 1.02, 0.3)
    depths[k] = []
    for (const node of tree.nodes) depths[k][node.id] = node.depth
    // 根永遠掛在同一個鉤上：看到的是樹換了吊法，不是鏡頭換了位置。
    const shift = hook.clone().sub(spots[root])
    return spots.map((spot) => spot.add(shift))
  })
  const group = new Group()
  const brass = p.brass()
  group.add(masonry(p.shade('stone'), p.bold('stone'), brass, 1.75, 5))
  const mast = new Limb(brass, 4, { segments: 16, sides: 8, rough: 0 })
  mast.lay({ path: [v(0, 0.4, -1.05), v(0, 4.4, -1.9), v(0, 7.75, -1.1), v(0, 6.43, 0.35)], from: 0.12, to: 0.055 })
  const ferrule = p.carve(collarGeometry(0.2, 0.36), brass)
  ferrule.position.set(0, 0.62, -1.09)
  const link = p.carve(facet(new TorusGeometry(0.13, 0.035, 6, 12), 3, 0, 0.05), brass)
  link.position.set(0, 6.31, 0.35)
  group.add(mast, ferrule, link)

  const gems = Array.from({ length: count }, (_, id) => {
    const mesh = p.carve(jewelGeometry(0.33, id + 2, 1.35), id % 2 === 0 ? p.bold('crystal') : p.soft('crystal'))
    const cap = p.carve(collarGeometry(0.17, 0.2, id + 1), brass)
    cap.position.y = 0.38
    mesh.add(cap)
    group.add(mesh)
    return mesh
  })
  const bark = p.deep('bark')
  const limbs = edges.map((_, i) => {
    const limb = new Limb(bark, i + 11, { segments: 9, sides: 6, rough: 0.34 })
    group.add(limb)
    return limb
  })
  const crown = new Group()
  const halo = p.brass()
  const rings = [[0.76, 0.2], [0.64, -0.32]].map(([radius, tilt]) => {
    const ring = p.carve(facet(new TorusGeometry(radius, 0.032, 6, 48), 2, 0, 0.05), halo)
    ring.rotation.set(Math.PI / 2 - tilt, 0, 0)
    crown.add(ring)
    return ring
  })
  const spark = new Spark(0.13)
  group.add(crown, spark)
  const at = v(0, 0)

  return {
    group,
    seconds: 8.5,
    size: { width: 8.2, height: 7.7, y: 3.15 },
    parts: gems.map((gem) => [gem]),
    pose(u, theme, drift) {
      const grown = easeInOut(phase(u, 0, 0.16))
      const moves = order.length - 1
      const run = phase(u, 0.16, 1) * moves
      const index = Math.min(moves - 1, Math.floor(run))
      const t = u >= 1 ? 1 : run - index
      gems.forEach((gem, id) => {
        // 越靠末梢越晚跟上，擺過頭一點再停住。
        const late = depths[index + 1][id] * 0.045
        const hang = settle(phase(t, 0.32 + late, 0.8 + late))
        gem.position.lerpVectors(poses[index][id], poses[index + 1][id], hang)
        const swing = Math.sin(drift * 0.9 + id * 0.7) * 0.025 * depths[index + 1][id]
        gem.position.x += swing
        gem.position.z += swing * 0.6
      })
      edges.forEach(({ u: a, v: b }, i) => {
        const upper = gems[a].position.y >= gems[b].position.y ? a : b
        const lower = upper === a ? b : a
        const from = at.copy(gems[upper].position).setY(gems[upper].position.y - 0.1)
        const to = gems[lower].position.clone().setY(gems[lower].position.y + 0.42)
        limbs[i].lay(bough(from, to, 0.13, 0.075, 0.3), clamp(grown * 1.6 - depths[index][lower] * 0.2))
      })
      const pass = easeInOut(phase(t, 0.06, 0.34))
      const from = gems[order[index]]
      const to = gems[order[index + 1]]
      crown.position.lerpVectors(from.position, to.position, pass)
      crown.rotation.y = drift * 0.3 + pass * Math.PI
      for (const ring of rings) glow(ring, theme.gold, 0.55)
      spark.ride(from.position, to.position, pass, theme.gold, 0.3)
      link.rotation.y = Math.PI / 2
      gems.forEach((gem, id) => {
        const share = id === order[index + 1] ? pass : id === order[index] ? 1 - pass : 0
        gem.scale.setScalar((0.6 + 0.4 * grown) * (1 + share * 0.36))
        glow(gem, theme.accent, 0.06 + share * 0.5)
      })
    },
  }
}

/** 到位前擺過頭約 4%，再回到定點。 */
const settle = (t: number) => (t >= 1 ? 1 : easeInOut(t) + Math.sin(Math.PI * clamp((t - 0.55) / 0.45)) * 0.045)

/* ---------- F 樹形：葉子把光往上送，每個父親只留最好的 ---------- */

function treeDp(p: HeroPalette): Hero {
  const { parent, worth } = SPEC.tree
  const { total, keep } = bestBranch(parent, worth)
  const spots = [
    v(0, 5.2, 0), v(-2.35, 3.55, 0.35), v(0, 2.95, 1.25), v(2.35, 3.55, 0.35),
    v(-3.45, 2.1, 0.35), v(-1.85, 1.8, 1.15), v(-0.78, 1.42, 1.95), v(0.82, 1.42, 1.95), v(1.9, 1.8, 1.15), v(3.45, 2.1, 0.35),
  ]
  const group = new Group()
  const bark = p.deep('bark')
  const brass = p.brass()
  group.add(masonry(p.shade('stone'), p.soft('stone'), brass, 2.05, 8))

  // 樹幹是幾股互相纏繞的枝：每股從根部上來，各自分岔去托住一只碗。
  const strands = [
    { start: -0.45, to: spots[1], thick: 0.4 }, { start: 2.1, to: spots[2], thick: 0.32 },
    { start: 3.5, to: spots[3], thick: 0.4 }, { start: 0.8, to: spots[0], thick: 0.42 }, { start: 5.0, to: spots[0], thick: 0.36 },
  ].map(({ start, to, thick }, i) => {
    const limb = new Limb(bark, i * 5 + 3, { segments: 14, sides: 8, rough: 0.36 })
    const base = v(Math.cos(start) * 0.5, 0.45, Math.sin(start) * 0.4)
    const end = to.clone().setY(to.y - (i > 2 ? 0.55 : 0.42))
    // 樹身先往右擺、再往左回：像盆景一樣有 S 形，而不是一根柱子。
    const waist = v(0.62 + Math.cos(start + 1.7) * 0.34, 1.75, Math.sin(start + 1.7) * 0.3 - 0.1)
    const reach = i > 2 ? v(-0.95 + (i - 3) * 0.5, 3.3, -0.35) : v(lerp(waist.x, end.x, 0.72), end.y - (i === 1 ? 0.75 : 1.15), lerp(waist.z, end.z, 0.6))
    group.add(limb)
    return { limb, shape: { path: [base, waist, reach, end] as [Vector3, Vector3, Vector3, Vector3], from: thick, to: i > 2 ? 0.2 : 0.15 } }
  })
  const grip = roots(bark, 8, 0.95, 1.5, 0.34, 4)
  group.add(...grip)

  const bowls = spots.map((spot, id) => {
    const size = id === 0 ? 0.74 : id < 4 ? 0.52 : 0.35
    const holder = new Group()
    const bowl = p.carve(bowlGeometry(size, id + 3, id === 0 ? 11 : 9), p.soft())
    const rim = p.carve(rimGeometry(size, size * 0.09, id === 0 ? 11 : 9), brass)
    const collar = p.carve(collarGeometry(size * 0.3, size * 0.34, id), brass)
    collar.position.y = -size * 0.78
    holder.add(bowl, rim, collar)
    holder.position.copy(spot)
    const light = p.carve(crystalGeometry(size * 0.68, id + 9), p.crystal())
    light.position.copy(spot).setY(spot.y + size * 0.2)
    // 大晶體旁邊的碎晶：碗才不是空的。
    const chips = Array.from({ length: id < 4 ? 6 : 4 }, (_, k) => {
      const chip = p.carve(gemGeometry(size * (0.17 + (k % 3) * 0.035), id * 7 + k, 1.1), k % 2 ? p.bold('crystal') : p.deep('crystal'))
      const angle = k * 2.4 + id
      chip.position.set(Math.cos(angle) * size * 0.52, -size * 0.08, Math.sin(angle) * size * 0.52)
      chip.rotation.set(angle, angle * 2, 0.6)
      holder.add(chip)
      return chip
    })
    group.add(holder, light)
    return { light, size, holder, chips }
  })
  const quiet = p.deep('bark')
  const limbs = parent.flatMap((up, id) => {
    if (up < 0) return []
    const low = id >= 4
    const a = spots[up].clone().setY(spots[up].y - bowls[up].size * (low ? 0.62 : 0.1))
    const b = spots[id].clone().setY(spots[id].y - bowls[id].size * (low ? 0.6 : -0.1))
    if (!low) {
      a.x += Math.sign(b.x) * bowls[0].size * 0.9
      b.x -= Math.sign(b.x) * 0.1
      if (id === 2) a.z += bowls[0].size * 0.85
    }
    const kept = keep[up] === id
    const limb = new Limb(kept ? p.soft('bark') : quiet, id + 40, { segments: 9, sides: 6, rough: 0.3 })
    // 小碗由父碗底下垂出的細枝托著；中碗到樹冠則是一條往上的藤。
    const shape = low
      ? { path: [a, v(lerp(a.x, b.x, 0.5), a.y - 0.25, lerp(a.z, b.z, 0.5)), v(b.x, b.y - 0.55, b.z), b] as [Vector3, Vector3, Vector3, Vector3], from: 0.105, to: 0.07 }
      : { path: [b, v(b.x, b.y + 0.75, b.z + 0.1), v(lerp(b.x, a.x, 0.45), a.y - 0.1, lerp(b.z, a.z, 0.6)), a] as [Vector3, Vector3, Vector3, Vector3], from: 0.075, to: kept ? 0.085 : 0.045 }
    const spark = new Spark(0.12)
    const way = new CubicBezierCurve3(...shape.path)
    group.add(limb, spark)
    return [{ limb, shape, spark, way, id, kept, low }]
  })
  const stageOf = (id: number) => (id < 4 ? 1 : 0)
  const scale = (value: number) => 0.5 + (value / total[0]) * 0.72

  return {
    group,
    seconds: 8,
    size: { width: 8.7, height: 7.1, y: 3.05 },
    parts: bowls.map(({ holder, light }) => [holder, light]),
    pose(u, theme, drift) {
      // 前三成是樹長出來，之後才開始往上送值。
      const sprout = phase(u, 0, 0.32)
      strands.forEach(({ limb, shape }, i) => limb.lay(shape, easeInOut(phase(sprout, i * 0.05, 0.6 + i * 0.05))))
      const flow = phase(u, 0.32, 1)
      for (const { limb, shape, spark, way, id, kept, low } of limbs) {
        const t = turn(flow, stageOf(id), 2, 0.12)
        const lag = (id % 3) * 0.05
        const rise = easeInOut(phase(t, 0.05 + lag, 0.62 + lag))
        limb.lay(shape, low ? easeInOut(phase(sprout, 0.55, 0.92)) : rise)
        spark.visible = rise > 0 && rise < 1
        way.getPoint(low ? 1 - rise : rise, spark.position)
        spark.position.z += 0.14
        spark.material.color.copy(kept ? theme.gold : theme.source)
        spark.rotation.y = rise * 9
        glow(limb, theme.accent, kept ? phase(t, 0.7, 1) * 0.42 : 0)
      }
      bowls.forEach(({ light, holder, chips }, id) => {
        const inner = keep[id] >= 0
        const t = inner ? phase(turn(flow, stageOf(keep[id]), 2, 0.12), 0.66, 1) : 1
        const born = easeOut(phase(sprout, id === 0 ? 0.6 : id < 4 ? 0.52 : 0.78, id === 0 ? 0.85 : id < 4 ? 0.8 : 1))
        holder.visible = light.visible = born > 0
        holder.scale.setScalar(Math.max(0.001, 0.7 + 0.3 * born) * (1 + (inner ? Math.sin(Math.PI * t) * 0.07 : 0)))
        light.scale.setScalar(Math.max(0.001, born * scale(inner ? lerp(worth[id], total[id], easeOut(t)) : worth[id])))
        light.position.y = spots[id].y + bowls[id].size * 0.24 + Math.sin(drift * 1.1 + id) * 0.02
        light.rotation.y = drift * 0.18 + id
        glow(light, theme.accent, inner ? 0.08 + t * 0.5 : 0.24)
        for (const chip of chips) glow(chip, theme.accent, inner ? t * 0.3 : 0.12)
      })
    },
  }
}

/* ---------- G 狀壓：位元翻動，只有合法的相鄰狀態才會連上 ---------- */

function bitmask(p: HeroPalette): Hero {
  const { size, rows } = SPEC.bitmask
  const tries = bitmaskTries()
  const group = new Group()
  const brass = p.brass()
  group.add(masonry(p.deep('stone'), p.soft('stone'), brass, 2.9, 14))
  const spot = (row: number, c: number) => v((c - 1.5) * 1.2, 4.05 - row * 1.15, -1.15 + row * 1.1)
  const cages: Group[][] = []
  const gems = Array.from({ length: rows }, (_, row) => {
    // 每一行一根銅樑串起四個位元，行與行一眼分得開。
    const rail = new Rod(brass, 0.03, 7)
    const y = spot(row, 0).y - 0.52
    const z = spot(row, 0).z
    rail.place(v(-2.25, y, z), v(2.25, y, z))
    group.add(rail)
    for (const x of [-2.25, 2.25]) {
      const post = new Rod(brass, 0.045, 7)
      post.place(v(x, 0.25, z), v(x, y, z))
      const foot = p.carve(collarGeometry(0.1, 0.2), brass)
      foot.position.set(x, 0.42, z)
      const knob = p.carve(crystalGeometry(0.09, row + 3, 1.2), p.bold('crystal'))
      knob.position.set(x, y + 0.1, z)
      group.add(post, foot, knob)
    }
    cages[row] = []
    return Array.from({ length: size }, (_, c) => {
      const gem = p.carve(jewelGeometry(0.36, row * 4 + c + 2, 1.35), p.crystal())
      gem.position.copy(spot(row, c))
      // 爪形托座：空位元也有自己的位置。
      const cage = new Group()
      const seat = p.carve(collarGeometry(0.13, 0.14), brass)
      seat.position.y = -0.48
      cage.add(seat)
      for (let k = 0; k < 4; k++) {
        const angle = (k / 4) * Math.PI * 2 + 0.4
        const claw = new Rod(brass, 0.018, 5)
        claw.place(v(Math.cos(angle) * 0.1, -0.46, Math.sin(angle) * 0.1), v(Math.cos(angle) * 0.25, -0.2, Math.sin(angle) * 0.25))
        cage.add(claw)
      }
      cage.position.copy(gem.position)
      cages[row][c] = cage
      group.add(gem, cage)
      return gem
    })
  })
  const chosen = p.pale()
  const bridges = Array.from({ length: rows - 1 }, (_, row) => {
    const from = tries[row].at(-1)!.mask
    const to = tries[row + 1].at(-1)!.mask
    const bits = (mask: number) => Array.from({ length: size }, (_, c) => c).filter((c) => (mask >> c) & 1)
    return bits(from).flatMap((a) => bits(to).map((b) => {
      const limb = new Limb(chosen, row * 9 + a * 3 + b, { segments: 12, sides: 6, rough: 0.1 })
      const [start, end] = [spot(row, a), spot(row + 1, b)]
      const spark = new Spark(0.1)
      group.add(limb, spark)
      const path: LimbShape['path'] = [start, v(lerp(start.x, end.x, 0.2), start.y - 0.05, start.z + 0.75), v(lerp(start.x, end.x, 0.8), end.y + 0.75, end.z + 0.25), end]
      return { limb, spark, way: new CubicBezierCurve3(...path), shape: { path, from: 0.06, to: 0.045 } }
    }))
  })
  const total = tries.reduce((sum, attempts) => sum + attempts.length, 0)

  return {
    group,
    seconds: 7.5,
    size: { width: 7.6, height: 6.6, y: 2.2 },
    parts: gems.map((row, r) => row.flatMap((gem, c) => [gem, cages[r][c]])),
    pose(u, theme, drift) {
      let step = 0
      tries.forEach((attempts, row) => {
        const lit = new Array<number>(size).fill(0)
        let wrong = 0
        attempts.forEach((attempt, i) => {
          const t = turn(u, step++, total, 0.1)
          const last = i === attempts.length - 1
          for (let c = 0; c < size; c++) {
            // 位元由低到高依次翻起，不是整排同時亮。
            const on = settle(phase(t, c * 0.05, 0.3 + c * 0.05)) * (last ? 1 : 1 - phase(t, 0.82, 1))
            if ((attempt.mask >> c) & 1) lit[c] = Math.max(lit[c], on)
          }
          if (!attempt.ok) wrong = Math.max(wrong, phase(t, 0.35, 0.5) * (1 - phase(t, 0.82, 1)))
          if (last && row > 0) {
            for (const { limb, spark, way, shape } of bridges[row - 1]) {
              const grown = easeInOut(phase(t, 0.35, 0.85))
              limb.lay(shape, grown)
              glow(limb, theme.accent, 0.25)
              spark.visible = grown > 0 && grown < 1
              way.getPoint(grown, spark.position)
              spark.material.color.copy(theme.gold)
            }
          }
        })
        gems[row].forEach((gem, c) => {
          const on = clamp(lit[c])
          gem.scale.setScalar(0.6 + lit[c] * 0.46)
          gem.rotation.y = lit[c] * Math.PI + drift * 0.25 * on
          gem.position.copy(spot(row, c)).x += wrong > 0 && on > 0 ? Math.sin(wrong * Math.PI * 5) * 0.045 * wrong : 0
          gem.position.y += on * 0.05 + Math.sin(drift * 1.2 + c) * 0.015 * on
          // 0 是沒點亮的暗石，1 才有光。
          const material = gem.material as Craft
          material.color.copy(theme.accentDeep).lerp(theme.canvas, theme.dark ? 0.35 : 0).lerp(theme.accent, on)
          glow(gem, wrong > 0 ? theme.invalid : theme.accent, on * clamp(0.6 + wrong * 0.4))
        })
      })
    },
  }
}

export const FAMILY_SCENES: Record<StagePart, SceneFactory<HeroProps>> = {
  a: hero(FAMILY_NODES.a, knapsack, { pitch: 0.24, yaw: 0.1 }),
  b: hero(FAMILY_NODES.b, linear, { pitch: 0.2, yaw: 0.16, floor: -0.6 }),
  c: hero(FAMILY_NODES.c, interval, { pitch: 0.22, yaw: 0.16, floor: -0.42 }),
  d: hero(FAMILY_NODES.d, matrix, { pitch: 0.42, yaw: 0.26 }),
  e: hero(FAMILY_NODES.e, reroot, { pitch: 0.14, yaw: 0.2 }),
  f: hero(FAMILY_NODES.f, treeDp, { pitch: 0.2 }),
  g: hero(FAMILY_NODES.g, bitmask, { pitch: 0.24, yaw: 0.2 }),
}
