import { Group } from 'three'
import { bench, bump, cue, Duct, over, settle, shine, stained, strip, v } from '../../diagrams/parts.ts'
import { easeInOut, easeOut, facet, loft, phase } from '../../kit.ts'
import { collarGeometry } from '../../scenes/flora.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { pedestal, rail } from '../../scenes/joinery.ts'
import { itemPiece } from '../../scenes/pieces.ts'
import { lesson } from '../kit.ts'
import { beacon, columns, goods, hoop, itemTone, pack } from '../props.ts'
import { cell, DATA, NODES, orders, picks } from './group.nodes.ts'

/** 一組的轉盤：圓台上有銅線腳，組內各件繞著放。 */
function turntable(p: HeroPalette, radius: number, seed: number): Group {
  const group = new Group()
  group.add(p.carve(facet(loft([[-0.42, radius * 0.72, radius * 0.72], [-0.3, radius * 0.9, radius * 0.9], [-0.1, radius, radius], [0, radius * 0.97, radius * 0.97]], 16), seed, 0.01, 0.22), p.soft('stone')))
  for (const [y, r] of [[-0.05, 1.01], [-0.3, 0.91]]) {
    const band = p.carve(facet(loft([[y - 0.035, radius * r, radius * r], [y, radius * r + 0.04, radius * r + 0.04], [y + 0.035, radius * r, radius * r]], 16), 3, 0, 0.06), p.brass())
    group.add(band)
  }
  return group
}

/* ---------- 頁首：三座轉盤，每盤一個銅圈，只送出一件 ---------- */

function top(p: HeroPalette): Hero {
  const { groups, capacity } = DATA.top
  const chosen = picks(groups, capacity)
  const group = new Group()
  const bag = pack(p, capacity, 0.92)
  bag.group.position.set(1.9, -0.4, 0.9)
  group.add(bag.group)
  const base = turntable(p, 2.3, 9)
  base.position.set(2.1, -0.4, 0.9)
  group.add(base)
  const sets = groups.map((items, g) => {
    const angle = [2.5, 1.62, 0.72][g]
    const center = v(-0.4 + Math.cos(angle) * 3.5, 1.05 + Math.sin(angle) * 0.7, 1 - Math.sin(angle) * 3.4)
    const disc = turntable(p, 1.45, g + 2)
    disc.position.copy(center)
    const column = pedestal(p, p.pale('stone'), center.y + 0.5, 0.6, g + 4)
    column.position.set(center.x, -0.86, center.z)
    group.add(disc, column)
    const pieces = items.map(({ w }, k) => {
      const holder = goods(p, k + g, w, { size: 0.34, radius: 0.44, thick: 0.2 })
      holder.group.position.copy(center).add(v((k - 0.5) * 1.36, 0, 0.1))
      group.add(holder.group)
      return holder
    })
    const ring = hoop(p, 0.62)
    const mouth = bag.group.position.clone().add(v(-0.1 + (g - 1) * 0.3, 2.1, 0))
    const start = pieces[chosen[g]].group.position.clone().add(v(0, pieces[chosen[g]].top + 0.1, 0))
    const duct = new Duct(p, over(start, mouth, 0.9, 0.2), p.bold(), 0.085, g + 5)
    group.add(ring, duct)
    return { pieces, ring, duct, chosen: chosen[g] }
  })

  return {
    group,
    seconds: 6,
    parts: [...sets.flatMap(({ pieces }) => pieces.map(({ group: piece }) => [piece])), [bag.group]],
    pose(u, theme) {
      sets.forEach(({ pieces, ring, duct, chosen: winner }, g) => {
        pieces.forEach((piece, k) => piece.drop(phase(u, g * 0.06 + k * 0.05, 0.3 + g * 0.06 + k * 0.05)))
        const t = phase(u, 0.34 + g * 0.18, 0.64 + g * 0.18)
        // 圈子先在兩件之間猶豫一次，再落在選中的那件上。
        const other = pieces[1 - winner].group.position
        const mine = pieces[winner].group.position
        const slide = easeInOut(phase(t, 0.2, 0.55))
        ring.position.lerpVectors(other, mine, slide)
        ring.position.y += 0.16 + bump(slide) * 1.4 + (1 - easeOut(phase(t, 0, 0.2))) * 1.2
        ring.visible = t > 0
        duct.grow(easeInOut(phase(t, 0.55, 1)))
        shine([pieces[winner].group], theme.accent, phase(t, 0.5, 0.7) * 0.18)
      })
      bag.pose(phase(u, 0.4, 1), theme)
    },
  }
}

/* ---------- 兩個托盤，各有一個銅圈 ---------- */

function setup(p: HeroPalette): Hero {
  const { groups, capacity } = DATA
  const chosen = picks(groups, capacity)
  const group = new Group()
  const trays = groups.map((items, g) => {
    const dx = (g - 0.5) * 5.3
    const tray = new Group()
    tray.add(bench(p, 4.7, 2.3, p.deep('stone'), 0.42))
    // 中間一道銅欄把兩件隔開：同一盤裡只能二選一。
    tray.add(rail(p, v(0, 0.36, -0.95), v(0, 0.36, 0.95), 0.05))
    for (const z of [-0.95, 0.95]) {
      const post = p.carve(collarGeometry(0.1, 0.4, 3), p.brass())
      post.position.set(0, 0.18, z)
      tray.add(post)
    }
    tray.position.x = dx
    const pieces = items.map(({ w }, k) => {
      const holder = goods(p, g * 2 + k, w, { size: 0.42, radius: 0.6 })
      holder.group.position.set(dx + (k - 0.5) * 2.3, 0, 0)
      group.add(holder.group)
      return holder
    })
    const ring = hoop(p, 0.86, 0.085)
    group.add(tray, ring)
    return { tray, pieces, ring, chosen: chosen[g] }
  })

  return {
    group,
    seconds: 4.4,
    parts: [...trays.flatMap(({ pieces }) => pieces.map(({ group: piece }) => [piece])), ...trays.map(({ tray, ring }) => [tray, ring])],
    anchors: { 4: [trays[0].tray], 5: [trays[1].tray] },
    pose(u) {
      trays.forEach(({ pieces, ring, chosen: winner }, g) => {
        pieces.forEach((piece, k) => piece.drop(phase(u, (g * 2 + k) * 0.07, 0.34 + (g * 2 + k) * 0.07)))
        const t = phase(u, 0.4 + g * 0.2, 0.8 + g * 0.2)
        const slide = easeInOut(phase(t, 0.3, 0.9))
        ring.position.lerpVectors(pieces[1 - winner].group.position, pieces[winner].group.position, slide)
        ring.position.y = 0.16 + bump(slide) * 2.1 + (1 - easeOut(phase(t, 0, 0.3))) * 1.6
        ring.visible = t > 0
      })
    },
  }
}

/* ---------- 不選、選這件、選那件：三條路都從上一行來 ---------- */

function transition(p: HeroPalette): Hero {
  const { j, old, options, best } = cell()
  const group = new Group()
  const back = columns(p, old, 1.24, { most: best, high: 1.5, seed: 3, tone: (c) => (c === j || options.some(({ at }) => at === c) ? p.pale('stone') : p.deep('stone')) })
  back.group.position.set(0, 1.15, -1.25)
  group.add(back.group)
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.4, 0.38, side + 5)
    post.position.set(side * 3.7, -0.66, -1.25)
    group.add(post)
  }
  const front = columns(p, [best], 1.5, { most: best, high: 1.35, deep: 0.9, seed: 7, tone: () => p.bold('stone') })
  const goal = v(back.x(j) + 0.35, -0.5, 2.1)
  front.group.position.copy(goal)
  group.add(front.group)
  const tip = goal.clone().add(v(0, front.tall(best) + 0.2, 0))
  const starts = (c: number) => v(back.x(c), 1.3 + back.tall(old[c]), -1.2)
  const skip = new Duct(p, over(starts(j), tip.clone().add(v(0.16)), 0.35, 0.3), p.soft(), 0.06, 3)
  const takes = options.map(({ at, value }, k) => {
    const duct = new Duct(p, over(starts(at), tip.clone().add(v(-0.2 - k * 0.12, -0.05 - k * 0.12)), 0.6 + k * 0.45, 0.5), stained(p, value === best ? 'chosen' : 'source', 'paper'), value === best ? 0.085 : 0.06, k + 8)
    const token = itemPiece(p, k + 2, 0.24, itemTone(p, k + 2), p.brass())
    group.add(duct, token)
    duct.way.getPoint(0.5, token.position)
    token.position.y += 0.24
    return { duct, token }
  })
  group.add(skip)

  return {
    group,
    seconds: 4.8,
    parts: [...back.gems.map((gem, c) => [gem, back.tiles[c]]), [front.group], ...takes.map(({ token, duct }) => [token, duct])],
    anchors: { ...Object.fromEntries(back.tiles.map((tile, c) => [c, [tile]])), 7: [front.tiles[0]], ...Object.fromEntries(takes.map(({ token }, k) => [8 + k, [token]])) },
    told: () => true,
    pose(u, theme) {
      old.forEach((value, c) => back.lift(c, value, cue(u, c, old.length, 0, 0.34), theme))
      skip.grow(easeInOut(phase(u, 0.3, 0.5)))
      takes.forEach(({ duct, token }, k) => {
        const t = easeInOut(phase(u, 0.42 + k * 0.16, 0.66 + k * 0.16))
        duct.grow(t)
        token.scale.setScalar(0.6 + 0.4 * settle(phase(t, 0.4, 0.8)))
      })
      front.lift(0, best, phase(u, 0.8, 1), theme)
    },
  }
}

/* ---------- 次序寫反：同組兩件疊在一起 ---------- */

function order(p: HeroPalette): Hero {
  const { group: items } = DATA.order
  const { right, wrong } = orders()
  const most = Math.max(...wrong)
  const group = new Group()
  const winner = items.findIndex(({ v: value }) => value === right.at(-1))
  const sides = [right, wrong].map((values, s) => {
    const dx = (s - 0.5) * 5.7
    const bad = s === 1
    const lane = columns(p, values, 0.84, { most, high: 1.75, seed: s + 2, gem: (c) => (values[c] > right[c] ? stained(p, 'invalid', 'crystal') : p.crystal()) })
    lane.group.position.set(dx, 0, 0.9)
    group.add(lane.group)
    // 後方小台：這種寫法實際裝進背包的東西。
    const plate = strip(p, 1, 1.9, () => p.pale('stone'), { deep: 0.7, legs: 0.42, seed: s + 4 })
    plate.group.position.set(dx, 0.5, -1.35)
    group.add(plate.group)
    const pieces = (bad ? items.map((_, k) => k) : [winner]).map((k, n, all) => {
      const piece = itemPiece(p, k, 0.36, bad ? () => stained(p, 'invalid', 'stone', 0.3) : itemTone(p, k), p.brass())
      piece.position.set(dx + (n - (all.length - 1) / 2) * 0.95, 1.08, -1.35)
      group.add(piece)
      return piece
    })
    const mark = beacon(p, 0.24, stained(p, bad ? 'invalid' : 'chosen', 'crystal'), 0.9, s + 6)
    mark.group.position.set(dx - 1.75, 0, -1.35)
    group.add(mark.group)
    return { lane, pieces, mark, plate, values }
  })

  return {
    group,
    seconds: 5,
    parts: [...sides.flatMap(({ lane }) => lane.gems.map((gem, c) => [gem, lane.tiles[c]])), ...sides.map(({ pieces, plate, mark }) => [...pieces, plate.group, mark.group])],
    anchors: { ...Object.fromEntries(sides.flatMap(({ lane }, s) => lane.tiles.map((tile, c) => [s * right.length + c, [tile]]))), [right.length * 2]: sides[0].pieces, [right.length * 2 + 1]: sides[1].pieces },
    told: () => true,
    pose(u, theme) {
      sides.forEach(({ lane, pieces, mark, values }, s) => {
        const t = phase(u, s * 0.42, 0.54 + s * 0.42)
        // 容量由大到小寫。
        values.forEach((value, c) => lane.lift(c, value, cue(t, values.length - 1 - c, values.length, 0.2, 1), theme))
        pieces.forEach((piece, n) => {
          const down = settle(cue(t, n, pieces.length, 0, 0.6))
          piece.position.y = 1.08 + (1 - down) * 0.9
          piece.rotation.y = 0.5 + (1 - down) * 1.2
        })
        glow(mark.gem, s === 1 ? theme.invalid : theme.chosen, bump(phase(t, 0.7, 1)) * 0.5)
      })
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.34, yaw: 0.1 }],
  setup: [setup, { pitch: 0.34, yaw: 0.05, room: [34, 14, 34, 14] }],
  transition: [transition, { pitch: 0.36, yaw: -0.08, room: [30, 14, 30, 14] }],
  order: [order, { pitch: 0.36, yaw: 0, room: [34, 12, 12, 12] }],
})
