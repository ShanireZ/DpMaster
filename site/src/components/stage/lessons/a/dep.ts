import { Group } from 'three'
import { bench, bump, cue, Duct, over, settle, shine, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, easeOut, phase } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { chessman, pedestal } from '../../scenes/joinery.ts'
import { itemPiece } from '../../scenes/pieces.ts'
import { lesson } from '../kit.ts'
import { chain, columns, hoop } from '../props.ts'
import { best, cell, combos, DATA, NODES } from './dep.nodes.ts'

/** 主件是立著的棋子，附件是它腳邊的小貨。 */
const lord = (p: HeroPalette, size: number) => chessman(p, p.bold('stone'), 3, size)
const page = (p: HeroPalette, i: number, size: number) => itemPiece(p, i === 0 ? 1 : 2, size, i === 0 ? p.pale : p.soft, p.brass())

/* ---------- 頁首：左邊一主二從，右邊四種搭配，銅圈落在一種上 ---------- */

function top(p: HeroPalette): Hero {
  const group = new Group()
  const all = combos()
  const winner = best()
  const hub = pedestal(p, p.pale('stone'), 1.5, 0.85, 3)
  hub.position.set(-3.6, 0, -0.6)
  const king = lord(p, 1.7)
  king.position.set(-3.6, 1.5, -0.6)
  group.add(hub, king)
  const pages = DATA.accessories.map((_, i) => {
    const base = pedestal(p, p.soft('stone'), 0.55, 0.62, i + 5)
    const at = v(-4.7 + i * 2.2, 0, 1.5)
    base.position.copy(at)
    const piece = page(p, i, 0.48)
    piece.position.copy(at).add(v(0, 1.05))
    const link = chain(p, v(-3.6 + (i - 0.5) * 0.5, 2.0, -0.1), at.clone().add(v(0, 1.3, -0.3)), 0.35)
    group.add(base, piece, link.group)
    return { base, piece, link }
  })
  const trays = all.map(({ picks }, c) => {
    const at = v(0.4 + (c % 2) * 2.7 + Math.floor(c / 2) * 0.5, c < 2 ? 1.35 : 0, c < 2 ? -1.5 : 1.1)
    const tray = new Group()
    tray.position.copy(at)
    tray.add(bench(p, 2.2, 1.7, p.deep('stone'), 0))
    const column = pedestal(p, p.soft('stone'), 1.0, 0.6, c + 7)
    column.position.y = -1.24
    tray.add(column)
    const small = lord(p, 0.92)
    small.position.set(-0.4, 0, -0.15)
    const extra = picks.flatMap((on, i) => {
      if (!on) return []
      const piece = page(p, i, 0.27)
      piece.position.set(0.22 + i * 0.5, 0.33, i === 0 ? 0.35 : -0.05)
      tray.add(piece)
      return [piece]
    })
    tray.add(small)
    group.add(tray)
    return { tray, at, pieces: [small, ...extra], rest: [small, ...extra].map(({ position }) => position.y) }
  })
  const ring = hoop(p, 1.32, 0.09)
  group.add(ring)

  return {
    group,
    seconds: 6,
    parts: [[king, hub], ...pages.map(({ piece, base }) => [piece, base]), ...trays.map(({ tray }) => [tray])],
    pose(u, theme) {
      king.position.y = 1.5 + (1 - settle(phase(u, 0, 0.16))) * 1
      pages.forEach(({ piece, link }, i) => {
        const t = settle(phase(u, 0.1 + i * 0.08, 0.3 + i * 0.08))
        piece.position.y = 1.05 + (1 - t) * 0.8
        link.grow(phase(u, 0.2 + i * 0.08, 0.42 + i * 0.08))
      })
      trays.forEach(({ pieces, rest }, c) => {
        pieces.forEach((piece, k) => {
          const t = settle(cue(u, k, 3, 0.3 + c * 0.09, 0.56 + c * 0.09))
          piece.position.y = rest[k] + (1 - t) * 0.9
          piece.visible = t > 0
        })
        shine(pieces, theme.accent, c === winner ? phase(u, 0.9, 1) * 0.2 : 0)
      })
      // 銅圈依序比過四種，停在最好的一種。
      const t = phase(u, 0.7, 0.96)
      const leg = Math.min(trays.length - 1.001, t * (trays.length - 1))
      const k = Math.floor(leg)
      const slide = easeInOut(leg - k)
      const order = trays.map((_, c) => c).filter((c) => c !== winner).concat(winner)
      ring.position.lerpVectors(trays[order[k]].at, trays[order[k + 1]].at, slide)
      ring.position.y += 0.12 + bump(slide) * 1.1
      ring.visible = t > 0
    },
  }
}

/* ---------- 附件拴在主件上 ---------- */

function setup(p: HeroPalette): Hero {
  const group = new Group()
  group.add(bench(p, 8.6, 3.6, p.shade('stone'), 0))
  const base = pedestal(p, p.pale('stone'), 0.9, 0.9, 3)
  base.position.set(0, 0, -0.5)
  const king = lord(p, 1.75)
  group.add(base, king)
  const pages = DATA.accessories.map((_, i) => {
    const side = i === 0 ? -1 : 1
    const at = v(side * 3, 0, 0.55)
    const seat = pedestal(p, p.soft('stone'), 0.42, 0.66, i + 5)
    seat.position.copy(at)
    const piece = page(p, i, 0.52)
    piece.position.copy(at).add(v(0, 0.96))
    const link = chain(p, v(side * 2.5, 1.05, 0.4), v(side * 0.42, 1.65, -0.3), 0.55)
    group.add(seat, piece, link.group)
    return { seat, piece, link }
  })
  return {
    group,
    seconds: 3.8,
    parts: [[king, base], ...pages.map(({ seat, piece, link }) => [piece, seat, link.group])],
    anchors: Object.fromEntries(pages.map(({ seat }, i) => [i + 1, [seat]])),
    pose(u) {
      king.position.set(0, 0.9 + (1 - settle(phase(u, 0, 0.3))) * 1.2, -0.5)
      pages.forEach(({ piece, link }, i) => {
        const t = settle(phase(u, 0.22 + i * 0.14, 0.52 + i * 0.14))
        piece.position.y = 0.96 + (1 - t) * 0.9
        piece.rotation.y = 0.4 + (1 - t)
        link.grow(easeOut(phase(u, 0.5 + i * 0.14, 0.82 + i * 0.14)))
      })
    },
  }
}

/* ---------- 四種搭配收進同一組 ---------- */

function reduce(p: HeroPalette): Hero {
  const group = new Group()
  const all = combos()
  const winner = best()
  const gap = 2.35
  group.add(bench(p, all.length * gap + 0.5, 2.5, p.shade('stone'), 0.42))
  const x = (c: number) => (c - (all.length - 1) / 2) * gap
  const seats = all.map(({ picks }, c) => {
    const seat = new Group()
    seat.position.set(x(c), 0, 0.1)
    const disc = pedestal(p, c % 2 ? p.pale('stone') : p.soft('stone'), 0.3, 1.0, c + 2)
    const king = lord(p, 1.1)
    const alone = !picks.some(Boolean)
    king.position.set(alone ? 0 : -0.34, 0.3, -0.12)
    const extra = picks.flatMap((on, i) => {
      if (!on) return []
      const piece = page(p, i, 0.29)
      piece.position.set(picks.every(Boolean) ? (i === 0 ? 0.14 : 0.56) : 0.42, 0.66, i === 0 ? 0.42 : 0.05)
      seat.add(piece)
      return [piece]
    })
    seat.add(disc, king)
    group.add(seat)
    const pieces = [king, ...extra]
    return { seat, pieces, rest: pieces.map(({ position }) => position.y) }
  })
  // 背後的銅軌貫穿四個搭配，圈子只在這條軌上移動。
  const sign = pedestal(p, p.pale('stone'), 1.55, 0.42, 9)
  sign.position.set(0, 0, -0.95)
  const flag = hoop(p, 0.4, 0.075)
  flag.rotation.x = Math.PI / 2
  flag.position.set(0, 2.05, -0.95)
  const ring = hoop(p, 1.08, 0.09)
  group.add(sign, flag, ring)
  return {
    group,
    seconds: 4.6,
    parts: [...seats.map(({ seat }) => [seat]), [flag, sign, ring]],
    anchors: { 4: [flag] },
    pose(u) {
      seats.forEach(({ pieces, rest }, c) => pieces.forEach((piece, k) => {
        const t = settle(cue(u, k, 3, c * 0.1, 0.34 + c * 0.1))
        piece.position.y = rest[k] + (1 - t) * 0.9
        piece.visible = t > 0
      }))
      const t = phase(u, 0.6, 1)
      const slide = easeInOut(t)
      ring.position.set(x(0) + (x(winner) - x(0)) * slide, 0.32 + bump(slide) * 1.9, 0.1)
      ring.visible = t > 0
    },
  }
}

/* ---------- 四種搭配各從一格舊值出發，比出一個新值 ---------- */

function transition(p: HeroPalette): Hero {
  const { j, old, options, best: value } = cell()
  const group = new Group()
  const lane = columns(p, old, 0.98, { most: value, high: 1.7, seed: 3, tone: (c) => (options.some(({ at }) => at === c) ? p.pale('stone') : p.deep('stone')) })
  lane.group.position.set(-1.1, 0, 0.6)
  const goal = columns(p, [value], 1.35, { most: value, high: 1.9, deep: 0.9, seed: 7, tone: () => p.bold('stone') })
  goal.group.position.set(4.45, 0, 0.6)
  group.add(lane.group, goal.group)
  const start = (c: number) => v(lane.x(c) - 1.1, 0.2 + lane.tall(old[c]), 0.6)
  const tip = v(4.45, 0.24 + goal.tall(value), 0.6)
  const skip = new Duct(p, [start(j), start(j).add(v(0.5, 0.3)), v(3.5, 0.75, 0.75), v(4.08, 0.75, 0.75)], p.soft(), 0.055, 3)
  const paths = options.map(({ at, value: got, w }, k) => {
    const win = got === value
    const duct = new Duct(p, over(start(at), tip.clone().add(v(-0.34 + k * 0.1, -0.2 - (options.length - 1 - k) * 0.2)), 0.7 + w * 0.2, 0.3), stained(p, win ? 'chosen' : 'source'), win ? 0.09 : 0.055, k + 6)
    group.add(duct)
    return duct
  })
  group.add(skip)
  return {
    group,
    seconds: 5,
    parts: [...lane.gems.map((gem, c) => [gem, lane.tiles[c]]), [goal.group, ...paths]],
    anchors: { ...Object.fromEntries(lane.tiles.map((tile, c) => [c, [tile]])), [old.length]: [goal.tiles[0]] },
    told: () => true,
    pose(u, theme) {
      old.forEach((was, c) => lane.lift(c, was, cue(u, c, old.length, 0, 0.3), theme))
      skip.grow(easeInOut(phase(u, 0.24, 0.4)))
      paths.forEach((duct, k) => duct.grow(easeInOut(phase(u, 0.32 + k * 0.12, 0.54 + k * 0.12))))
      goal.lift(0, value, phase(u, 0.82, 1), theme)
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.34, yaw: 0.16 }],
  setup: [setup, { pitch: 0.24, yaw: 0, floor: -0.28, room: [34, 14, 34, 14] }],
  reduce: [reduce, { pitch: 0.38, yaw: 0, room: [34, 14, 34, 14] }],
  transition: [transition, { pitch: 0.32, yaw: 0.04, room: [16, 74, 14, 14] }],
})
