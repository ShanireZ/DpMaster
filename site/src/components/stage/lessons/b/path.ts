import { Group } from 'three'
import type { Vector3 } from 'three'
import { block, bump, cue, Duct, medal, over, seated, settle, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, facet, lerp, phase, tileGeometry } from '../../kit.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { boulder, brassFrame, pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { board, columnGeometry, hoop } from '../props.ts'
import { at, counts, DATA, NODES, route, sums } from './path.nodes.ts'

/** 階梯狀的數字塔：一行比一行低，每行是一道嵌銅線的石階，格子是石階上的方墩。 */
function terraces(p: HeroPalette, rows: number, unit: number, drop: number, deep: number, tone: (r: number, c: number) => ReturnType<HeroPalette['pale']>): { group: Group; tiles: Group[]; spot: (r: number, c: number, y?: number) => Vector3 } {
  const group = new Group()
  const spot = (r: number, c: number, y = 0.12) => v((c - r / 2) * unit, (rows - 1 - r) * drop + y, (r - (rows - 1) / 2) * deep)
  const tiles: Group[] = []
  for (let r = 0; r < rows; r++) {
    const wide = (r + 1) * unit + 0.3
    const high = (rows - 1 - r) * drop + 0.42
    const step = p.carve(facet(tileGeometry(wide, high, deep + 0.02, 0.06), r + 3, 0, 0.2), r % 2 ? p.shade('stone') : p.deep('stone'))
    step.position.copy(spot(r, r / 2, 0)).setY(high / 2 - 0.42)
    const frame = brassFrame(p, wide, deep, 0.13)
    frame.position.copy(step.position).setY((rows - 1 - r) * drop - 0.1)
    group.add(step, frame)
    for (let c = 0; c <= r; c++) {
      const tile = block(p, unit - 0.16, 0.22, deep - 0.2, tone(r, c), r * 7 + c)
      tile.position.copy(spot(r, c, 0.02))
      group.add(tile)
      tiles.push(tile)
    }
  }
  return { group, tiles, spot }
}

/* ---------- 頁首：四層塔，每格的晶柱是「走到塔底的最大和」，一條路從頂上下來 ---------- */

function top(p: HeroPalette): Hero {
  const f = sums()
  const cols = route()
  const most = f[0][0]
  const on = (r: number, c: number) => cols[r] === c
  const { group, tiles, spot } = terraces(p, f.length, 1.5, 0.62, 1.42, (r, c) => (on(r, c) ? p.pale('stone') : p.soft('stone')))
  const tall = (value: number) => 0.2 + (value / most) * 1.75
  const gems = f.flatMap((row, r) => row.map((value, c) => {
    const gem = p.carve(columnGeometry(0.38, at(r, c)), on(r, c) ? p.crystal() : p.pale('crystal'))
    gem.position.copy(spot(r, c, 0.14))
    group.add(gem)
    return { gem, high: tall(value), row: r }
  }))
  const tip = (r: number, c: number) => spot(r, c, 0.2 + tall(f[r][c]))
  // 每一格都有兩條下方來源；被選的一條粗而亮。
  const feeds = f.slice(0, -1).flatMap((row, r) => row.flatMap((_, c) => [c, c + 1].map((from) => {
    const best = f[r + 1][from] === Math.max(f[r + 1][c], f[r + 1][c + 1])
    const chosen = best && on(r, c)
    const side = from === c ? -1 : 1
    const a = tip(r + 1, from).add(v(-side * 0.05, 0, 0))
    const b = spot(r, c, 0.34).add(v(side * 0.42, 0, 0.36))
    const duct = new Duct(p, [a, a.clone().add(v(0, 0.55, 0)), b.clone().add(v(side * 0.1, 0.2, 0.65)), b], chosen ? stained(p, 'chosen') : p.soft(), chosen ? 0.08 : 0.035, at(r, c) * 2 + from)
    group.add(duct)
    return { duct, row: r }
  })))
  return {
    group,
    seconds: 6.5,
    parts: gems.map(({ gem }, i) => [gem, tiles[i]]),
    pose(u, theme) {
      // 從塔底往上算，一行一行長高。
      gems.forEach(({ gem, high, row }) => {
        const t = settle(phase(u, (3 - row) * 0.22, (3 - row) * 0.22 + 0.2))
        gem.scale.y = lerp(0.05, high, t)
        glow(gem, theme.accent, bump(phase(u, (3 - row) * 0.22, (3 - row) * 0.22 + 0.26)) * 0.7)
      })
      feeds.forEach(({ duct, row }) => duct.grow(easeInOut(phase(u, (2 - row) * 0.22 + 0.16, (2 - row) * 0.22 + 0.34))))
    },
  }
}

/* ---------- 三層塔與 3→6→8 這條路 ---------- */

function setup(p: HeroPalette): Hero {
  const cols = route(DATA.triangle)
  const { group, tiles, spot } = terraces(p, 3, 1.75, 0.55, 1.5, (r, c) => (cols[r] === c ? stained(p, 'chosen', 'stone', 0.3) : p.pale('stone')))
  const steps = cols.slice(1).map((c, i) => {
    const a = spot(i, cols[i], 0.2).add(v((c - cols[i] - 0.5) * 0.7, 0, 0.6))
    const b = spot(i + 1, c, 0.2).add(v(0, 0, -0.5))
    const duct = new Duct(p, over(a, b, 0.3, 0.1), stained(p, 'chosen'), 0.09, i + 3)
    group.add(duct)
    return duct
  })
  const post = pedestal(p, p.soft('stone'), 1.1, 0.55, 6)
  post.position.set(4.1, -0.42, 0.5)
  const total = seated(p, 0.55, p.crystal(), 4)
  total.group.position.set(4.1, 0.68, 0.5)
  const arm = rail(p, v(2.95, -0.2, 1.5), v(3.75, -0.2, 0.8), 0.045)
  group.add(post, total.group, arm)
  return {
    group,
    seconds: 4,
    parts: [...tiles.map((tile) => [tile]), [total.group, post]],
    anchors: { [tiles.length]: [total.group] },
    pose(u, theme) {
      cols.forEach((c, r) => { tiles[at(r, c)].position.y = spot(r, c, 0.02).y + settle(phase(u, r * 0.24, 0.2 + r * 0.24)) * 0.12 })
      steps.forEach((duct, i) => duct.grow(easeInOut(phase(u, 0.16 + i * 0.24, 0.4 + i * 0.24))))
      const t = phase(u, 0.7, 1)
      total.gem.scale.setScalar(0.72 + 0.28 * settle(t))
      glow(total.gem, theme.accent, bump(t) * 0.8 + t * 0.12)
    },
  }
}

/* ---------- 一格回看下面兩格 ---------- */

function decision(p: HeroPalette): Hero {
  const { group, tiles, spot } = terraces(p, 2, 3.5, 1.25, 1.9, (r, c) => (r === 0 ? p.pale('stone') : c === 0 ? stained(p, 'chosen', 'stone', 0.3) : stained(p, 'source', 'stone', 0.36)))
  const gems = [[0, 0, 1.55], [1, 0, 1.2], [1, 1, 0.72]].map(([r, c, high], i) => {
    const gem = p.carve(columnGeometry(0.48, i + 2), i === 0 ? p.crystal() : p.pale('crystal'))
    gem.position.copy(spot(r, c, 0.14))
    group.add(gem)
    return { gem, high }
  })
  const own = seated(p, 0.36, p.bold('crystal'), 7)
  own.group.position.copy(spot(0, 0, 0.14)).add(v(1.3, 0, 0))
  group.add(own.group)
  const pick = medal(p, 0.5, p.bold())
  pick.position.copy(spot(0, 0, 0)).add(v(0, -0.28, 1.05))
  group.add(pick)
  const feeds = [0, 1].map((c) => {
    const side = c === 0 ? -1 : 1
    const a = spot(1, c, 0.3 + gems[c + 1].high)
    const b = pick.position.clone().add(v(side * 0.55, 0.02, 0.1))
    const duct = new Duct(p, [a, a.clone().add(v(-side * 0.1, 0.8, 0)), b.clone().add(v(side * 0.9, 0.25, 0.1)), b], stained(p, c === 0 ? 'chosen' : 'source'), c === 0 ? 0.1 : 0.06, c + 4)
    group.add(duct)
    return duct
  })
  return {
    group,
    seconds: 4,
    parts: [[gems[0].gem, tiles[0], pick], [own.group], [gems[1].gem, tiles[1], feeds[0]], [gems[2].gem, tiles[2], feeds[1]]],
    anchors: { 0: [gems[0].gem], 2: [tiles[1]], 3: [tiles[2]] },
    pose(u, theme) {
      gems.slice(1).forEach(({ gem, high }, i) => { gem.scale.y = lerp(0.05, high, settle(phase(u, i * 0.1, 0.24 + i * 0.1))) })
      feeds.forEach((duct, i) => duct.grow(easeInOut(phase(u, 0.26 + i * 0.1, 0.56 + i * 0.1))))
      pick.rotation.y = (1 - settle(phase(u, 0.4, 0.66))) * -1.4
      own.group.position.y = spot(0, 0, 0.14).y + (1 - settle(phase(u, 0.5, 0.7))) * 0.8
      const t = phase(u, 0.7, 1)
      gems[0].gem.scale.y = lerp(0.05, gems[0].high, settle(t))
      glow(gems[0].gem, theme.accent, bump(t) * 0.8 + t * 0.1)
    },
  }
}

/* ---------- 正中央一塊石頭，掐斷往外傳的路數 ---------- */

function grid(p: HeroPalette): Hero {
  const { table } = counts()
  const open = counts(false).count
  const { size, blocked } = DATA
  const unit = 1.7
  const plate = board(p, size, size, unit, (r, c) => (r === blocked.r && c === blocked.c ? stained(p, 'invalid', 'stone', 0.4) : r === size - 1 && c === size - 1 ? stained(p, 'chosen', 'stone', 0.3) : (r + c) % 2 ? p.soft('stone') : p.pale('stone')), { seed: 3 })
  const { group } = plate
  const tall = (value: number) => 0.1 + value * 0.42
  const gems = table.map((row, r) => row.map((value, c) => {
    if (value === 0) return null
    const gem = p.carve(columnGeometry(0.4, r * 3 + c + 1), r === size - 1 && c === size - 1 ? p.crystal() : p.pale('crystal'))
    gem.position.copy(plate.at(r, c, 0.12)).add(v(0.34, 0, -0.34))
    group.add(gem)
    return gem
  }))
  const rock = boulder(p, 0.62, 5, stained(p, 'invalid', 'stone', 0.08), plate.at(blocked.r, blocked.c, 0.62).add(v(0.1, 0, -0.2)))
  group.add(rock)
  // 右下角立一根銅尺，圈停在沒有障礙時的高度。
  const corner = plate.at(size - 1, size - 1, 0.12).add(v(0.34, 0, -0.34))
  const pole = rail(p, corner.clone().add(v(0.62, -0.1, 0)), corner.clone().add(v(0.62, tall(open) + 0.25, 0)), 0.04)
  const ring = hoop(p, 0.52, 0.065)
  ring.position.copy(corner)
  group.add(pole, ring)
  const ways = table.flatMap((row, r) => row.flatMap((value, c) => [[r - 1, c], [r, c - 1]].flatMap(([y, x]) => {
    if (value === 0 || y < 0 || x < 0 || table[y][x] === 0) return []
    const last = r === size - 1 && c === size - 1
    const [a, b] = [plate.at(y, x, 0.17), plate.at(r, c, 0.17)]
    const way = b.clone().sub(a).normalize()
    const duct = new Duct(p, [a.clone().addScaledVector(way, 0.5), a.clone().addScaledVector(way, 0.75).setY(0.4), b.clone().addScaledVector(way, -0.75).setY(0.4), b.clone().addScaledVector(way, -0.45)], last ? stained(p, 'chosen') : p.bold(), 0.06, r * 5 + c + x)
    group.add(duct)
    return [{ duct, turn: r + c }]
  })))
  return {
    group,
    seconds: 5,
    parts: [...table.flatMap((row, r) => row.map((_, c) => (r === blocked.r && c === blocked.c ? [rock, plate.tiles[r][c]] : [gems[r][c]!, plate.tiles[r][c]]))), [ring, pole]],
    anchors: { ...Object.fromEntries(table.flatMap((row, r) => row.map((_, c) => [r * size + c, [plate.tiles[r][c]]]))), [size * size]: [ring] },
    told: () => true,
    pose(u, theme) {
      const drop = settle(phase(u, 0, 0.16))
      rock.position.y = 0.62 + (1 - drop) * 1.8
      ways.forEach(({ duct, turn }) => duct.grow(easeInOut(phase(u, 0.14 + turn * 0.14, 0.32 + turn * 0.14))))
      table.forEach((row, r) => row.forEach((value, c) => {
        const gem = gems[r][c]
        if (!gem) return
        const t = phase(u, 0.12 + (r + c) * 0.15, 0.32 + (r + c) * 0.15)
        gem.scale.y = lerp(0.05, tall(value), settle(t))
        glow(gem, theme.accent, bump(t) * 0.7)
      }))
      ring.position.y = 0.12 + lerp(tall(table[size - 1][size - 1]), tall(open), easeInOut(phase(u, 0.02, 0.22)))
      ring.scale.setScalar(0.94 + 0.06 * cue(u, 0, 1))
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.46, yaw: -0.26 }],
  setup: [setup, { pitch: 0.52, yaw: 0 }],
  decision: [decision, { pitch: 0.36, yaw: 0, room: [30, 14, 34, 14] }],
  grid: [grid, { pitch: 0.72, yaw: -0.2, room: [16, 60, 14, 14] }],
})
