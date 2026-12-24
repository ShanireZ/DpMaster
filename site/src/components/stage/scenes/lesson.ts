import { BoxGeometry, CatmullRomCurve3, CylinderGeometry, Group, Mesh, QuadraticBezierCurve3, Vector3 } from 'three'
import { solveZeroOneKnapsack } from '../../../algorithms/knapsack/index.ts'
import { solveMaxSquare } from '../../../algorithms/max-square/index.ts'
import { solveStoneMerge } from '../../../algorithms/stone-merge/index.ts'
import { buildRootedTree, layoutRootedTree, solveTreeIndependentSet } from '../../../algorithms/tree-dp/index.ts'
import { boardTries, lcsPairs, LESSON_NODES, SPEC, squareValue } from '../heroNodes.ts'
import type { HeroProps } from '../stageTypes.ts'
import { clamp, easeInOut, easeOut, facet, lerp, loft, phase, Rod, tileGeometry } from '../kit.ts'
import type { SceneFactory } from '../kit.ts'
import { gemGeometry, glow, hero, Spark, Stem, treeSpots } from './hero.ts'
import type { Hero, HeroPalette } from './hero.ts'

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z)
const turn = (u: number, i: number, n: number, rest = 0.08) => phase(u, (i / n) * (1 - rest), ((i + 1) / n) * (1 - rest))
const bump = (t: number) => Math.sin(Math.PI * t)

/* ---------- 01 背包：同一格有「不取」與「取」兩個來源，較大的寫進下一行 ---------- */

function zeroOne(p: HeroPalette): Hero {
  const { items, capacity } = SPEC.zeroOne
  const rows = [0, 1, 2].map((used) => Array.from({ length: capacity + 1 }, (_, j) => solveZeroOneKnapsack(items.slice(0, used), j).value))
  const gap = 1.04
  const group = new Group()
  const x = (j: number) => (j - capacity / 2) * gap
  const rowAt = (row: number) => ({ y: 2.5 - row * 1.25, z: -1.35 + row * 1.35 })
  const rise = (value: number) => 1 + value * 0.42
  const faces = [p.pale(), p.soft(), p.bold()]
  const cells = rows.map((row, r) => {
    const { y, z } = rowAt(r)
    const shelf = p.carve(facet(new BoxGeometry(gap * 6 + 0.3, 0.2, 1.14, 6, 1, 1), r + 2, 0.05, 0.2), p.deep())
    shelf.position.set(0, y - 0.24, z)
    group.add(shelf)
    return row.map((_, j) => {
      const cell = p.carve(facet(tileGeometry(0.88, 0.26, 0.88, 0.08), r * 6 + j + 3, 0, 0.22), faces[r])
      group.add(cell)
      return cell
    })
  })
  const place = (r: number, j: number, value: number) => {
    const { y, z } = rowAt(r)
    const high = rise(value)
    cells[r][j].scale.y = high
    cells[r][j].position.set(x(j), y - 0.14 + 0.13 * high, z)
  }
  const top = (r: number, j: number) => v(x(j), rowAt(r).y - 0.14 + 0.26 * rise(rows[r][j]) + 0.06, rowAt(r).z)
  const winner = p.pale()
  const loser = p.deep()
  const moves = items.flatMap((item, i) => Array.from({ length: capacity + 1 }, (_, j) => {
    const taken = j >= item.w && rows[i][j - item.w] + item.v > rows[i][j]
    const sources = [{ from: j, chosen: !taken }, ...(j >= item.w ? [{ from: j - item.w, chosen: taken }] : [])]
    return {
      row: i + 1,
      j,
      arcs: sources.map(({ from, chosen }) => {
        const a = top(i, from)
        const b = top(i + 1, j)
        const mid = a.clone().lerp(b, 0.5)
        mid.y += 0.85
        mid.z += 0.5
        const arc = new Stem(new QuadraticBezierCurve3(a, mid, b), chosen ? 0.06 : 0.036, chosen ? winner : loser, 12, 5)
        group.add(arc)
        return { arc, chosen }
      }),
    }
  }))

  return {
    group,
    seconds: 8,
    size: { width: 8.9, height: 7, y: 1.2 },
    parts: cells.flat().map((cell) => [cell]),
    pose(u, theme) {
      rows[0].forEach((value, j) => place(0, j, value))
      moves.forEach(({ row, j, arcs }, i) => {
        const t = turn(u, i, moves.length, 0.04)
        const written = easeOut(phase(t, 0.5, 1))
        place(row, j, rows[row][j] * written)
        glow(cells[row][j], theme.accent, bump(written) * 0.7)
        for (const { arc, chosen } of arcs) {
          // 最後一格的兩條來源留在畫面上，靜止時仍看得到「兩選一」。
          const keep = i === moves.length - 1
          arc.grow(t >= 1 && !keep ? 0 : easeInOut(phase(t, 0, 0.5)))
          glow(arc, theme.accent, chosen ? 0.35 : 0)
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
  const gap = 1.12
  const x = (i: number) => (i - (first.length - 1) / 2) * gap
  const track = (y: number, z: number, count: number) => {
    const rod = new Rod(p.soft(), 0.06, 6)
    rod.place(v(x(-0.8), y, z), v(x(count - 0.3), y, z))
    const tip = p.carve(facet(new CylinderGeometry(0, 0.17, 0.4, 6), 3), p.soft())
    tip.position.set(x(count - 0.2), y, z)
    tip.rotation.z = -Math.PI / 2
    group.add(rod, tip)
    return Array.from({ length: count }, (_, i) => {
      const gem = p.carve(gemGeometry(0.34, i + y * 10, 1.25), p.pale())
      gem.position.set(x(i), y, z)
      group.add(gem)
      return gem
    })
  }
  const upper = track(3.5, -0.35, first.length)
  const lower = track(0.75, 0.35, second.length)
  const bridge = (a: number, b: number, radius: number, material = p.bold()) => {
    const from = upper[a].position.clone().setY(3.08)
    const to = lower[b].position.clone().setY(1.17)
    const curve = new CatmullRomCurve3([from, v(from.x, 2.55, -0.2), v(to.x, 1.7, 0.2), to])
    const stem = new Stem(curve, radius, material, 12, 6, a + b)
    group.add(stem)
    return stem
  }
  const good = kept.map((pair) => ({ ...pair, stem: bridge(pair.a, pair.b, 0.085) }))
  const bad = crossing.map((pair) => ({ ...pair, stem: bridge(pair.a, pair.b, 0.05, p.deep()) }))
  const order = good.flatMap((pair, i) => (bad[i - 1] ? [{ ...bad[i - 1], good: false }, { ...pair, good: true }] : [{ ...pair, good: true }]))

  return {
    group,
    seconds: 5.6,
    size: { width: 9, height: 6, y: 2.1 },
    parts: [...good.map(({ stem }) => [stem]), ...upper.map((gem) => [gem]), ...lower.map((gem) => [gem])],
    pose(u, theme) {
      const lit = [new Array<number>(first.length).fill(0), new Array<number>(second.length).fill(0)]
      order.forEach(({ a, b, stem, good: stays }, i) => {
        const t = turn(u, i, order.length)
        const drawn = easeInOut(phase(t, 0, 0.55))
        const gone = stays ? 0 : phase(t, 0.72, 1)
        stem.grow(drawn * (gone >= 1 ? 0 : 1))
        stem.scale.setScalar(1)
        stem.position.z = gone * 1.2
        glow(stem, stays ? theme.accent : theme.invalid, stays ? bump(phase(t, 0.4, 1)) * 0.5 : drawn * 0.8)
        const on = stays ? phase(t, 0.3, 0.7) : 0
        lit[0][a] = Math.max(lit[0][a], on)
        lit[1][b] = Math.max(lit[1][b], on)
      })
      ;[upper, lower].forEach((gems, side) => gems.forEach((gem, i) => {
        gem.scale.setScalar(0.86 + lit[side][i] * 0.26)
        glow(gem, theme.accent, lit[side][i] * 0.45)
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
  const gap = 1.02
  const x = (i: number) => (i - last / 2) * gap
  const blocks = values.map((value, i) => {
    const high = 0.7 + value * 0.1
    const block = p.carve(facet(loft([[0, 0.47, 0.47], [high - 0.12, 0.49, 0.49], [high, 0.4, 0.4]], 4, Math.PI / 4), i + 2, 0.02, 0.24), i <= split ? p.bold() : p.soft())
    // loft 的四邊形以對角線為半徑，換算回與鄰格相接的邊長。
    block.scale.set(1.42, 1, 1.5)
    group.add(block)
    return block
  })
  const cut = p.carve(facet(new BoxGeometry(0.07, 2.2, 1.5), 4), p.pale())
  group.add(cut)
  const pieces = sizes.map((cost, side) => {
    const gem = p.carve(gemGeometry(radius(cost), side + 5, 1.4), side === 0 ? p.bold() : p.soft())
    group.add(gem)
    return gem
  })
  const total = p.carve(gemGeometry(radius(whole), 9, 1.45), p.pale())
  group.add(total)
  const mid = (from: number, to: number) => (x(from) + x(to)) / 2
  const homes = [v(mid(0, split), 2.35), v(mid(split + 1, last), 2.35)]
  const peak = v((x(split) + x(split + 1)) / 2, 3.75)
  const arms = homes.map((home, side) => {
    const a = home.clone().setY(home.y + 0.5)
    const stem = new Stem(new QuadraticBezierCurve3(a, v(lerp(home.x, peak.x, 0.12), 3.9), peak.clone().add(v(side === 0 ? -0.4 : 0.4, 0))), 0.075, p.deep(), 12, 6, side + 3)
    group.add(stem)
    return stem
  })
  const at = v(0, 0)

  return {
    group,
    seconds: 5.4,
    size: { width: 8.6, height: 6.6, y: 2.05 },
    parts: [...blocks, ...pieces, total].map((mesh) => [mesh]),
    pose(u, theme) {
      const open = easeInOut(phase(u, 0.06, 0.26)) - easeInOut(phase(u, 0.82, 0.98)) * 0.6
      blocks.forEach((block, i) => block.position.set(x(i) + (i <= split ? -1 : 1) * open * 0.34, 0, 0))
      const fall = easeOut(phase(u, 0, 0.12))
      cut.position.set((x(split) + x(split + 1)) / 2, lerp(3.4, 1, fall) + phase(u, 0.26, 0.4) * 2.8, 0)
      cut.visible = u > 0 && u < 0.4
      pieces.forEach((gem, side) => {
        const born = easeOut(phase(u, 0.26 + side * 0.08, 0.44 + side * 0.08))
        const join = easeInOut(phase(u, 0.56, 0.76))
        const home = at.copy(homes[side])
        home.x += (side === 0 ? -1 : 1) * open * 0.34
        home.y -= (1 - born) * 1.2
        gem.position.copy(home)
        gem.scale.setScalar(Math.max(0.001, born * (1 - join * 0.28)))
        glow(gem, theme.accent, bump(born) * 0.5)
        arms[side].grow(easeInOut(phase(u, 0.5, 0.74)))
      })
      const whole01 = easeOut(phase(u, 0.7, 0.86))
      total.position.copy(peak)
      total.scale.setScalar(Math.max(0.001, whole01 + bump(whole01) * 0.18))
      glow(total, theme.accent, bump(phase(u, 0.7, 1)) * 0.7)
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
  const slab = p.carve(facet(new BoxGeometry(unit * size + 0.4, 0.3, unit * size + 0.4, 5, 1, 5), 3, 0.05, 0.2), p.deep())
  slab.position.y = -0.18
  group.add(slab)
  const open = p.soft()
  const shut = p.shade()
  const tiles = cells.map((row, r) => row.map((free, c) => {
    const tile = p.carve(facet(tileGeometry(unit - 0.1, 0.3, unit - 0.1, 0.08), r * size + c + 2, 0, 0.2), free ? p.bold() : shut)
    if (free && value(r, c) < side) tile.material = value(r, c) > 1 ? p.bold() : open
    group.add(tile)
    return tile
  }))
  // 單調路線：只走通行格；第二條在會撞上第一條的格子改道。
  const routes = [[[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [4, 1], [4, 2]], [[0, 2], [0, 3], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4]]]
  const walkers = routes.map((_, i) => {
    const gem = p.carve(gemGeometry(0.27, i + 4, 1.3), p.pale())
    group.add(gem)
    return gem
  })
  const sparks = [new Spark(0.14), new Spark(0.14), new Spark(0.14)]
  group.add(...sparks)
  const inSquare = (r: number, c: number) => bottomRight !== null && r > corner.r - side && r <= corner.r && c > corner.c - side && c <= corner.c
  const goal = v(0, 0)

  return {
    group,
    seconds: 6.4,
    size: { width: 9.8, height: 8, y: 0.3 },
    parts: tiles.flat().map((tile) => [tile]),
    pose(u, theme) {
      const lifted = easeInOut(phase(u, 0.5, 0.66))
      tiles.forEach((row, r) => row.forEach((tile, c) => {
        const free = cells[r][c] === 1
        const t = easeOut(phase(u, 0.02 + (r + c) * 0.045, 0.12 + (r + c) * 0.045))
        const high = free ? 1 + (value(r, c) - 0.6) * 0.75 * t : 0.55
        tile.scale.y = high
        tile.position.copy(at(r, c)).setY(0.15 * high + (inSquare(r, c) ? lifted * 0.55 : 0))
        glow(tile, theme.accent, (free ? bump(t) * 0.35 : 0) + (inSquare(r, c) ? lifted * 0.22 : 0))
      }))
      const flow = phase(u, 0.36, 0.5)
      ;[[-1, 0], [0, -1], [-1, -1]].forEach(([dr, dc], i) => {
        const from = at(corner.r + dr, corner.c + dc).setY(0.9)
        sparks[i].ride(from, goal.copy(at(corner.r, corner.c)).setY(0.9), flow, theme.gold, 0.7)
      })
      const walk = phase(u, 0.6, 0.98)
      walkers.forEach((gem, i) => {
        const route = routes[i]
        const along = walk * (route.length - 1)
        const step = Math.min(route.length - 2, Math.floor(along))
        const t = easeInOut(along - step)
        const [a, b] = [route[step], route[step + 1]]
        const floor = (cell: number[]) => tiles[cell[0]][cell[1]].position.y + 0.15 * tiles[cell[0]][cell[1]].scale.y
        gem.position.lerpVectors(at(a[0], a[1]), at(b[0], b[1]), t)
        gem.position.y = lerp(floor(a), floor(b), t) + 0.42 + bump(t) * 0.3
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
  rods: { rod: Rod; child: number; parent: number }[]
  depth: number[]
  deepest: number
}

function treePiece(p: HeroPalette, parent: readonly number[], stretch: number): TreePiece {
  const layout = layoutRootedTree(buildRootedTree(parent, parent.map(() => 1)))
  const spots = treeSpots(layout, 7, 1.3, 0.24)
  for (const spot of spots) spot.y += 0.75
  const depth: number[] = []
  for (const node of layout.nodes) depth[node.id] = node.depth
  const group = new Group()
  const wood = p.pale()
  const rods = layout.edges.map(({ a: up, b: child }) => {
    const rod = new Rod(wood, 0.055, 6)
    rod.place(spots[up], spots[child])
    group.add(rod)
    return { rod, child, parent: up }
  })
  const gems = parent.map((_, id) => {
    const gem = p.carve(gemGeometry(0.36, id + 2, stretch), id % 2 === 0 ? p.bold() : p.soft())
    gem.position.copy(spots[id])
    group.add(gem)
    return gem
  })
  return { group, gems, spots, rods, depth, deepest: layout.maxDepth }
}

/* ---------- 换根基础：第一遍往上收、第二遍往下補 ---------- */

function basic(p: HeroPalette): Hero {
  const { parent } = SPEC.basic
  const tree = treePiece(p, parent, 1.2)
  const sizes = parent.map(() => 1)
  for (let id = parent.length - 1; id > 0; id--) sizes[parent[id]] += sizes[id]
  const sparks = tree.rods.map((rod) => {
    const pair = [new Spark(0.13), new Spark(0.13)]
    tree.group.add(...pair)
    return { ...rod, up: pair[0], down: pair[1] }
  })
  const grow = (size: number) => 0.72 + Math.cbrt(size / parent.length) * 0.7

  return {
    group: tree.group,
    seconds: 6,
    size: { width: 9.4, height: 6.8, y: 2.6 },
    parts: tree.gems.map((gem) => [gem]),
    pose(u, theme) {
      const levels = tree.deepest
      const upward = (level: number) => turn(phase(u, 0, 0.48), levels - level, levels, 0)
      const downward = (level: number) => turn(phase(u, 0.52, 0.98), level - 1, levels, 0)
      for (const { child, parent: up, up: rising, down: falling } of sparks) {
        const level = tree.depth[child]
        rising.ride(tree.spots[child], tree.spots[up], easeInOut(upward(level)), theme.source)
        falling.ride(tree.spots[up], tree.spots[child], easeInOut(downward(level)), theme.gold)
      }
      tree.gems.forEach((gem, id) => {
        const level = tree.depth[id]
        // 子樹量收齊之後才長大；第二遍到達時再亮一次。
        const full = level === levels || sizes[id] === 1 ? 1 : easeOut(phase(upward(level + 1), 0.7, 1))
        const reached = level === 0 ? phase(u, 0.48, 0.54) : phase(downward(level), 0.75, 1)
        gem.scale.setScalar(lerp(grow(1), grow(sizes[id]), full) + bump(reached) * 0.12)
        glow(gem, reached > 0 && reached < 1 ? theme.gold : theme.accent, Math.max(bump(full) * 0.6, bump(reached) * 0.6))
      })
    },
  }
}

/* ---------- 树上选点：相鄰的兩個不能同選 ---------- */

function select(p: HeroPalette): Hero {
  const { parent, weight } = SPEC.select
  const { chosen } = solveTreeIndependentSet(buildRootedTree(parent, weight))
  const tree = treePiece(p, parent, 1.1)
  const cradle = p.deep()
  const bowls = parent.map((_, id) => {
    const bowl = p.carve(facet(loft([[-0.34, 0.24, 0.24], [0, 0.56, 0.56], [0.02, 0.45, 0.45], [-0.12, 0.32, 0.32]], 9), id + 4, 0.01, 0.24), cradle)
    bowl.position.copy(tree.spots[id]).y -= 0.42
    tree.group.add(bowl)
    return bowl
  })
  const order = parent.map((_, id) => id).toSorted((a, b) => tree.depth[b] - tree.depth[a] || a - b)

  return {
    group: tree.group,
    seconds: 5.2,
    size: { width: 9.4, height: 6, y: 1.95 },
    parts: tree.gems.map((gem, id) => [gem, bowls[id]]),
    pose(u, theme) {
      const taken = parent.map(() => 0)
      order.forEach((id, i) => {
        const t = turn(u, i, order.length)
        taken[id] = chosen.has(id) ? easeOut(phase(t, 0.1, 0.9)) : 0
        const asked = chosen.has(id) ? 0 : bump(phase(t, 0, 1))
        const gem = tree.gems[id]
        gem.scale.setScalar(0.62 + taken[id] * (0.36 + weight[id] * 0.04) + asked * 0.22)
        gem.position.copy(tree.spots[id]).y += taken[id] * 0.16
        gem.rotation.y = taken[id] * Math.PI
        // 沒選的先被試一次：相鄰的已選，所以退回。
        glow(gem, chosen.has(id) ? theme.accent : theme.invalid, chosen.has(id) ? taken[id] * 0.55 : asked * 0.6)
      })
      bowls.forEach((bowl, id) => bowl.scale.setScalar(0.86 + taken[id] * 0.3))
      for (const { rod, child, parent: up } of tree.rods) {
        glow(rod, theme.accent, Math.max(taken[child], taken[up]) * 0.18)
      }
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
  const light = p.soft()
  const dark = p.bold()
  const tiles = levels.map(({ y, z }, row) => {
    const slab = p.carve(facet(new BoxGeometry(unit * size + 0.36, 0.24, unit + 0.36, 5, 1, 1), row + 3, 0.05, 0.22), p.deep())
    slab.position.set(0, y - 0.2, z)
    group.add(slab)
    return Array.from({ length: size }, (_, c) => {
      const tile = p.carve(facet(tileGeometry(unit - 0.1, 0.24, unit - 0.1, 0.07), row * size + c + 2, 0, 0.2), (row + c) % 2 === 0 ? light : dark)
      tile.position.set(x(c), y, z)
      group.add(tile)
      return tile
    })
  })
  const king = (seed: number) => {
    const piece = new Group()
    const body = p.carve(facet(loft([[0, 0.34, 0.34], [0.12, 0.36, 0.36], [0.24, 0.2, 0.2], [0.72, 0.15, 0.15], [0.84, 0.3, 0.3], [1.02, 0.24, 0.24]], 7), seed, 0.01, 0.24), p.pale())
    const crown = p.carve(gemGeometry(0.17, seed + 1, 1.3), p.pale())
    crown.position.y = 1.2
    piece.add(body, crown)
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
          piece.scale.setScalar(Math.max(0.001, down * (1 - away)))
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
  'f/select': hero(LESSON_NODES['f/select'], select, { pitch: 0.2, floor: null }),
  'g/board': hero(LESSON_NODES['g/board'], board, { pitch: 0.42, yaw: 0.2, floor: null }),
} satisfies Record<keyof typeof LESSON_NODES, SceneFactory<HeroProps>>
