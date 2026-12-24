import { Group } from 'three'
import { easeInOut, phase, Rod } from '../kit.ts'
import { rimGeometry } from '../scenes/flora.ts'
import { glow, hero } from '../scenes/hero.ts'
import type { Hero, HeroPalette } from '../scenes/hero.ts'
import { chessman, pedestal, rail } from '../scenes/joinery.ts'
import { DATA, DIAGRAM_NODES, underFire } from './diagramNodes.ts'
import { bench, bump, cue, Duct, over, seated, settle, shine, stained, strip, v } from './parts.ts'

const bits = (mask: number, size: number) => Array.from({ length: size }, (_, c) => (mask >> c) & 1)

/** 棋子由上方落到定位。 */
const land = (piece: Group, floor: number, t: number) => {
  piece.visible = t > 0
  piece.position.y = floor + (1 - settle(t)) * 0.9
}

/* ---------- 棋盤的一行，左右翻過來就是一個整數 ---------- */

function mask(p: HeroPalette): Hero {
  const size = 5
  const row = bits(DATA.row, size)
  const group = new Group()
  const unit = 1.36
  const board = strip(p, size, unit, (c) => (c % 2 === 0 ? p.pale('stone') : p.bold('stone')), { seed: 2 })
  board.group.position.set(-0.9, 2.1, -1.1)
  const number = strip(p, size, unit, (k) => (row[size - 1 - k] ? p.pale('stone') : p.deep('stone')), { seed: 6, deep: 0.86 })
  number.group.position.set(-0.9, 0, 1.15)
  group.add(board.group, number.group)
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 2.24, 0.36, side + 5)
    post.position.set(-0.9 + side * 3.1, -0.6, -1.1)
    group.add(post)
  }
  const kings = row.flatMap((bit, c) => {
    if (!bit) return []
    const king = chessman(p, p.pale('stone'), c + 3, 1.3)
    king.position.set(board.x(c) - 0.9, 2.22, -1.1)
    group.add(king)
    const k = size - 1 - c
    const duct = new Duct(p, [v(board.x(c) - 0.9, 2.2, -0.42), v(board.x(c) - 0.9, 1.9, 0.6), v(number.x(k) - 0.9, 1.6, 0.9), v(number.x(k) - 0.9, 0.55, 1.05)], p.bold(), 0.07, c + 4)
    group.add(duct)
    return [{ king, duct, k }]
  })
  const total = seated(p, 0.62, p.crystal(), 9)
  const stand = pedestal(p, p.soft('stone'), 0.75, 0.62, 7)
  const plinth = new Group()
  total.group.position.y = 0.75
  plinth.add(stand, total.group)
  plinth.position.set(3.75, -0.66, 1.15)
  const out = new Duct(p, [v(2.5, 0.35, 1.15), v(2.85, 0.62, 1.15), v(2.95, 0.72, 1.15), v(3.25, 0.72, 1.15)], stained(p, 'chosen', 'paper'), 0.07, 12)
  group.add(plinth, out)

  return {
    group,
    seconds: 4,
    parts: [
      ...board.tiles.map((tile, c) => [tile, ...kings.filter(({ k }) => k === size - 1 - c).map(({ king }) => king)]),
      ...number.tiles.map((tile) => [tile]),
      [plinth],
    ],
    pose(u, theme) {
      kings.forEach(({ king, duct, k }, i) => {
        land(king, 2.22, phase(u, i * 0.1, 0.24 + i * 0.1))
        duct.grow(easeInOut(phase(u, 0.26 + i * 0.12, 0.6 + i * 0.12)))
        const t = phase(u, 0.55 + i * 0.12, 0.76 + i * 0.12)
        number.tiles[k].position.y = 0.01 + settle(t) * 0.18
        shine([number.tiles[k]], theme.accent, bump(t) * 0.6 + t * 0.12)
      })
      out.grow(easeInOut(phase(u, 0.74, 0.92)))
      const done = phase(u, 0.84, 1)
      total.gem.scale.setScalar(0.64 + 0.36 * settle(done))
      glow(total.gem, theme.chosen, bump(done) * 0.7 + done * 0.2)
    },
  }
}

/* ---------- 上一行自己合法，下一行卻撞上它 ---------- */

function check(p: HeroPalette): Hero {
  const size = 5
  const above = bits(DATA.check.above, size)
  const below = bits(DATA.check.row, size)
  const group = new Group()
  const unit = 1.5
  const light = p.pale('stone')
  const dark = p.bold('stone')
  const lanes = [{ y: 1.75, z: -1.1, row: 0 }, { y: 0, z: 1.05, row: 1 }].map(({ y, z, row }) => {
    const lane = strip(p, size, unit, (c) => ((row + c) % 2 === 0 ? light : dark), { seed: row * 5 + 2 })
    lane.group.position.set(0, y, z)
    group.add(lane.group)
    return { ...lane, y, z }
  })
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.9, 0.36, side + 4)
    post.position.set(side * 3.45, -0.62, -1.1)
    group.add(post)
  }
  const place = (row: number, columns: number[], wrong: boolean) => columns.flatMap((bit, c) => {
    if (!bit) return []
    const piece = chessman(p, wrong ? stained(p, 'invalid', 'stone', 0.4) : p.pale('stone'), row * 5 + c, 1.2)
    piece.position.set(lanes[row].x(c), lanes[row].y + 0.12, lanes[row].z)
    group.add(piece)
    return [{ piece, c }]
  })
  const held = place(0, above, false)
  const fresh = place(1, below, true)
  const clashes = new Group()
  const rods = fresh.flatMap(({ c }) => held.filter((king) => Math.abs(king.c - c) <= 1).map((king) => {
    const duct = new Duct(p, [v(lanes[0].x(king.c), 1.95, -0.35), v(lanes[0].x(king.c), 1.8, 0.35), v(lanes[1].x(c), 1.9, 0.75), v(lanes[1].x(c), 1.45, 1.0)], stained(p, 'invalid', 'paper'), 0.07, c + 6)
    clashes.add(duct)
    return duct
  }))
  group.add(clashes)
  // 行內檢查：一根銅桿穿過整行，中間空著才算合法。
  const probe = new Group()
  probe.add(rail(p, v(-3.6, 3.3, -1.1), v(3.6, 3.3, -1.1), 0.05))
  for (const side of [-1, 1]) probe.add(rail(p, v(side * 3.6, 1.8, -1.1), v(side * 3.6, 3.3, -1.1), 0.045))
  group.add(probe)

  return {
    group,
    seconds: 4,
    parts: [
      ...lanes[0].tiles.map((tile, c) => [tile, ...held.filter((king) => king.c === c).map(({ piece }) => piece)]),
      ...lanes[1].tiles.map((tile, c) => [tile, ...fresh.filter((king) => king.c === c).map(({ piece }) => piece)]),
      [probe], [clashes],
    ],
    told: () => true,
    pose(u, theme) {
      held.forEach(({ piece }, i) => {
        land(piece, lanes[0].y + 0.12, phase(u, i * 0.08, 0.24 + i * 0.08))
        shine([piece], theme.chosen, bump(phase(u, 0.24, 0.46)) * 0.4)
      })
      shine([probe], theme.chosen, bump(phase(u, 0.22, 0.5)) * 0.6 + phase(u, 0.22, 0.5) * 0.12)
      fresh.forEach(({ piece }, i) => land(piece, lanes[1].y + 0.12, phase(u, 0.42 + i * 0.08, 0.64 + i * 0.08)))
      rods.forEach((duct, i) => duct.grow(easeInOut(phase(u, 0.66 + i * 0.1, 0.88 + i * 0.1))))
    },
  }
}

/* ---------- 101：兩個王之間空一格 ---------- */

function legal(p: HeroPalette): Hero {
  const group = new Group()
  const unit = 2
  const lane = strip(p, 3, unit, (c) => (c % 2 === 0 ? p.pale('stone') : p.bold('stone')), { deep: 0.9 })
  group.add(lane.group)
  const kings = DATA.legal.flatMap((bit, c) => {
    if (!bit) return []
    const king = chessman(p, p.pale('stone'), c + 2, 1.75)
    king.position.x = lane.x(c)
    group.add(king)
    return [king]
  })
  // 兩個王各往中間伸出一步，只碰到空格。
  const reach = kings.map((king, i) => {
    const side = i === 0 ? 1 : -1
    const duct = new Duct(p, over(v(king.position.x + side * 0.42, 0.42, 0.1), v(king.position.x + side * 1.55, 0.34, 0.1), 0.5), p.bold(), 0.06, i + 3)
    group.add(duct)
    return duct
  })
  const hollow = p.carve(rimGeometry(0.42, 0.05, 20), p.brass())
  hollow.position.set(0, 0.16, 0)
  group.add(hollow)

  return {
    group,
    seconds: 2.6,
    parts: DATA.legal.map((bit, c) => (bit ? [kings[c === 0 ? 0 : 1], lane.tiles[c]] : [hollow, lane.tiles[c]])),
    told: () => true,
    pose(u, theme) {
      kings.forEach((king, i) => {
        land(king, 0.12, phase(u, i * 0.14, 0.4 + i * 0.14))
        shine([king], theme.accent, bump(phase(u, 0.3, 0.7)) * 0.3)
      })
      reach.forEach((duct) => duct.grow(easeInOut(phase(u, 0.5, 0.9))))
      glow(hollow, theme.chosen, phase(u, 0.8, 1) * 0.2)
    },
  }
}

/* ---------- 前兩行的炮兵往下打兩格，新的一行只能落在空著的列 ---------- */

function cannon(p: HeroPalette): Hero {
  const { cannon: rows } = DATA
  const wide = rows[0].length
  const group = new Group()
  const unit = 1.24
  const x = (c: number) => (c - (wide - 1) / 2) * unit
  const z = (r: number) => (r - 1) * unit * 1.2
  group.add(bench(p, wide * unit + 0.3, 3 * unit * 1.2 + 0.3))
  const light = p.pale('stone')
  const dark = p.bold('stone')
  const struck = stained(p, 'invalid', 'stone', 0.36)
  const lanes = rows.map((row, r) => row.map((_, c) => {
    const { tiles: [tile] } = strip(p, 1, unit, () => (r === 2 && underFire(c) ? struck : (r + c) % 2 === 0 ? light : dark), { deep: 1.16, seed: r * 7 + c })
    tile.position.set(x(c), 0.03, z(r))
    group.add(tile)
    return tile
  }))
  const pieces = rows.map((row, r) => row.map((bit, c) => {
    if (!bit) return null
    const piece = chessman(p, r === 2 ? p.pale('stone') : p.deep('stone'), r * 7 + c, 1.25)
    piece.position.set(x(c), 0.14, z(r))
    group.add(piece)
    return piece
  }))
  const beams = rows.slice(0, 2).flatMap((row, r) => row.flatMap((bit, c) => {
    if (!bit) return []
    const rod = new Rod(stained(p, 'invalid', 'paper'), 0.055, 8)
    group.add(rod)
    return [{ rod, a: v(x(c), 0.42, z(r) + 0.34), b: v(x(c), 0.42, z(2) + 0.2), r }]
  }))
  const signs = rows.map((_, r) => {
    const sign = pedestal(p, r === 2 ? p.pale('stone') : p.soft('stone'), 0.7, 0.34, r + 3)
    sign.position.set(x(0) - 1.3, -0.62, z(r))
    group.add(sign)
    return sign
  })

  return {
    group,
    seconds: 4.4,
    parts: [...lanes.flatMap((row, r) => row.map((tile, c) => [tile, ...(pieces[r][c] ? [pieces[r][c]] : [])])), ...signs.map((sign) => [sign])],
    pose(u, theme) {
      pieces.forEach((row, r) => row.forEach((piece, c) => {
        if (!piece) return
        const start = r === 2 ? 0.68 + c * 0.025 : r * 0.12 + c * 0.02
        land(piece, 0.14, phase(u, start, start + 0.2))
      }))
      beams.forEach(({ rod, a, b, r }) => rod.place(a, b, easeInOut(phase(u, 0.32 + r * 0.1, 0.56 + r * 0.1))))
      lanes[2].forEach((tile, c) => {
        const t = cue(u, c, wide, 0.48, 0.76)
        shine([tile], underFire(c) ? theme.invalid : theme.accent, underFire(c) ? bump(t) * 0.7 + t * 0.12 : 0)
        tile.position.y = 0.03 - (underFire(c) ? t * 0.07 : 0)
      })
    },
  }
}

export const SCENES = {
  'g/mask': hero(DIAGRAM_NODES['g/mask'], mask, { pitch: 0.34, yaw: 0.06, sway: 0, floor: -0.68, turnLimit: 0.6, room: [34, 12, 12, 12] }),
  'g/check': hero(DIAGRAM_NODES['g/check'], check, { pitch: 0.34, yaw: 0.1, sway: 0, floor: -0.68, turnLimit: 0.6, room: [34, 12, 12, 12] }),
  'g/legal': hero(DIAGRAM_NODES['g/legal'], legal, { pitch: 0.34, yaw: 0.2, sway: 0, floor: -0.68, turnLimit: 0.6, room: [30, 12, 12, 12] }),
  'g/cannon': hero(DIAGRAM_NODES['g/cannon'], cannon, { pitch: 0.66, yaw: 0, sway: 0, floor: -0.68, turnLimit: 0.6, room: [10, 12, 12, 48] }),
}
