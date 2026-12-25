import { Group, TorusGeometry } from 'three'
import type { Mesh } from 'three'
import type { Craft } from '../../craft.ts'
import { block, bump, cue, Duct, medal, over, seated, settle, stained, strip, v } from '../../diagrams/parts.ts'
import { easeInOut, facet, lerp, loft, phase } from '../../kit.ts'
import type { StageTheme } from '../../kit.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { brassFrame, pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { columnGeometry, columns, glyph, ingot, trough } from '../props.ts'
import { DATA, NODES, run } from './maxseg.nodes.ts'

/** 一根架空的石樑：正數往上長、負數從樑底垂下。樑的中線在 y=0。 */
function beam(p: HeroPalette, values: readonly number[], unit: number, high: number, tone: (i: number) => Craft, gem: (i: number) => Craft): { group: Group; tiles: Group[]; gems: Mesh[]; x: (i: number) => number; tall: (value: number) => number; lift(i: number, t: number, theme: StageTheme): void } {
  const group = new Group()
  const { group: base, tiles, x } = strip(p, values.length, unit, tone, { deep: 0.92, legs: 0, seed: 5 })
  group.add(base)
  const most = Math.max(...values.map(Math.abs))
  const tall = (value: number) => 0.16 + (Math.abs(value) / most) * high
  const gems = values.map((value, i) => {
    const piece = p.carve(columnGeometry(unit * 0.27, i + 3), gem(i))
    piece.position.set(x(i), value < 0 ? -0.27 : 0.12, 0)
    if (value < 0) piece.rotation.x = Math.PI
    group.add(piece)
    return piece
  })
  return {
    group, tiles, gems, x, tall,
    lift(i, t, theme) {
      gems[i].scale.y = lerp(0.05, tall(values[i]), settle(t))
      glow(gems[i], values[i] < 0 ? theme.source : theme.accent, bump(t) * 0.7 + t * 0.06)
    },
  }
}

/* ---------- 頁首：後面一根樑掛著正負數，前面的 dp 一路接下去，遇到負債就斷開重來 ---------- */

function top(p: HeroPalette): Hero {
  const { long } = DATA
  const { sums, starts, start, end } = run()
  const n = long.length
  const unit = 1.2
  const inside = (i: number) => i >= start! && i <= end!
  const group = new Group()
  const back = beam(p, long, unit, 1.55, (i) => (inside(i) ? p.pale('stone') : p.deep('stone')), (i) => (long[i] < 0 ? stained(p, 'source', 'crystal', 0.2) : p.crystal()))
  back.group.position.set(0, 2.1, -1.5)
  group.add(back.group)
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 2.2, 0.46, side + 4)
    post.position.set(side * (n * unit * 0.5 + 0.1), -0.42, -1.5)
    group.add(post)
  }
  const front = columns(p, sums.map((value) => Math.max(0, value)), unit, { high: 1.5, seed: 4, tone: (i) => (starts[i] === i ? p.bold('stone') : inside(i) ? p.pale('stone') : p.soft('stone')), gem: (i) => (inside(i) ? p.crystal() : p.pale('crystal')) })
  front.group.position.set(0, 0, 1.1)
  group.add(front.group)
  const tip = (i: number) => v(front.x(i), 0.16 + front.tall(Math.max(0, sums[i])), 1.1)
  const links = long.flatMap((_, i) => {
    if (i === 0 || starts[i] === i) return []
    const duct = new Duct(p, over(tip(i - 1), tip(i).add(v(-0.06, 0.05)), 0.34, 0.12), inside(i) ? stained(p, 'chosen') : p.soft(), inside(i) ? 0.075 : 0.05, i)
    group.add(duct)
    return [{ duct, i }]
  })
  // 另起一段的地方立一塊界石，把前一段隔開。
  const gates = long.flatMap((_, i) => {
    if (i === 0 || starts[i] !== i) return []
    const gate = block(p, 0.16, 0.95, 1.2, stained(p, 'invalid', 'stone', 0.18), i + 2)
    gate.position.set(front.x(i) - unit / 2, 0.42, 1.1)
    group.add(gate)
    return [{ gate, i }]
  })
  const frame = brassFrame(p, (end! - start! + 1) * unit, 1.3, 0.34)
  frame.position.set((back.x(start!) + back.x(end!)) / 2, 2.1, -1.5)
  group.add(frame)
  return {
    group,
    seconds: 6.5,
    parts: [...back.gems.map((gem, i) => [gem, back.tiles[i]]), ...front.gems.map((gem, i) => [gem, front.tiles[i]])],
    told: () => true,
    pose(u, theme) {
      long.forEach((_, i) => back.lift(i, cue(u, i, n, 0, 0.3), theme))
      sums.forEach((value, i) => front.lift(i, Math.max(0, value), cue(u, i, n, 0.26, 0.86), theme))
      links.forEach(({ duct, i }) => duct.grow(easeInOut(cue(u, i, n, 0.24, 0.84))))
      gates.forEach(({ gate, i }) => { gate.position.y = 0.42 + (1 - settle(cue(u, i, n, 0.2, 0.8))) * 1.3; gate.visible = cue(u, i, n, 0.2, 0.8) > 0 })
      const t = settle(phase(u, 0.86, 1))
      frame.visible = u > 0.86
      frame.position.y = 2.06 + (1 - t) * 0.5
    },
  }
}

/* ---------- 六個數：連續三個圍起來 ---------- */

function setup(p: HeroPalette): Hero {
  const { values } = DATA
  const { start, end } = run(values)
  const inside = (i: number) => i >= start! && i <= end!
  const unit = 1.4
  const { group, gems, tiles, x, lift } = beam(p, values, unit, 1.75, (i) => (inside(i) ? stained(p, 'chosen', 'stone', 0.36) : p.pale('stone')), (i) => (inside(i) ? p.crystal() : p.pale('crystal')))
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.45, 0.46, side + 4)
    post.position.set(side * (values.length * unit * 0.5 + 0.12), -1.4, 0)
    group.add(post)
  }
  const cage = brassFrame(p, (end! - start! + 1) * unit, 1.5, 0.42)
  const middle = (x(start!) + x(end!)) / 2
  const plate = medal(p, 0.36, p.bold())
  plate.position.set(x(start!), -0.72, 0.8)
  const hang = rail(p, v(x(start!), -0.1, 0.78), v(x(start!), -0.4, 0.78), 0.04)
  group.add(cage, plate, hang)
  return {
    group,
    seconds: 3.8,
    parts: [...gems.map((gem, i) => [gem, tiles[i]]), [plate, cage, hang]],
    anchors: { ...Object.fromEntries(gems.map((gem, i) => [i, [gem]])), [values.length]: [plate] },
    told: () => true,
    pose(u, theme) {
      values.forEach((_, i) => lift(i, cue(u, i, values.length, 0, 0.6), theme))
      const t = settle(phase(u, 0.6, 0.86))
      cage.position.set(middle, (1 - t) * 1.6, 0)
      cage.visible = plate.visible = hang.visible = u > 0.6
      plate.rotation.y = (1 - settle(phase(u, 0.74, 1))) * 1.5
    },
  }
}

/* ---------- 接上或另起：兩道量槽比長短 ---------- */

function decision(p: HeroPalette): Hero {
  const { before, own } = DATA.branch
  const unit = 0.3
  const group = new Group()
  const lanes = [0, 1].map((k) => {
    const lane = trough(p, before + own + 1, unit, 0.9, k === 0 ? 0 : 0.42)
    lane.group.position.set(-0.9, k === 0 ? 1.0 : 0, k === 0 ? -1.25 : 1.0)
    group.add(lane.group)
    return lane
  })
  for (const side of [-1, 1]) {
    const post = pedestal(p, p.soft('stone'), 1.2, 0.4, side + 5)
    post.position.set(-0.9 + side * 2.6, -0.5, -1.25)
    group.add(post)
  }
  const place = (piece: Group, lane: number, from: number, units: number) => {
    piece.position.copy(lanes[lane].group.position).add(v(lanes[lane].x(from + units / 2), 0.02, 0))
    group.add(piece)
    return piece
  }
  const earlier = place(ingot(p, before, unit, stained(p, 'chosen', 'stone', 0.2), 2, { high: 0.56 }), 0, 0, before)
  const mine = place(ingot(p, own, unit, p.bold('stone'), 3, { high: 0.56 }), 0, before, own)
  const alone = place(ingot(p, own, unit, p.bold('stone'), 4, { high: 0.56 }), 1, 0, own)
  // 兩個結果各接一條管到右邊的裁判牌。
  const judge = medal(p, 0.7, p.bold())
  const sign = glyph(p, 0, 0.9)
  sign.position.z = 0.32
  judge.add(sign)
  judge.position.set(4.1, 1.42, 0)
  const stand = pedestal(p, p.pale('stone'), 1.2, 0.62, 7)
  stand.position.set(4.1, -0.44, 0)
  group.add(judge, stand)
  const ends = [v(lanes[0].x(21) - 0.75, 1.3, -1.25), v(lanes[1].x(own) - 0.75, 0.42, 1.0)]
  const ducts = ends.map((a, k) => {
    const b = v(3.4, k === 0 ? 1.6 : 1.2, k === 0 ? -0.1 : 0.15)
    const duct = new Duct(p, k === 0 ? [a, a.clone().add(v(0.4, 0.3, 0.2)), b.clone().add(v(-0.3, 0.3, -0.3)), b] : [a, a.clone().add(v(0.9, 0.5, 0.1)), b.clone().add(v(-1, -0.1, 0.4)), b], k === 0 ? stained(p, 'chosen') : p.soft(), k === 0 ? 0.095 : 0.055, k + 3)
    group.add(duct)
    return duct
  })
  const rest = [earlier, mine, alone].map(({ position }) => position.clone())
  return {
    group,
    seconds: 4.5,
    parts: [[earlier], [mine], [lanes[0].group, ducts[0]], [alone, lanes[1].group, ducts[1]], [judge, stand]],
    anchors: { 2: [lanes[0].group], 3: [alone], 4: [judge] },
    pose(u) {
      earlier.position.y = rest[0].y + (1 - settle(phase(u, 0, 0.2))) * 1.1
      const slide = easeInOut(phase(u, 0.2, 0.46))
      mine.position.copy(rest[1]).add(v((1 - slide) * 1.2, Math.sin(Math.PI * slide) * 0.25, 0))
      alone.position.copy(rest[2]).add(v((1 - slide) * 1.2, Math.sin(Math.PI * slide) * 0.25, 0))
      ducts.forEach((duct, k) => duct.grow(easeInOut(phase(u, 0.5 + k * 0.06, 0.78 + k * 0.06))))
      judge.rotation.y = (1 - settle(phase(u, 0.7, 1))) * -1.8
    },
  }
}

/* ---------- 首尾相接的環：挖掉最小的一格，剩下的就是繞過首尾的一段 ---------- */

function ring(p: HeroPalette): Hero {
  const { ring: values, hole } = DATA
  const n = values.length
  const radius = 2.05
  const group = new Group()
  const angle = (i: number) => -Math.PI / 2 + ((i + 0.5) / n) * Math.PI * 2 + Math.PI / 2
  const at = (i: number, y = 0) => v(-1.7 + Math.cos(angle(i)) * radius, y, Math.sin(angle(i)) * radius)
  const disc = (r: number, high: number, y: number, tone: Craft, seed: number) => {
    const mesh = p.carve(facet(loft([[0, r, r], [high * 0.2, r + 0.05, r + 0.05], [high * 0.8, r + 0.05, r + 0.05], [high, r, r]], 30), seed, 0.01, 0.2), tone)
    mesh.position.set(-1.7, y, 0)
    group.add(mesh)
    return mesh
  }
  disc(radius + 0.82, 0.3, -0.42, p.shade('stone'), 3)
  disc(radius + 0.86, 0.06, -0.14, p.brass(), 4)
  disc(radius + 0.72, 0.16, -0.12, p.deep('stone'), 5)
  disc(radius - 0.72, 0.1, 0.02, p.pale('stone'), 6)
  disc(radius - 0.95, 0.06, 0.1, p.brass(), 7)
  const seats = values.map((value, i) => {
    const seat = new Group()
    seat.position.copy(at(i, 0.04))
    seat.rotation.y = -angle(i) + Math.PI / 2
    seat.add(block(p, 1.05, 0.24, 1.05, i === hole ? stained(p, 'invalid', 'stone', 0.3) : p.pale('stone'), i + 2))
    const gem = p.carve(columnGeometry(0.33, i + 3), i === hole ? stained(p, 'invalid', 'crystal', 0.1) : value < 0 ? stained(p, 'source', 'crystal', 0.2) : p.crystal())
    gem.position.y = 0.13
    seat.add(gem)
    group.add(seat)
    return { seat, gem, high: value < 0 ? 0.4 : 1.15, rest: seat.position.clone() }
  })
  // 沿著外緣的一段拱軌：從洞的下一格繞過首尾，到洞的前一格。
  const step = (Math.PI * 2) / n
  const arc = p.carve(facet(new TorusGeometry(radius + 0.74, 0.085, 8, 60, step * (n - 1) - 0.12).rotateX(Math.PI / 2), 3, 0, 0.1), stained(p, 'chosen'))
  arc.position.set(-1.7, 0.16, 0)
  arc.rotation.y = -(angle(hole) + step / 2 + 0.06)
  group.add(arc)
  const board = [0, 1, 2].map((k) => {
    const base = pedestal(p, k === 2 ? p.pale('stone') : p.soft('stone'), [0.55, 0.55, 1.05][k], 0.56, k + 8)
    base.position.set(3.0 + (k % 2) * 1.7 + (k === 2 ? 0.85 : 0), -0.42, k === 2 ? -1.1 : 1.1)
    const gem = seated(p, k === 2 ? 0.52 : 0.38, [p.pale('crystal'), stained(p, 'invalid', 'crystal', 0.1), p.crystal()][k], k + 4)
    gem.group.position.copy(base.position).add(v(0, [0.55, 0.55, 1.05][k]))
    group.add(base, gem.group)
    return { base, gem }
  })
  const feeds = [0, 1].map((k) => {
    const a = board[k].gem.group.position.clone().add(v(0, 0.75, -0.2))
    const b = board[2].gem.group.position.clone().add(v(k === 0 ? -0.42 : 0.42, 0.3, 0.3))
    const duct = new Duct(p, [a, a.clone().add(v(0, 0.55, -0.3)), b.clone().add(v(k === 0 ? -0.4 : 0.4, 0.2, 0.5)), b], k === 0 ? p.soft() : stained(p, 'invalid'), 0.055, k + 3)
    group.add(duct)
    return duct
  })
  return {
    group,
    seconds: 5,
    parts: [...seats.map(({ seat }) => [seat]), ...board.map(({ base, gem }, k) => [gem.group, base, ...(k === 2 ? [arc, ...feeds] : [])])],
    anchors: Object.fromEntries([...seats.map(({ gem }, i) => [i, [gem]]), ...board.map(({ gem }, k) => [n + k, [gem.group]])]),
    pose(u, theme) {
      seats.forEach(({ seat, gem, high, rest }, i) => {
        gem.scale.y = lerp(0.05, high, settle(cue(u, i, n, 0, 0.36)))
        const out = i === hole ? easeInOut(phase(u, 0.4, 0.62)) : 0
        seat.position.copy(rest).add(v(Math.cos(angle(i)) * out * 1.05, out * 0.1, Math.sin(angle(i)) * out * 1.05))
      })
      const t = easeInOut(phase(u, 0.56, 0.84))
      arc.visible = t > 0
      arc.scale.setScalar(0.94 + 0.06 * t)
      arc.position.y = 0.16 + (1 - t) * 0.5
      feeds.forEach((duct, k) => duct.grow(easeInOut(phase(u, 0.6 + k * 0.05, 0.84 + k * 0.05))))
      const last = phase(u, 0.8, 1)
      glow(board[2].gem.gem, theme.accent, bump(last) * 0.8 + last * 0.12)
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.24, yaw: 0.2 }],
  setup: [setup, { pitch: 0.2, yaw: 0 }],
  decision: [decision, { pitch: 0.4, yaw: 0, room: [30, 14, 24, 14] }],
  ring: [ring, { pitch: 0.56, yaw: 0, room: [30, 20, 14, 14] }],
})
