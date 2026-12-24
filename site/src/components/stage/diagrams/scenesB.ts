import { Group } from 'three'
import { clamp, easeInOut, phase, Rod } from '../kit.ts'
import { glow, hero } from '../scenes/hero.ts'
import type { Hero, HeroPalette } from '../scenes/hero.ts'
import { pedestal, rail } from '../scenes/joinery.ts'
import { backPath, DATA, DIAGRAM_NODES, matches, rising } from './diagramNodes.ts'
import { solveLcs } from '../../../algorithms/lcs/index.ts'
import { bench, block, bump, cue, Duct, medal, over, seated, settle, shine, stack, stained, v } from './parts.ts'

/* ---------- 兩串字母，配對的管子不交叉 ---------- */

function setup(p: HeroPalette): Hero {
  const { first, second } = DATA.pair
  const pairs = matches(DATA.pair)
  const group = new Group()
  const brass = p.brass()
  const plain = p.deep('tile')
  const kept = p.pale('tile')
  const x = (i: number, count: number) => (i - (count - 1) / 2) * 1.3
  const upper = Array.from(first, (_, i) => {
    const piece = medal(p, 0.5, pairs.some((pair) => pair.a === i) ? kept : plain)
    piece.position.set(x(i, first.length), 3.3, -0.3)
    const cord = new Rod(brass, 0.028, 7)
    cord.place(v(piece.position.x, 4.24, -0.3), v(piece.position.x, 3.78, -0.3))
    group.add(piece, cord)
    return piece
  })
  group.add(rail(p, v(-4.75, 4.26, -0.3), v(4.75, 4.26, -0.3), 0.06))
  const sill = bench(p, 7.4, 1.2, p.shade('stone'), 0.3)
  sill.position.z = 0.3
  group.add(sill)
  const lower = Array.from(second, (_, i) => {
    const piece = medal(p, 0.5, pairs.some((pair) => pair.b === i) ? kept : plain)
    piece.position.set(x(i, second.length), 0.86, 0.3)
    const stand = pedestal(p, p.soft('stone'), 0.36, 0.34, i + 2)
    stand.position.set(piece.position.x, 0, 0.3)
    group.add(piece, stand)
    return piece
  })
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 4.72, 0.34, side + 6)
    post.position.set(side * 4.75, -0.56, -0.3)
    group.add(post)
  }
  const bridges = pairs.map(({ a, b }, k) => {
    const [from, to] = [upper[a].position, lower[b].position]
    const duct = new Duct(p, [v(from.x, 2.76, -0.1), v(from.x, 2.1, 0.2), v(to.x, 2.1, 0.5), v(to.x, 1.42, 0.36)], stained(p, 'chosen', 'paper'), 0.075, k + 2)
    group.add(duct)
    return duct
  })

  return {
    group,
    seconds: 4,
    parts: [...bridges.map((duct) => [duct]), ...upper.map((piece) => [piece]), ...lower.map((piece) => [piece])],
    pose(u, theme) {
      const lit = pairs.map((_, k) => cue(u, k, pairs.length))
      bridges.forEach((duct, k) => duct.grow(easeInOut(lit[k])))
      const wake = (pieces: Group[], side: 'a' | 'b') => pieces.forEach((piece, i) => {
        const k = pairs.findIndex((pair) => pair[side] === i)
        const t = k < 0 ? 0 : lit[k]
        piece.scale.setScalar(0.92 + 0.12 * settle(t))
        shine([piece.children[0]], theme.accent, t * 0.14 + bump(t) * 0.4)
      })
      wake(upper, 'a')
      wake(lower, 'b')
    },
  }
}

/* ---------- 末位相等走斜角，不等從上、左裡選 ---------- */

function decision(p: HeroPalette): Hero {
  const group = new Group()
  const unit = 1.7
  const panel = (at: number, seed: number) => {
    const board = new Group()
    board.add(bench(p, unit * 2 + 0.3, unit * 2 + 0.3))
    const cells = [0, 1, 2, 3].map((i) => {
      const cell = block(p, unit - 0.12, 0.24, unit - 0.12, i === 3 ? p.bold('stone') : p.deep('stone'), seed + i)
      cell.position.set((i % 2 - 0.5) * unit, 0.03, (Math.floor(i / 2) - 0.5) * unit)
      board.add(cell)
      return cell
    })
    board.position.x = at
    group.add(board)
    return { board, cells }
  }
  const equal = panel(-2.55, 2)
  const differ = panel(2.55, 9)
  const put = ({ board, cells }: ReturnType<typeof panel>, i: number, size: number, seed: number, tone?: 'source' | 'chosen') => {
    const seat = seated(p, size, tone ? stained(p, tone, 'crystal') : p.crystal(), seed)
    seat.group.position.copy(cells[i].position).setY(0.16)
    board.add(seat.group)
    return seat
  }
  const corner = put(equal, 0, 0.46, 3, 'chosen')
  const same = put(equal, 3, 0.5, 4)
  const up = put(differ, 1, 0.46, 5, 'source')
  const left = put(differ, 2, 0.46, 6, 'source')
  const other = put(differ, 3, 0.5, 7)
  const link = (board: Group, a: Group, b: Group, tone: 'source' | 'chosen', seed: number, side: { x: number; z: number }) => {
    const duct = new Duct(p, over(a.position.clone().add(v(side.x * 0.3, 0.72, side.z * 0.3)), b.position.clone().add(v(-side.x * 0.36, 0.82, -side.z * 0.36)), 0.55), stained(p, tone, 'paper'), 0.075, seed)
    board.add(duct)
    return duct
  }
  const diagonal = link(equal.board, corner.group, same.group, 'chosen', 3, { x: 0.7, z: 0.7 })
  const down = link(differ.board, up.group, other.group, 'source', 5, { x: 0, z: 1 })
  const across = link(differ.board, left.group, other.group, 'source', 8, { x: 1, z: 0 })

  return {
    group,
    seconds: 3.6,
    parts: [[corner.group, equal.cells[0]], [same.group, equal.cells[3]], [up.group, differ.cells[1]], [left.group, differ.cells[2]], [other.group, differ.cells[3]]],
    // 結論寫在整塊板子底下，來源貼著自己的晶體。
    anchors: { 0: [corner.group], 1: [equal.board], 2: [up.group], 3: [left.group], 4: [differ.board] },
    pose(u, theme) {
      diagonal.grow(easeInOut(phase(u, 0.08, 0.42)))
      down.grow(easeInOut(phase(u, 0.45, 0.78)))
      across.grow(easeInOut(phase(u, 0.52, 0.85)))
      for (const [seat, t] of [[same, phase(u, 0.36, 0.55)], [other, phase(u, 0.8, 1)]] as const) {
        seat.gem.scale.setScalar(0.66 + 0.34 * settle(t))
        glow(seat.gem, theme.accent, bump(t) * 0.8 + t * 0.2)
      }
    },
  }
}

/* ---------- 從右下角一路退回起點，斜的那一步摘下字母 ---------- */

function backtrack(p: HeroPalette): Hero {
  const { first, second } = DATA.back
  const { table } = solveLcs(first, second)
  const path = backPath()
  const group = new Group()
  const unit = 1.08
  const [rows, cols] = [table.length, table[0].length]
  const x = (c: number) => (c - (cols - 1) / 2) * unit
  const z = (r: number) => (r - (rows - 1) / 2) * unit
  group.add(bench(p, cols * unit + 0.24, rows * unit + 0.24))
  const tones = [p.shade('stone'), p.deep('stone'), p.soft('stone'), p.pale('stone')]
  const picked = stained(p, 'chosen', 'stone', 0.3)
  const step = (r: number, c: number) => path.findIndex((cell) => cell.row === r && cell.column === c)
  const high = (value: number) => 0.18 + value * 0.17
  const cells = table.map((row, r) => row.map((value, c) => {
    const at = step(r, c)
    const cell = block(p, unit - 0.08, high(value), unit - 0.08, at >= 0 && path[at].matched ? picked : tones[value], r * 7 + c)
    cell.position.set(x(c), high(value) / 2 - 0.02, z(r))
    group.add(cell)
    return cell
  }))
  const letter = (at: { x: number; z: number }) => {
    const plate = medal(p, 0.4, p.pale('tile'))
    plate.rotation.x = -0.95
    plate.position.set(at.x, 0.14, at.z)
    group.add(plate)
    return plate
  }
  const left = Array.from(first, (_, i) => letter({ x: x(0) - 1.22, z: z(i + 1) }))
  const top = Array.from(second, (_, i) => letter({ x: x(i + 1), z: z(0) - 1.22 }))
  const spots = path.map(({ row, column }) => v(x(column), high(table[row][column]) + 0.06, z(row)))
  // 最後一格是配對，還要再斜退一步才到空串。
  const last = path.at(-1)!
  spots.push(v(x(last.column - 1), high(0) + 0.06, z(last.row - 1)))
  const trails = spots.slice(1).map((to, i) => {
    const from = spots[i]
    const away = to.clone().sub(from).setY(0).normalize().multiplyScalar(0.34)
    const duct = new Duct(p, over(from.clone().add(away), to.clone().sub(away), 0.34), path[i].matched ? stained(p, 'chosen', 'paper') : p.pale(), 0.055, i + 3)
    group.add(duct)
    return duct
  })

  return {
    group,
    seconds: 4.4,
    parts: [...cells.flat().map((cell) => [cell]), ...left.map((plate) => [plate]), ...top.map((plate) => [plate])],
    pose(u, theme) {
      trails.forEach((duct, i) => duct.grow(easeInOut(cue(u, i, trails.length, 0.05, 1))))
      path.forEach(({ row, column, matched }, i) => {
        const t = cue(u, i, trails.length, 0, 0.95)
        shine([cells[row][column]], matched ? theme.chosen : theme.accent, bump(t) * 0.5 + (matched ? t * 0.14 : 0))
        if (matched) for (const plate of [left[row - 1], top[column - 1]]) shine([plate.children[0]], theme.chosen, t * 0.3)
      })
    },
  }
}

/* ---------- 位置就是高度：挑一串越來越高的柱子 ---------- */

function lis(p: HeroPalette): Hero {
  const { indices } = rising()
  const group = new Group()
  const x = (i: number) => (i - 2) * 1.75
  const sill = bench(p, 9.4, 1.9)
  group.add(sill)
  const plain = p.deep('stone')
  const picked = p.pale('stone')
  const piles = DATA.permutation.map((value, i) => {
    const on = indices.includes(i)
    const pile = stack(p, value, 0.52, on ? picked : plain, i + 2, 0.36)
    const cap = seated(p, 0.3, on ? stained(p, 'chosen', 'crystal') : p.shade('crystal'), i + 5)
    const holder = new Group()
    holder.add(pile.group, cap.group)
    holder.position.x = x(i)
    group.add(holder)
    return { ...pile, cap, holder }
  })
  const links = indices.slice(1).map((to, k) => {
    const from = indices[k]
    const duct = new Duct(p, over(v(x(from) + 0.28, piles[from].top + 0.44, 0.1), v(x(to) - 0.3, piles[to].top + 0.42, 0.1), 0.5, 0.2), stained(p, 'chosen', 'paper'), 0.07, k + 4)
    group.add(duct)
    return duct
  })

  return {
    group,
    seconds: 4,
    parts: piles.map(({ holder }) => [holder]),
    pose(u, theme) {
      piles.forEach(({ rise, cap, top, discs }, i) => {
        const t = cue(u, i, piles.length, 0, 0.62)
        rise(t)
        cap.group.position.y = top + (1 - settle(phase(t, 0.55, 1))) * 0.7
        const k = indices.indexOf(i)
        if (k < 0) return
        const lit = phase(u, 0.6 + k * 0.13, 0.76 + k * 0.13)
        glow(cap.gem, theme.chosen, bump(lit) * 0.7 + lit * 0.3)
        shine(discs, theme.chosen, clamp(lit) * 0.07)
      })
      links.forEach((duct, k) => duct.grow(easeInOut(phase(u, 0.64 + k * 0.14, 0.86 + k * 0.14))))
    },
  }
}

export const SCENES = {
  'b/setup': hero(DIAGRAM_NODES['b/setup'], setup, { pitch: 0.1, yaw: 0.1, sway: 0, floor: -0.56, turnLimit: 0.6, room: [10, 12, 12, 12] }),
  'b/decision': hero(DIAGRAM_NODES['b/decision'], decision, { pitch: 0.92, yaw: 0.1, sway: 0, floor: -0.68, turnLimit: 0.6, room: [30, 14, 34, 14] }),
  'b/backtrack': hero(DIAGRAM_NODES['b/backtrack'], backtrack, { pitch: 0.92, yaw: 0, sway: 0, floor: -0.68, turnLimit: 0.6, room: [10, 12, 12, 12] }),
  'b/lis': hero(DIAGRAM_NODES['b/lis'], lis, { pitch: 0.24, yaw: 0.12, sway: 0, floor: -0.68, turnLimit: 0.6, room: [34, 12, 12, 12] }),
}
