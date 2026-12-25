import { Group } from 'three'
import { bench, block, bump, cue, Duct, medal, over, settle, stained, strip, v } from '../../diagrams/parts.ts'
import { easeInOut, lerp, phase } from '../../kit.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { pedestal, rail } from '../../scenes/joinery.ts'
import { itemPiece } from '../../scenes/pieces.ts'
import { lesson } from '../kit.ts'
import { columns, glyph, goods, itemTone } from '../props.ts'
import { DATA, exact, lanes, NODES, undone } from './variant.nodes.ts'

/* ---------- 頁首：同一份輸入，三層架子回答三個問題 ---------- */

function top(p: HeroPalette): Hero {
  const { best, count, can } = lanes()
  const group = new Group()
  const rows = [best, count, can]
  const tiers = rows.map((values, r) => {
    const lane = columns(p, values, 0.96, { high: [1.5, 0.85, 0.6][r], seed: r + 2, legs: r === 0 ? 0 : r === 1 ? 0 : 0.42, tone: () => [p.deep('stone'), p.soft('stone'), p.pale('stone')][r], gem: () => [p.crystal(), p.pale('crystal'), p.crystal()][r] })
    lane.group.position.set(1.05, (2 - r) * 0.95, (r - 1) * 1.75)
    group.add(lane.group)
    const face = medal(p, 0.5, [p.bold(), p.pale(), p.soft()][r])
    const sign = glyph(p, r, 0.62)
    sign.position.z = 0.24
    face.add(sign)
    face.position.set(4.75, (2 - r) * 0.95 + 0.55, (r - 1) * 1.75)
    group.add(face)
    if (r < 2) for (const side of [-1, 1]) {
      const post = pedestal(p, p.soft('stone'), (2 - r) * 0.95 + 0.18, 0.34, r * 2 + side + 4)
      post.position.set(1.05 + side * 2.5, -0.44, (r - 1) * 1.75)
      group.add(post)
    }
    const arm = rail(p, v(3.9, (2 - r) * 0.95 - 0.1, (r - 1) * 1.75), v(4.75, (2 - r) * 0.95 + 0.02, (r - 1) * 1.75), 0.05)
    group.add(arm)
    return { lane, values, face }
  })
  const table = bench(p, 1.7, 4.9, p.shade('stone'), 0.42)
  table.position.set(-3.7, 0, 0)
  group.add(table)
  const items = DATA.items.map(({ w }, i) => {
    const item = goods(p, i, w, { size: 0.36, radius: 0.5, thick: 0.17 })
    item.group.position.set(-3.7, 0, (1 - i) * 1.55)
    group.add(item.group)
    return item
  })

  return {
    group,
    seconds: 6,
    parts: [...items.map(({ group: item }) => [item]), ...tiers.flatMap(({ lane }) => lane.gems.map((gem, j) => [gem, lane.tiles[j]]))],
    pose(u, theme) {
      items.forEach((item, i) => item.drop(phase(u, i * 0.08, 0.3 + i * 0.08)))
      tiers.forEach(({ lane, values, face }, r) => {
        const t = phase(u, 0.24 + r * 0.2, 0.6 + r * 0.2)
        face.rotation.y = (1 - settle(phase(t, 0, 0.5))) * -1.6
        values.forEach((value, j) => lane.lift(j, value, cue(t, j, values.length, 0.2, 1), theme))
      })
    },
  }
}

/* ---------- 骨架上只有一個換得掉的零件 ---------- */

function operators(p: HeroPalette): Hero {
  const group = new Group()
  const base = strip(p, 7, 0.96, (c) => (c === 1 || c === 5 ? p.pale('stone') : p.deep('stone')), { deep: 0.92, legs: 0.42, seed: 3 })
  base.group.position.set(0, 0, 1.2)
  group.add(base.group)
  const socket = pedestal(p, p.pale('stone'), 0.5, 0.66, 5)
  socket.position.set(base.x(3), 0.1, 1.2)
  group.add(socket)
  const feeds = [1, 5].map((c, i) => {
    const side = Math.sign(3 - c)
    const duct = new Duct(p, over(v(base.x(c), 0.25, 1.2), v(base.x(3) - side * 0.55, 0.62, 1.2), 0.55, 0.2), p.soft(), 0.065, i + 3)
    group.add(duct)
    return duct
  })
  const shelf = bench(p, 8.2, 1.2, p.shade('stone'), 0)
  shelf.position.set(0, 0.95, -1.35)
  group.add(shelf)
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.2, 0.4, side + 6)
    post.position.set(side * 3.3, -0.5, -1.35)
    group.add(post)
  }
  const plugs = [0, 1, 2].map((k) => {
    const x = (k - 1) * 2.7
    const stand = block(p, 1.5, 0.22, 0.9, p.pale('stone'), k + 2)
    stand.position.set(x, 0.98, -1.35)
    const face = medal(p, 0.62, [p.bold(), p.pale(), p.soft()][k])
    const sign = glyph(p, k, 0.8)
    sign.position.z = 0.28
    face.add(sign)
    const rest = v(x, 1.74, -1.35)
    face.position.copy(rest)
    group.add(stand, face)
    return { stand, face, rest }
  })
  const seat = v(base.x(3), 1.24, 1.2)
  const spare = medal(p, 0.62, p.bold())
  spare.add(glyph(p, 0, 0.8).translateZ(0.28))
  group.add(spare)

  return {
    group,
    seconds: 6,
    parts: [[base.group, socket, spare, ...feeds], ...plugs.map(({ stand, face }) => [face, stand])],
    anchors: { 0: [base.tiles[3]], ...Object.fromEntries(plugs.map(({ face }, k) => [k + 1, [face]])) },
    pose(u, theme) {
      feeds.forEach((duct, i) => duct.grow(easeInOut(phase(u, 0.04 + i * 0.08, 0.24 + i * 0.08))))
      // 三個算子輪流坐進插座；最後留 max 在座上示意，架上的都回原位。
      plugs.forEach(({ face, rest }, k) => {
        const t = phase(u, 0.24 + k * 0.22, 0.46 + k * 0.22)
        const out = easeInOut(phase(t, 0, 0.42)) - easeInOut(phase(t, 0.58, 1))
        face.position.lerpVectors(rest, seat, out)
        face.position.y += bump(out) * 0.9
        glow(face.children[0] as never, theme.accent, out * 0.2)
      })
      const last = settle(phase(u, 0.9, 1))
      spare.visible = u > 0.9
      spare.position.copy(seat).add(v(0, (1 - last) * 0.6))
    },
  }
}

/* ---------- 兩種取法各給 f[5] 加一 ---------- */

function count(p: HeroPalette): Hero {
  const { count: counts } = lanes()
  const ways = exact(DATA.capacity)
  const n = counts.length
  const group = new Group()
  const lane = columns(p, counts, 1.16, { high: 1.15, seed: 4, tone: (j) => (j === n - 1 ? p.bold('stone') : counts[j] > 0 ? p.pale('stone') : p.deep('stone')) })
  lane.group.position.set(0, 0, 1.15)
  group.add(lane.group)
  const goal = v(lane.x(n - 1), 0.2 + lane.tall(counts[n - 1]), 1.15)
  const trays = ways.map((picks, k) => {
    const at = v(-1.9 + k * 3.1, 0.75, -1.35)
    const tray = new Group()
    tray.position.copy(at)
    tray.add(bench(p, 2.5, 1.3, p.shade('stone'), 0))
    const post = pedestal(p, p.soft('stone'), 1.0, 0.5, k + 3)
    post.position.y = -1.24
    tray.add(post)
    const pieces = picks.map((i, slot) => {
      const piece = goods(p, i, DATA.items[i].w, { size: 0.3, radius: 0.42, thick: 0.14 })
      piece.group.position.x = (slot - (picks.length - 1) / 2) * 1.1
      tray.add(piece.group)
      return piece
    })
    const duct = new Duct(p, over(at.clone().add(v(1.2, 0.15, 0.2)), goal.clone().add(v(-0.12 + k * 0.2, 0.06, -0.1)), 0.7, 0.35), stained(p, 'chosen'), 0.08, k + 5)
    group.add(tray, duct)
    return { tray, pieces, duct }
  })

  return {
    group,
    seconds: 4.8,
    parts: [...lane.gems.map((gem, j) => [gem, lane.tiles[j]]), ...trays.map(({ tray, duct }) => [tray, duct])],
    anchors: { ...Object.fromEntries(lane.tiles.map((tile, j) => [j, [tile]])), ...Object.fromEntries(trays.map(({ pieces }, k) => [n + k, pieces.map(({ group: piece }) => piece)])) },
    told: () => true,
    pose(u, theme) {
      counts.forEach((value, j) => { if (j < n - 1) lane.lift(j, value, cue(u, j, n, 0, 0.34), theme) })
      trays.forEach(({ pieces, duct }, k) => {
        pieces.forEach((piece, i) => piece.drop(phase(u, 0.14 + k * 0.28 + i * 0.06, 0.4 + k * 0.28 + i * 0.06)))
        duct.grow(easeInOut(phase(u, 0.38 + k * 0.28, 0.58 + k * 0.28)))
      })
      // 每到一路，高度加一格。
      const first = settle(phase(u, 0.56, 0.68))
      const second = settle(phase(u, 0.84, 1))
      const gem = lane.gems[n - 1]
      gem.scale.y = lerp(lerp(0.05, lane.tall(1), first), lane.tall(2), second)
      glow(gem, theme.accent, (bump(phase(u, 0.56, 0.68)) + bump(phase(u, 0.84, 1))) * 0.7 + 0.08)
    },
  }
}

/* ---------- 把一件從方案數裡退出來 ---------- */

function undo(p: HeroPalette): Hero {
  const { all, less, w } = undone()
  const most = Math.max(...all)
  const n = all.length
  const group = new Group()
  const back = columns(p, all, 1.16, { most, high: 1.2, seed: 3 })
  back.group.position.set(-0.7, 0.95, -1.3)
  const front = columns(p, less, 1.16, { most, high: 1.2, seed: 6, tone: (j) => (j >= w ? p.bold('stone') : p.pale('stone')) })
  front.group.position.set(-0.7, 0, 1.2)
  group.add(back.group, front.group)
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.15, 0.38, side + 4)
    post.position.set(-0.7 + side * 3, -0.62, -1.3)
    group.add(post)
  }
  const at = v(4.25, 0, 0.3)
  const stand = pedestal(p, p.pale('stone'), 0.6, 0.72, 5)
  stand.position.copy(at)
  const piece = itemPiece(p, DATA.victim, 0.5, itemTone(p, DATA.victim), p.brass())
  group.add(stand, piece)
  const tip = (j: number) => v(front.x(j) - 0.7, 0.2 + front.tall(less[j]), 1.2)
  const minus = new Duct(p, over(tip(n - 1 - w), tip(n - 1).add(v(-0.12, 0.1)), 0.9, 0.5), stained(p, 'invalid'), 0.08, 4)
  const drops = all.map((_, j) => {
    const a = v(back.x(j) - 0.7, 1.05, -0.78)
    const b = v(front.x(j) - 0.7, 0.3 + front.tall(less[j]), 1.05)
    const duct = new Duct(p, [a, a.clone().add(v(0, 0.05, 0.6)), b.clone().add(v(0, 0.55, -0.3)), b], p.soft(), 0.045, j + 8)
    group.add(duct)
    return duct
  })
  group.add(minus)

  return {
    group,
    seconds: 5,
    parts: [...back.gems.map((gem, j) => [gem, back.tiles[j]]), ...front.gems.map((gem, j) => [gem, front.tiles[j]]), [piece, stand]],
    anchors: { ...Object.fromEntries([...back.tiles, ...front.tiles].map((tile, i) => [i, [tile]])), [n * 2]: [piece] },
    told: () => true,
    pose(u, theme) {
      all.forEach((value, j) => back.lift(j, value, cue(u, j, n, 0, 0.26), theme))
      drops.forEach((duct, j) => duct.grow(easeInOut(cue(u, j, n, 0.24, 0.62))))
      less.forEach((value, j) => { if (j < w) front.lift(j, value, cue(u, j, n, 0.34, 0.72), theme) })
      minus.grow(easeInOut(phase(u, 0.62, 0.84)))
      // 先照抄舊值，再被減去一種，柱子降一階。
      const gem = front.gems[n - 1]
      const copy = settle(phase(u, 0.54, 0.66))
      const cut = easeInOut(phase(u, 0.82, 0.98))
      gem.scale.y = lerp(lerp(0.05, front.tall(all[n - 1]), copy), front.tall(less[n - 1]), cut)
      glow(gem, cut > 0 && cut < 1 ? theme.invalid : theme.accent, bump(cut) * 0.7 + 0.06)
      piece.position.copy(at).add(v(0, 1.2 + easeInOut(phase(u, 0.6, 0.9)) * 0.35))
      piece.rotation.y = 0.5 + easeInOut(phase(u, 0.6, 0.9)) * 1.4
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.34, yaw: 0.2 }],
  operators: [operators, { pitch: 0.32, yaw: 0, room: [34, 14, 34, 14] }],
  count: [count, { pitch: 0.38, yaw: 0, room: [34, 14, 14, 14] }],
  undo: [undo, { pitch: 0.4, yaw: 0, room: [24, 14, 14, 14] }],
})
