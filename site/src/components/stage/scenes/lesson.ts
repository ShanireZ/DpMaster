import { BoxGeometry, Color, CubicBezierCurve3, CylinderGeometry, Group, IcosahedronGeometry, TorusGeometry, Vector3 } from 'three'
import type { Mesh } from 'three'
import type { Craft } from '../craft.ts'
import { solveZeroOneKnapsack } from '../../../algorithms/knapsack/index.ts'
import { solveMaxSquare } from '../../../algorithms/max-square/index.ts'
import { solveStoneMerge } from '../../../algorithms/stone-merge/index.ts'
import { buildRootedTree, layoutRootedTree, solveTreeIndependentSet } from '../../../algorithms/tree-dp/index.ts'
import { boardTries, lcsPairs, LESSON_NODES, SPEC, squareValue } from '../heroNodes.ts'
import type { HeroProps } from '../stageTypes.ts'
import { clamp, easeInOut, easeOut, facet, lerp, loft, phase, Rod, tileGeometry } from '../kit.ts'
import type { SceneFactory } from '../kit.ts'
import { bough, bowlGeometry, collarGeometry, Limb, masonry, rimGeometry, roots } from './flora.ts'
import type { LimbShape } from './flora.ts'
import { crystalGeometry, gemGeometry, jewelGeometry } from './gems.ts'
import { glow, hero, Spark, treeSpots } from './hero.ts'
import type { Hero, HeroPalette } from './hero.ts'
import { boulder, brassFrame, chessman, feet, pedestal, plinth } from './joinery.ts'

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z)
const turn = (u: number, i: number, n: number, rest = 0.08) => phase(u, (i / n) * (1 - rest), ((i + 1) / n) * (1 - rest))
const bump = (t: number) => Math.sin(Math.PI * t)
/** 到位時略微超過再收回。 */
const settle = (t: number) => { const k = clamp(t) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k }

/* ---------- 01 背包：同一格有「不取」與「取」兩個來源，較大的寫進下一行 ---------- */

/** 柱狀晶體：底面在 y=0、高 1，用 scale.y 表示數值。 */
const columnGeometry = (radius: number, seed: number) =>
  facet(loft([[0, radius, radius], [0.7, radius * 0.9, radius * 0.9], [0.9, radius * 0.56, radius * 0.56], [1, radius * 0.2, radius * 0.2]], 6, seed), seed, 0.02, 0.46)

function zeroOne(p: HeroPalette): Hero {
  const { items, capacity } = SPEC.zeroOne
  const rows = [0, 1, 2].map((used) => Array.from({ length: capacity + 1 }, (_, j) => solveZeroOneKnapsack(items.slice(0, used), j).value))
  const gap = 1.04
  const group = new Group()
  const brass = p.brass()
  const x = (j: number) => (j - capacity / 2) * gap
  const rowAt = (row: number) => ({ y: 2.7 - row * 1.35, z: -1.35 + row * 1.35 })
  const long = gap * (capacity + 1) + 0.36
  const top = Math.max(...rows.flat())
  const high = (value: number) => 0.1 + (value / top) * 1.05
  const socket = [p.shade('stone'), p.soft('stone'), p.soft('stone')]
  const cells = rows.map((row, r) => {
    const { y, z } = rowAt(r)
    const shelf = p.carve(facet(new BoxGeometry(long, 0.2, 1.16, 10, 1, 2), r + 2, 0.02, 0.26), p.deep('stone'))
    shelf.position.set(0, y - 0.16, z)
    const frame = brassFrame(p, long, 1.16, 0.22)
    frame.position.copy(shelf.position)
    group.add(shelf, frame)
    return row.map((_, j) => {
      const cell = new Group()
      cell.add(p.carve(facet(tileGeometry(0.9, 0.12, 0.9, 0.05), r * 6 + j + 3, 0, 0.26), socket[r]))
      const gem = p.carve(columnGeometry(0.31, r * 6 + j + 5), p.crystal())
      gem.position.y = 0.05
      cell.add(gem)
      cell.position.set(x(j), y, z)
      group.add(cell)
      return { cell, gem }
    })
  })
  // 階梯架：左右各一根斜樑托住三層，立柱落地。
  for (const side of [-1, 1]) {
    const edge = (side * long) / 2 + side * 0.12
    const beam = new Rod(brass, 0.055, 7)
    beam.place(v(edge, rowAt(0).y + 0.1, rowAt(0).z - 0.5), v(edge, rowAt(2).y - 0.42, rowAt(2).z + 0.5))
    group.add(beam)
    ;[0, 1, 2].forEach((row) => {
      const { y, z } = rowAt(row)
      const post = new Rod(brass, 0.045, 7)
      post.place(v(edge, y - 0.16, z), v(edge, -0.72, z))
      const foot = p.carve(collarGeometry(0.13, 0.14), brass)
      foot.position.set(edge, -0.66, z)
      group.add(post, foot)
    })
  }
  // 每一層左端擺著這一層考慮的物品。
  items.forEach((_, i) => {
    const { y, z } = rowAt(i + 1)
    const stand = pedestal(p, p.shade('stone'), 0.5, 0.36, i + 4)
    stand.position.set(-long / 2 - 0.62, y - 0.72, z)
    const good = i === 0
      ? p.carve(facet(new BoxGeometry(0.42, 0.42, 0.42), 2, 0.01), p.bold('bark'))
      : p.carve(facet(new IcosahedronGeometry(0.28, 1), 6, 0.08, 0.42), p.pale('stone'))
    good.position.set(stand.position.x, y + 0.04, z)
    good.rotation.y = 0.5
    group.add(stand, good)
  })
  const tip = (r: number, j: number) => v(x(j), rowAt(r).y + 0.1 + high(rows[r][j]), rowAt(r).z)
  const winner = p.pale()
  const loser = p.deep()
  const moves = items.flatMap((item, i) => Array.from({ length: capacity + 1 }, (_, j) => {
    const taken = j >= item.w && rows[i][j - item.w] + item.v > rows[i][j]
    const sources = [{ from: j, chosen: !taken }, ...(j >= item.w ? [{ from: j - item.w, chosen: taken }] : [])]
    return {
      row: i + 1,
      j,
      arcs: sources.map(({ from, chosen }) => {
        const a = tip(i, from)
        const b = tip(i + 1, j)
        const path: LimbShape['path'] = [a, v(lerp(a.x, b.x, 0.2), a.y + 0.7, a.z + 0.35), v(lerp(a.x, b.x, 0.85), b.y + 1, b.z - 0.15), b]
        const arc = new Limb(chosen ? winner : loser, i * 40 + j * 3 + from, { segments: 12, sides: 6, rough: 0.12 })
        const spark = new Spark(0.1)
        group.add(arc, spark)
        return { arc, spark, way: new CubicBezierCurve3(...path), shape: { path, from: chosen ? 0.06 : 0.035, to: chosen ? 0.05 : 0.028 }, chosen }
      }),
    }
  }))

  return {
    group,
    seconds: 8,
    size: { width: 9.2, height: 7.2, y: 1.35 },
    parts: cells.flat().map(({ cell }) => [cell]),
    pose(u, theme) {
      rows[0].forEach((value, j) => (cells[0][j].gem.scale.y = high(value)))
      moves.forEach(({ row, j, arcs }, i) => {
        const t = turn(u, i, moves.length, 0.04)
        const written = phase(t, 0.5, 1)
        const gem = cells[row][j].gem
        gem.scale.y = lerp(0.06, high(rows[row][j]), settle(written))
        gem.scale.x = gem.scale.z = 0.8 + 0.2 * easeOut(written)
        glow(gem, theme.accent, bump(written) * 0.8 + written * 0.06)
        for (const { arc, spark, way, shape, chosen } of arcs) {
          // 最後一格的兩條來源留在畫面上，靜止時仍看得到「兩選一」。
          const keep = i === moves.length - 1
          const grown = easeInOut(phase(t, 0, 0.5))
          arc.lay(shape, t >= 1 && !keep ? 0 : grown)
          glow(arc, theme.accent, chosen ? 0.3 : 0)
          follow(spark, way, grown, chosen ? phase(t, 0, 0.5) : 0, theme.gold)
        }
      })
    },
  }
}

/* ---------- LCS：配對的橋保持順序，交叉的留不下來 ---------- */

function lcs(p: HeroPalette): Hero {
  const { first, second } = SPEC.lcs
  const kept = lcsPairs()
  // 字母相同、卻會和已保留的橋交叉的配對。
  const crossing = Array.from(first).flatMap((letter, a) => Array.from(second).flatMap((other, b) => (
    letter === other && kept.some((pair) => (pair.a - a) * (pair.b - b) < 0) ? [{ a, b }] : []
  ))).slice(0, 2)
  const group = new Group()
  const brass = p.brass()
  const gap = 1.2
  const x = (i: number) => (i - (first.length - 1) / 2) * gap
  // 同一個字母用同一種切工與顏色：不讀字也看得出誰能配對。
  const letters = [...new Set(first + second)]
  const cuts = [
    { make: (seed: number) => jewelGeometry(0.34, seed, 1.25), tone: p.soft('crystal') },
    { make: (seed: number) => crystalGeometry(0.36, seed, 1.15), tone: p.bold('crystal') },
    { make: (seed: number) => facet(tileGeometry(0.5, 0.56, 0.5, 0.12), seed, 0.01, 0.4), tone: p.pale('crystal') },
    { make: (seed: number) => gemGeometry(0.38, seed, 1.3), tone: p.deep('crystal') },
  ]
  const gemFor = (letter: string, seed: number) => {
    const cut = cuts[letters.indexOf(letter) % cuts.length]
    return p.carve(cut.make(seed), cut.tone)
  }
  const long = gap * first.length + 0.7
  // 上排：石樑下懸著；下排：石樑上托著。兩條序列各有自己的行進方向。
  const lintel = plinth(p, long, 0.8, p.pale('stone'), p.shade('stone'))
  lintel.position.set(0, 4.72, -0.35)
  const sill = plinth(p, long, 1.1)
  sill.position.set(0, 0, 0.35)
  group.add(lintel, sill)
  for (const side of [-1, 1]) {
    const post = new Group()
    post.add(p.carve(facet(loft([[0, 0.34, 0.34], [0.16, 0.34, 0.34], [0.26, 0.24, 0.24], [2, 0.19, 0.19], [3.86, 0.22, 0.22], [4.0, 0.34, 0.34], [4.2, 0.34, 0.34]], 8), side + 5, 0.02, 0.3), p.soft('stone')))
    for (const y of [0.3, 2, 3.8]) {
      const band = p.carve(collarGeometry(y === 2 ? 0.21 : 0.25, 0.1), brass)
      band.position.y = y
      post.add(band)
    }
    post.position.set(side * (long / 2 - 0.05), 0, -0.55)
    group.add(post)
  }
  const upper = Array.from(first, (letter, i) => {
    const gem = gemFor(letter, i + 2)
    gem.position.set(x(i), 3.45, -0.35)
    const cord = new Rod(brass, 0.022, 6)
    cord.place(v(x(i), 4.25, -0.35), v(x(i), 3.9, -0.35))
    const cap = p.carve(collarGeometry(0.16, 0.14, i), brass)
    cap.position.set(x(i), 3.86, -0.35)
    group.add(gem, cord, cap)
    return gem
  })
  const lower = Array.from(second, (letter, i) => {
    const gem = gemFor(letter, i + 12)
    gem.position.set(x(i), 1.02, 0.35)
    const stand = pedestal(p, p.pale('stone'), 0.54, 0.34, i + 3)
    stand.position.set(x(i), 0, 0.35)
    group.add(gem, stand)
    return gem
  })
  const bridge = (a: number, b: number, thick: number, material: Craft) => {
    const from = upper[a].position.clone().setY(3.02)
    const to = lower[b].position.clone().setY(1.46)
    const path: LimbShape['path'] = [from, v(from.x, 2.2, -0.1), v(to.x, 2.3, 0.25), to]
    const stem = new Limb(material, a * 5 + b, { segments: 16, sides: 7, rough: 0.14 })
    const spark = new Spark(0.11)
    group.add(stem, spark)
    return { stem, spark, way: new CubicBezierCurve3(...path), shape: { path, from: thick, to: thick } }
  }
  const good = kept.map((pair) => ({ ...pair, ...bridge(pair.a, pair.b, 0.085, p.bold()) }))
  const bad = crossing.map((pair) => ({ ...pair, ...bridge(pair.a, pair.b, 0.045, p.shade()) }))
  const order = good.flatMap((pair, i) => (bad[i - 1] ? [{ ...bad[i - 1], good: false }, { ...pair, good: true }] : [{ ...pair, good: true }]))

  return {
    group,
    seconds: 6.5,
    size: { width: 9.6, height: 6.8, y: 1.9 },
    parts: [...good.map(({ stem }) => [stem]), ...upper.map((gem) => [gem]), ...lower.map((gem) => [gem])],
    pose(u, theme, drift) {
      const lit = [new Array<number>(first.length).fill(0), new Array<number>(second.length).fill(0)]
      order.forEach(({ a, b, stem, spark, way, shape, good: stays }, i) => {
        const t = turn(u, i, order.length)
        const drawn = easeInOut(phase(t, 0, 0.5))
        const gone = stays ? 0 : easeInOut(phase(t, 0.66, 1))
        // 會交叉的那條先試搭，再縮回去。
        stem.lay(shape, drawn * (1 - gone))
        follow(spark, way, drawn, phase(t, 0, 0.5), stays ? theme.gold : theme.invalid)
        glow(stem, stays ? theme.accent : theme.invalid, stays ? bump(phase(t, 0.35, 1)) * 0.6 + 0.08 : drawn * 0.8)
        const on = stays ? phase(t, 0.3, 0.7) : 0
        lit[0][a] = Math.max(lit[0][a], on)
        lit[1][b] = Math.max(lit[1][b], on)
      })
      ;[upper, lower].forEach((gems, side) => gems.forEach((gem, i) => {
        gem.scale.setScalar(0.86 + settle(lit[side][i]) * 0.22)
        gem.rotation.y = drift * 0.2 + i + side
        glow(gem, theme.accent, 0.03 + lit[side][i] * 0.5)
      }))
    },
  }
}

/* ---------- 石子合并：在分割點切開，兩段代價連同本次總和併成一個 ---------- */

function stone(p: HeroPalette): Hero {
  const { values } = SPEC.stone
  const { splits, costs } = solveStoneMerge(values)
  const last = values.length - 1
  const split = splits[0][last]
  const whole = costs[0][last] ?? 1
  const sizes = [costs[0][split] ?? 0, costs[split + 1][last] ?? 0]
  const radius = (cost: number) => 0.24 + Math.cbrt(cost / whole) * 0.42
  const group = new Group()
  const brass = p.brass()
  const gap = 1.18
  const x = (i: number) => (i - last / 2) * gap
  // 每堆石子就是真的一堆：幾顆就疊幾顆。
  const piles = values.map((value, i) => {
    const pile = new Group()
    const stand = pedestal(p, i <= split ? p.deep('stone') : p.soft('stone'), 0.5, 0.5, i + 3)
    pile.add(stand)
    const tray = p.carve(facet(loft([[0.46, 0.42, 0.42], [0.54, 0.54, 0.54], [0.6, 0.54, 0.54], [0.58, 0.46, 0.46], [0.54, 0.44, 0.44]], 12), i, 0, 0.1), brass)
    pile.add(tray)
    const pebble = [i <= split ? p.bold('stone') : p.pale('stone'), i <= split ? p.soft('stone') : p.soft('stone')]
    for (let k = 0; k < value; k++) {
      const layer = k < 5 ? 0 : k < 8 ? 1 : 2
      const [start, count] = [[0, Math.min(5, value)], [5, Math.min(3, value - 5)], [8, value - 8]][layer]
      const ring = count === 1 ? 0 : [0.28, 0.17, 0.08][layer]
      const angle = ((k - start) / count) * Math.PI * 2 + layer * 0.7 + i
      pile.add(boulder(p, 0.17 + ((k * 7 + i) % 3) * 0.018, i * 11 + k, pebble[k % 2], v(Math.cos(angle) * ring, 0.72 + layer * 0.24, Math.sin(angle) * ring)))
    }
    group.add(pile)
    return pile
  })
  // 底座沿分割點真的裂成兩塊。
  const halves = [[0, split], [split + 1, last]].map(([from, to]) => {
    const half = plinth(p, (to - from + 1) * gap + 0.1, 1.3, from === 0 ? p.bold('stone') : p.soft('stone'), p.deep('stone'))
    group.add(half)
    return { half, middle: (x(from) + x(to)) / 2 }
  })
  const cut = new Group()
  cut.add(p.carve(facet(new CylinderGeometry(0, 0.2, 1.5, 4).rotateX(Math.PI).scale(0.35, 1, 3.2), 4, 0, 0.4), p.pale('crystal')))
  const guard = p.carve(collarGeometry(0.16, 0.16), brass)
  guard.position.y = 0.8
  const grip = p.carve(facet(new CylinderGeometry(0.08, 0.1, 0.5, 8), 5), p.deep('bark'))
  grip.position.y = 1.12
  cut.add(guard, grip)
  group.add(cut)
  const holder = (size: number, seed: number, material: Craft) => {
    const seat = new Group()
    const gem = p.carve(crystalGeometry(size, seed, 1.2), material)
    gem.position.y = size * 0.85
    const rim = p.carve(rimGeometry(size * 0.9, 0.045), brass)
    const collar = p.carve(collarGeometry(0.13, 0.14, seed), brass)
    collar.position.y = -size * 0.42
    const bowl = p.carve(bowlGeometry(size * 0.9, seed), p.shade('stone'))
    seat.add(gem, bowl, rim, collar)
    group.add(seat)
    return { seat, gem }
  }
  const pieces = sizes.map((cost, side) => holder(radius(cost), side + 5, side === 0 ? p.bold('crystal') : p.soft('crystal')))
  const total = holder(radius(whole) * 1.1, 9, p.crystal())
  const homes = halves.map(({ middle }) => v(middle, 2.35))
  const peak = v((x(split) + x(split + 1)) / 2, 4.05)
  const arms = homes.map((home, side) => {
    const lean = side === 0 ? -1 : 1
    const limb = new Limb(p.bold(), side + 30, { segments: 16, sides: 7, rough: 0.16 })
    const path: LimbShape['path'] = [home.clone().setY(3.15), v(home.x, 4.1), v(peak.x + lean * 1.1, 3.55), v(peak.x + lean * 0.14, 3.72)]
    const spark = new Spark(0.12)
    group.add(limb, spark)
    return { limb, spark, way: new CubicBezierCurve3(...path), shape: { path, from: 0.09, to: 0.07 } }
  })

  return {
    group,
    seconds: 6.5,
    size: { width: 9.2, height: 7, y: 1.85 },
    parts: [...piles.map((pile) => [pile]), ...pieces.map(({ seat }) => [seat]), [total.seat]],
    pose(u, theme, drift) {
      const open = easeInOut(phase(u, 0.1, 0.28)) * 0.36
      const jolt = bump(phase(u, 0.1, 0.18)) * 0.05
      piles.forEach((pile, i) => pile.position.set(x(i) + (i <= split ? -1 : 1) * open, jolt, 0))
      halves.forEach(({ half, middle }, side) => half.position.set(middle + (side === 0 ? -1 : 1) * open, jolt, 0))
      const fall = phase(u, 0, 0.1)
      cut.position.set((x(split) + x(split + 1)) / 2, lerp(3.6, 0.72, fall * fall) + easeInOut(phase(u, 0.24, 0.42)) * 4, 0)
      cut.visible = u > 0 && u < 0.42
      cut.scale.setScalar(1 - phase(u, 0.36, 0.42) * 0.4)
      pieces.forEach(({ seat, gem }, side) => {
        const born = phase(u, 0.28 + side * 0.08, 0.46 + side * 0.08)
        seat.visible = born > 0
        seat.position.copy(homes[side])
        seat.position.x += (side === 0 ? -1 : 1) * open
        seat.position.y -= (1 - settle(born)) * 0.9
        seat.scale.setScalar(0.4 + 0.6 * settle(born))
        gem.rotation.y = drift * 0.3 + side
        glow(gem, theme.accent, 0.06 + bump(born) * 0.6)
        const { limb, spark, way, shape } = arms[side]
        const grown = easeInOut(phase(u, 0.52, 0.74))
        limb.position.x = (side === 0 ? -1 : 1) * open * (1 - grown * 0.4)
        limb.lay(shape, grown)
        follow(spark, way, grown, grown, theme.gold)
      })
      const joined = phase(u, 0.7, 0.88)
      total.seat.visible = joined > 0
      total.seat.position.copy(peak)
      total.seat.scale.setScalar(Math.max(0.001, 0.4 + settle(joined) * 0.6))
      total.gem.rotation.y = -drift * 0.3
      glow(total.gem, theme.accent, 0.1 + bump(phase(u, 0.7, 1)) * 0.8)
    },
  }
}

/* ---------- 网格：三個合法來源流進目前格，最大正方形浮起，兩條路線不能佔同一格 ---------- */

function grid(p: HeroPalette): Hero {
  const { cells } = SPEC.grid
  const { side, bottomRight } = solveMaxSquare(cells)
  const size = cells.length
  const value = squareValue(cells)
  const corner = findCorner(value, side, size)
  const group = new Group()
  const unit = 1.12
  const at = (r: number, c: number) => v((c - (size - 1) / 2) * unit, 0, (r - (size - 1) / 2) * unit)
  const brass = p.brass()
  const wide = unit * size + 0.34
  const slab = p.carve(facet(tileGeometry(wide, 0.34, wide, 0.06), 3, 0, 0.24), p.shade('stone'))
  slab.position.y = -0.18
  const frame = brassFrame(p, wide, wide, 0.4)
  frame.position.y = -0.16
  const legs = feet(p, wide - 0.5, wide - 0.5, 0.5)
  legs.position.y = -0.84
  group.add(slab, frame, legs)
  const tones = [p.shade('stone'), p.pale('stone'), p.soft('stone'), p.bold('stone')]
  const studs = p.crystal()
  const tiles = cells.map((row, r) => row.map((free, c) => {
    const tile = new Group()
    const block = p.carve(facet(tileGeometry(unit - 0.09, 0.3, unit - 0.09, 0.08), r * size + c + 2, 0, 0.26), free ? tones[Math.min(3, value(r, c))] : tones[0])
    tile.add(block)
    const crown: Mesh[] = []
    if (free) {
      // 邊長幾格，石面就嵌幾顆晶體。
      const count = value(r, c)
      for (let k = 0; k < count; k++) {
        const angle = (k / count) * Math.PI * 2 + 0.5
        const stud = p.carve(crystalGeometry(0.11, r * 9 + c + k, 1.1), studs)
        stud.position.set(count === 1 ? 0 : Math.cos(angle) * 0.19, 0, count === 1 ? 0 : Math.sin(angle) * 0.19)
        crown.push(stud)
        tile.add(stud)
      }
    } else {
      // 擋住的格低一階，蓋著交叉銅柵。
      for (const lean of [-1, 1]) {
        const bar = p.carve(facet(tileGeometry(unit * 1.12, 0.05, 0.07, 0.015), 5, 0, 0.06), brass)
        bar.position.y = 0.17
        bar.rotation.y = (lean * Math.PI) / 4
        tile.add(bar)
      }
      const boss = p.carve(facet(loft([[0.14, 0.13, 0.13], [0.22, 0.13, 0.13], [0.26, 0.07, 0.07]], 8), 3, 0, 0.1), brass)
      tile.add(boss)
    }
    group.add(tile)
    return { tile, block, crown }
  }))
  // 最大正方形升起時套著的銅框。
  const halo = brassFrame(p, unit * side + 0.06, unit * side + 0.06, 0.16)
  halo.position.copy(at(corner.r - (side - 1) / 2, corner.c - (side - 1) / 2))
  group.add(halo)
  // 單調路線：只走通行格；第二條在會撞上第一條的格子改道。
  const routes = [[[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [4, 1], [4, 2]], [[0, 2], [0, 3], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4]]]
  const walkers = routes.map((_, i) => {
    const piece = chessman(p, i === 0 ? p.pale('stone') : p.deep('stone'), i + 4, 1.05)
    piece.scale.setScalar(0.8)
    group.add(piece)
    return piece
  })
  const sparks = [new Spark(0.14), new Spark(0.14), new Spark(0.14)]
  group.add(...sparks)
  const inSquare = (r: number, c: number) => bottomRight !== null && r > corner.r - side && r <= corner.r && c > corner.c - side && c <= corner.c
  const goal = v(0, 0)

  return {
    group,
    seconds: 7,
    size: { width: 9.6, height: 8, y: 0.2 },
    parts: tiles.flat().map(({ tile }) => [tile]),
    pose(u, theme) {
      const lifted = settle(phase(u, 0.5, 0.66))
      let deck = 0
      tiles.forEach((row, r) => row.forEach(({ tile, block, crown }, c) => {
        const free = cells[r][c] === 1
        const t = phase(u, 0.02 + (r + c) * 0.045, 0.14 + (r + c) * 0.045)
        const high = free ? 1 + (value(r, c) - 0.6) * 0.62 * settle(t) : 0.45
        block.scale.y = high
        block.position.y = 0.15 * high
        tile.position.copy(at(r, c)).setY(inSquare(r, c) ? lifted * 0.55 : 0)
        crown.forEach((stud) => {
          stud.position.y = 0.3 * high + 0.03
          stud.scale.setScalar(Math.max(0.001, settle(t)))
        })
        if (r === corner.r && c === corner.c) deck = tile.position.y
        glow(block, theme.accent, (free ? bump(t) * 0.3 : 0) + (inSquare(r, c) ? clamp(lifted) * 0.1 : 0))
      }))
      halo.visible = lifted > 0
      halo.position.y = deck + 0.02
      const flow = phase(u, 0.36, 0.5)
      ;[[-1, 0], [0, -1], [-1, -1]].forEach(([dr, dc], i) => {
        const from = at(corner.r + dr, corner.c + dc).setY(0.9)
        sparks[i].ride(from, goal.copy(at(corner.r, corner.c)).setY(0.9), flow, theme.gold, 0.7)
      })
      const walk = phase(u, 0.6, 0.98)
      const floor = (cell: number[]) => tiles[cell[0]][cell[1]].tile.position.y + 0.3 * tiles[cell[0]][cell[1]].block.scale.y
      walkers.forEach((piece, i) => {
        const route = routes[i]
        const far = walk * (route.length - 1)
        const step = Math.min(route.length - 2, Math.floor(far))
        const t = easeInOut(far - step)
        const [a, b] = [route[step], route[step + 1]]
        piece.position.lerpVectors(at(a[0], a[1]), at(b[0], b[1]), t)
        piece.position.y = lerp(floor(a), floor(b), t) + bump(t) * 0.35
        piece.rotation.x = Math.sin(t * Math.PI * 2) * 0.08
      })
    },
  }
}

function findCorner(value: (r: number, c: number) => number, side: number, size: number): { r: number; c: number } {
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (value(r, c) === side) return { r, c }
  return { r: size - 1, c: size - 1 }
}

/* ---------- 樹的兩課共用骨架 ---------- */

interface TreePiece {
  group: Group
  gems: Mesh[]
  spots: Vector3[]
  limbs: { limb: Limb; shape: LimbShape; way: CubicBezierCurve3; child: number; parent: number }[]
  depth: number[]
  deepest: number
  /** 整棵樹長出來的進度 0..1。 */
  grow(t: number): void
}

/** 根在上、枝往下垂的一棵樹。 */
function treePiece(p: HeroPalette, parent: readonly number[], gemOf: (id: number) => Mesh, limbEnd: number): TreePiece {
  const layout = layoutRootedTree(buildRootedTree(parent, parent.map(() => 1)))
  const spots = treeSpots(layout, 7, 1.42, 0.3)
  const depth: number[] = []
  for (const node of layout.nodes) depth[node.id] = node.depth
  for (const spot of spots) spot.y += 0.9
  const group = new Group()
  const bark = p.deep('bark')
  const limbs = layout.edges.map(({ a: up, b: child }) => {
    const shape = bough(spots[up].clone().setY(spots[up].y - 0.12), spots[child].clone().setY(spots[child].y + limbEnd), 0.17 - depth[up] * 0.03, 0.1 - depth[up] * 0.015, 0.34)
    const limb = new Limb(bark, child * 3 + 5, { segments: 11, sides: 7, rough: 0.34 })
    group.add(limb)
    return { limb, shape, way: new CubicBezierCurve3(...shape.path), child, parent: up }
  })
  const gems = parent.map((_, id) => {
    const gem = gemOf(id)
    gem.position.copy(spots[id])
    group.add(gem)
    return gem
  })
  return {
    group, gems, spots, limbs, depth, deepest: layout.maxDepth,
    grow(t) {
      for (const { limb, shape, child } of limbs) limb.lay(shape, easeInOut(phase(t, (depth[child] - 1) * 0.2, 0.4 + (depth[child] - 1) * 0.2)))
    },
  }
}

/* ---------- 换根基础：第一遍往上收、第二遍往下補 ---------- */

function basic(p: HeroPalette): Hero {
  const { parent } = SPEC.basic
  const brass = p.brass()
  const tree = treePiece(p, parent, (id) => {
    const gem = p.carve(jewelGeometry(0.36, id + 2, 1.3), id % 2 === 0 ? p.bold('crystal') : p.soft('crystal'))
    const cap = p.carve(collarGeometry(0.18, 0.2, id), brass)
    cap.position.y = 0.4
    gem.add(cap)
    return gem
  }, 0.46)
  // 吊著整棵樹的銅環：與換根家族同一種掛法。
  const top = tree.spots[0]
  const ring = p.carve(facet(new TorusGeometry(0.2, 0.045, 7, 18), 3, 0, 0.05), brass)
  ring.position.copy(top).y += 0.92
  const cord = new Rod(brass, 0.022, 6)
  cord.place(v(top.x, top.y + 0.55, top.z), v(top.x, top.y + 0.74, top.z))
  tree.group.add(ring, cord)
  const sizes = parent.map(() => 1)
  for (let id = parent.length - 1; id > 0; id--) sizes[parent[id]] += sizes[id]
  const sparks = tree.limbs.map((limb) => {
    const pair = [new Spark(0.12), new Spark(0.12)]
    tree.group.add(...pair)
    return { ...limb, up: pair[0], down: pair[1] }
  })
  const grow = (size: number) => 0.72 + Math.cbrt(size / parent.length) * 0.62

  return {
    group: tree.group,
    seconds: 8,
    size: { width: 9.6, height: 7.4, y: 3.2 },
    parts: tree.gems.map((gem) => [gem]),
    pose(whole, theme, drift) {
      const sprout = phase(whole, 0, 0.2)
      const u = phase(whole, 0.2, 1)
      tree.grow(sprout)
      const levels = tree.deepest
      const upward = (level: number) => turn(phase(u, 0, 0.48), levels - level, levels, 0)
      const downward = (level: number) => turn(phase(u, 0.52, 0.98), level - 1, levels, 0)
      for (const { child, limb, way, up: rising, down: falling } of sparks) {
        const level = tree.depth[child]
        const rise = easeInOut(upward(level))
        const fall = easeInOut(downward(level))
        follow(rising, way, 1 - rise, rise, theme.source)
        follow(falling, way, fall, fall, theme.gold)
        // 兩遍各在枝條上留下餘光：先冷後暖。
        const warm = bump(clamp(downward(level) * 0.8))
        glow(limb, warm > 0 ? theme.gold : theme.source, Math.max(bump(clamp(upward(level))) * 0.3, warm * 0.35))
      }
      tree.gems.forEach((gem, id) => {
        const level = tree.depth[id]
        // 子樹量收齊之後才長大；第二遍到達時再亮一次。
        const full = level === levels || sizes[id] === 1 ? 1 : easeOut(phase(upward(level + 1), 0.7, 1))
        const reached = level === 0 ? phase(u, 0.48, 0.54) : phase(downward(level), 0.75, 1)
        const born = easeOut(phase(sprout, level * 0.2, level * 0.2 + 0.35))
        gem.visible = born > 0
        gem.scale.setScalar((0.5 + 0.5 * born) * (lerp(grow(1), grow(sizes[id]), full) + bump(reached) * 0.12))
        gem.rotation.y = Math.sin(drift * 0.6 + id) * 0.25
        const heat = Math.max(bump(full) * 0.6, bump(reached) * 0.8)
        glow(gem, reached > 0 ? theme.gold : theme.accent, Math.max(heat, reached >= 1 ? 0.16 : 0.08))
      })
    },
  }
}

/** 光點沿枝條走，而不是在兩個節點之間抄直線。 */
function follow(spark: Spark, way: CubicBezierCurve3, at: number, t: number, color: Color): void {
  spark.visible = t > 0 && t < 1
  if (!spark.visible) return
  way.getPoint(clamp(at), spark.position)
  spark.position.z += 0.2
  spark.material.color.copy(color)
  spark.rotation.y = t * 9
}

/* ---------- 树上选点：相鄰的兩個不能同選 ---------- */

function select(p: HeroPalette): Hero {
  const { parent, weight } = SPEC.select
  const { chosen } = solveTreeIndependentSet(buildRootedTree(parent, weight))
  const brass = p.brass()
  const cradle = p.soft()
  const tree = treePiece(p, parent, (id) => p.carve(crystalGeometry(0.42, id + 2, 1.2), p.crystal()), -0.42)
  // 樹幹托住根：兩股纏繞，腳下是岩座。
  const trunk = p.deep('bark')
  const top = tree.spots[0]
  const strands = [0.4, 3.4].map((start, i) => {
    const limb = new Limb(trunk, i * 9 + 60, { segments: 13, sides: 8, rough: 0.36 })
    const shape: LimbShape = {
      path: [
        v(Math.cos(start) * 0.36, -1.15, Math.sin(start) * 0.3 - 0.75),
        v(0.6 + Math.cos(start + 1.7) * 0.25, 0.6, -0.95 + Math.sin(start + 1.7) * 0.2),
        v(-0.75 + i * 0.35, 2.2, -0.95),
        v(top.x + (i - 0.5) * 0.1, top.y - 0.62, top.z),
      ],
      from: 0.42,
      to: 0.17,
    }
    tree.group.add(limb)
    return { limb, shape }
  })
  const base = new Group()
  base.add(masonry(p.shade('stone'), p.soft('stone'), brass, 1.7, 12), ...roots(trunk, 7, 0.85, 1.2, 0.3, 9))
  base.position.set(0, -1.6, -0.75)
  tree.group.add(base)
  const bowls = parent.map((_, id) => {
    const holder = new Group()
    const rim = p.carve(rimGeometry(0.5, 0.05), brass)
    const collar = p.carve(collarGeometry(0.15, 0.17, id), brass)
    collar.position.y = -0.4
    holder.add(p.carve(bowlGeometry(0.5, id + 4), cradle), rim, collar)
    holder.position.copy(tree.spots[id]).y -= 0.2
    tree.group.add(holder)
    return holder
  })
  const order = parent.map((_, id) => id).toSorted((a, b) => tree.depth[b] - tree.depth[a] || a - b)

  return {
    group: tree.group,
    seconds: 7,
    size: { width: 9.6, height: 7.6, y: 1.95 },
    parts: tree.gems.map((gem, id) => [gem, bowls[id]]),
    pose(whole, theme, drift) {
      const sprout = phase(whole, 0, 0.26)
      const u = phase(whole, 0.26, 1)
      strands.forEach(({ limb, shape }) => limb.lay(shape, easeInOut(phase(sprout, 0, 0.45))))
      tree.grow(phase(sprout, 0.3, 1))
      const taken = parent.map(() => 0)
      order.forEach((id, i) => {
        const t = turn(u, i, order.length)
        taken[id] = chosen.has(id) ? easeOut(phase(t, 0.1, 0.9)) : 0
        const asked = chosen.has(id) ? 0 : bump(phase(t, 0, 1))
        const born = easeOut(phase(sprout, 0.4 + tree.depth[id] * 0.14, 0.7 + tree.depth[id] * 0.14))
        const gem = tree.gems[id]
        gem.visible = bowls[id].visible = born > 0
        gem.scale.setScalar((0.5 + 0.5 * born) * (0.58 + taken[id] * (0.36 + weight[id] * 0.045) + asked * 0.24))
        gem.position.copy(tree.spots[id]).y += taken[id] * (0.2 + Math.sin(drift * 1.2 + id) * 0.03)
        gem.rotation.y = taken[id] * Math.PI + drift * 0.2 * taken[id]
        // 沒選的先被試一次：相鄰的已選，所以退回。
        glow(gem, chosen.has(id) ? theme.accent : theme.invalid, chosen.has(id) ? 0.06 + taken[id] * 0.75 : asked * 0.8)
        bowls[id].scale.setScalar((0.6 + 0.4 * born) * (0.88 + taken[id] * 0.26))
      })
      for (const { limb, child, parent: up } of tree.limbs) glow(limb, theme.accent, Math.max(taken[child], taken[up]) * 0.14)
    },
  }
}

/* ---------- 棋盘状压：上一行的擺法決定這一行哪些能放 ---------- */

function board(p: HeroPalette): Hero {
  const { size, above } = SPEC.board
  const bits = (mask: number) => Array.from({ length: size }, (_, c) => c).filter((c) => (mask >> c) & 1)
  const tries = boardTries()
  const group = new Group()
  const unit = 1.2
  const x = (c: number) => (c - (size - 1) / 2) * unit
  const levels = [{ y: 1.85, z: -1.3 }, { y: 0.1, z: 1.05 }]
  const light = p.pale('stone')
  const dark = p.bold('stone')
  const long = unit * size + 0.36
  // 兩行棋盤架在同一座石階上：上一行高、這一行低。
  for (const side of [-1, 1]) {
    const column = pedestal(p, p.soft('stone'), 2.35, 0.42, side + 4)
    column.position.set(side * (long / 2 - 0.5), -0.72, levels[0].z)
    group.add(column)
  }
  const legs = feet(p, long - 0.5, unit - 0.1, 0.5)
  legs.position.set(0, -0.62, levels[1].z)
  group.add(legs)
  const tiles = levels.map(({ y, z }, row) => {
    const slab = p.carve(facet(tileGeometry(long, 0.28, unit + 0.36, 0.05), row + 3, 0, 0.24), p.deep('stone'))
    slab.position.set(0, y - 0.18, z)
    const frame = brassFrame(p, long, unit + 0.36, 0.3)
    frame.position.copy(slab.position)
    group.add(slab, frame)
    return Array.from({ length: size }, (_, c) => {
      const tile = p.carve(facet(tileGeometry(unit - 0.1, 0.24, unit - 0.1, 0.07), row * size + c + 2, 0, 0.2), (row + c) % 2 === 0 ? light : dark)
      tile.position.set(x(c), y, z)
      group.add(tile)
      return tile
    })
  })
  const king = (seed: number) => {
    const piece = chessman(p, p.pale('stone'), seed, 1.4)
    group.add(piece)
    return piece
  }
  const held = bits(above).map((c) => {
    const piece = king(c + 3)
    piece.position.set(x(c), levels[0].y + 0.12, levels[0].z)
    return piece
  })
  const placed = tries.map((mask) => bits(mask).map((c) => ({ piece: king(c + 9), c })))
  const clashes = tries.map((mask) => bits(mask).flatMap((c) => bits(above).filter((k) => Math.abs(k - c) <= 1).map((k) => {
    const rod = new Rod(p.deep(), 0.05, 6)
    group.add(rod)
    return { rod, a: v(x(k), levels[0].y + 0.5, levels[0].z + 0.3), b: v(x(c), levels[1].y + 0.9, levels[1].z) }
  })))
  const reach = new Set(bits(above).flatMap((c) => [c - 1, c, c + 1]))

  return {
    group,
    seconds: 6,
    size: { width: 8.8, height: 7, y: 1.3 },
    parts: [
      ...tiles[0].map((tile, c) => [tile, ...held.filter((_, k) => bits(above)[k] === c)]),
      ...tiles[1].map((tile, c) => [tile, ...placed.at(-1)!.filter((king) => king.c === c).map((king) => king.piece)]),
    ],
    pose(u, theme) {
      const cast = easeOut(phase(u, 0, 0.12))
      held.forEach((piece) => piece.scale.setScalar(1))
      tiles[1].forEach((tile, c) => {
        const blocked = reach.has(c) ? cast : 0
        tile.position.y = levels[1].y - blocked * 0.09
        glow(tile, blocked > 0 ? theme.invalid : theme.accent, blocked * 0.34)
      })
      const after = phase(u, 0.12, 1)
      placed.forEach((row, i) => {
        const t = turn(after, i, placed.length)
        const last = i === placed.length - 1
        const down = easeOut(phase(t, 0, 0.35))
        const away = last ? 0 : easeInOut(phase(t, 0.76, 1))
        for (const { piece, c } of row) {
          piece.visible = down > 0 && away < 1
          piece.position.set(x(c), levels[1].y + 0.12 + (1 - down) * 1.6 + away * 1.4, levels[1].z + away * 0.8)
          piece.scale.setScalar(Math.max(0.001, (0.6 + 0.4 * down) * (1 - away * 0.5)))
          piece.rotation.z = away * 0.9
          for (const part of piece.children) glow(part as Mesh, last ? theme.accent : theme.invalid, last ? bump(phase(t, 0.3, 1)) * 0.5 : clamp(phase(t, 0.35, 0.5)) * 0.7)
        }
        for (const { rod, a, b } of clashes[i]) {
          rod.place(a, b, easeInOut(phase(t, 0.32, 0.55)) * (away > 0 ? 0 : 1))
          glow(rod, theme.invalid, 0.8)
        }
      })
    },
  }
}

/** 主視覺換成立體畫面的課；其餘課程沿用原圖。 */
export const LESSON_SCENES = {
  'a/01': hero(LESSON_NODES['a/01'], zeroOne, { pitch: 0.5, yaw: 0.22, floor: null }),
  'b/lcs': hero(LESSON_NODES['b/lcs'], lcs, { pitch: 0.16, yaw: 0.12, floor: null }),
  'c/stone': hero(LESSON_NODES['c/stone'], stone, { pitch: 0.26, yaw: 0.16 }),
  'd/grid': hero(LESSON_NODES['d/grid'], grid, { pitch: 0.72, yaw: 0.42, floor: -0.34 }),
  'e/basic': hero(LESSON_NODES['e/basic'], basic, { pitch: 0.12, floor: null }),
  'f/select': hero(LESSON_NODES['f/select'], select, { pitch: 0.16, floor: -1.6 }),
  'g/board': hero(LESSON_NODES['g/board'], board, { pitch: 0.42, yaw: 0.2, floor: null }),
} satisfies Record<keyof typeof LESSON_NODES, SceneFactory<HeroProps>>
