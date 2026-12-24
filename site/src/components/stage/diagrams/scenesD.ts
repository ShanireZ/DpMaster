import { Group } from 'three'
import type { Object3D } from 'three'
import { clamp, easeInOut, facet, lerp, phase, tileGeometry } from '../kit.ts'
import { crystalGeometry } from '../scenes/gems.ts'
import { hero } from '../scenes/hero.ts'
import type { Hero, HeroPalette } from '../scenes/hero.ts'
import { brassFrame, chessman, rail } from '../scenes/joinery.ts'
import { cornerValues, DATA, DIAGRAM_NODES, squareTable } from './diagramNodes.ts'
import { bench, block, bump, cue, Duct, seated, settle, shine, stack, stained, v } from './parts.ts'

/* ---------- 0/1 矩陣裡最大的全 1 正方形整塊升起 ---------- */

function setup(p: HeroPalette): Hero {
  const cells = DATA.square
  const { side, bottomRight } = squareTable()
  const [rows, cols] = [cells.length, cells[0].length]
  const group = new Group()
  const unit = 1.28
  const at = (r: number, c: number) => v((c - (cols - 1) / 2) * unit, 0, (r - (rows - 1) / 2) * unit)
  group.add(bench(p, cols * unit + 0.28, rows * unit + 0.28))
  const inside = (r: number, c: number) => bottomRight !== null && r <= bottomRight.row && r > bottomRight.row - side && c <= bottomRight.column && c > bottomRight.column - side
  const free = p.soft('stone')
  const best = p.pale('stone')
  const brass = p.brass()
  const tiles = cells.map((row, r) => row.map((value, c) => {
    const tile = new Group()
    if (value === 1) tile.add(block(p, unit - 0.1, 0.36, unit - 0.1, inside(r, c) ? best : free, r * 7 + c))
    else {
      // 空洞：陷下去的井口，蓋著兩道銅柵。
      tile.add(p.carve(facet(tileGeometry(unit - 0.1, 0.1, unit - 0.1, 0.03), r * 7 + c, 0, 0.16), p.shade('stone')))
      for (const lean of [-1, 1]) {
        const bar = p.carve(facet(tileGeometry(unit * 1.16, 0.045, 0.07, 0.015), 5, 0, 0.06), brass)
        bar.rotation.y = (lean * Math.PI) / 4
        bar.position.y = 0.08
        tile.add(bar)
      }
    }
    tile.position.copy(at(r, c)).setY(value === 1 ? 0.18 : 0.04)
    group.add(tile)
    return tile
  }))
  const halo = brassFrame(p, side * unit + 0.02, side * unit + 0.02, 0.2)
  const corner = bottomRight!
  halo.position.copy(at(corner.row - (side - 1) / 2, corner.column - (side - 1) / 2))
  group.add(halo)

  return {
    group,
    seconds: 3.2,
    parts: [...tiles.flat().map((tile) => [tile]), [halo]],
    pose(u, theme) {
      const lift = settle(phase(u, 0.5, 0.85)) * 0.36
      tiles.forEach((row, r) => row.forEach((tile, c) => {
        if (cells[r][c] === 0) return
        const t = phase(u, (r + c) * 0.045, (r + c) * 0.045 + 0.24)
        tile.position.y = 0.18 - (1 - settle(t)) * 0.24 + (inside(r, c) ? lift : 0)
        shine([tile], theme.accent, bump(t) * 0.25 + (inside(r, c) ? clamp(lift) * 0.12 : 0))
      }))
      halo.position.y = 0.1 + lift
    },
  }
}

/* ---------- 三個方向的高度不同，水平面壓在最矮的那一疊上 ---------- */

function square(p: HeroPalette): Hero {
  const [diagonal, up, left, own] = cornerValues()
  const values = [diagonal, up, left]
  const least = Math.min(...values)
  const group = new Group()
  const unit = 2
  const spots = [v(-unit / 2, 0, -unit / 2), v(unit / 2, 0, -unit / 2), v(-unit / 2, 0, unit / 2), v(unit / 2, 0, unit / 2)]
  group.add(bench(p, unit * 2 + 0.3, unit * 2 + 0.3))
  const bases = spots.map((spot, i) => {
    const base = block(p, unit - 0.12, 0.2, unit - 0.12, i === 3 ? p.bold('stone') : p.deep('stone'), i + 3)
    base.position.copy(spot).setY(0.02)
    group.add(base)
    return base
  })
  const thick = 0.46
  const piles = values.map((value, i) => {
    const pile = stack(p, value, 0.62, value === least ? stained(p, 'chosen', 'stone', 0.34) : p.pale('stone'), i + 2, thick)
    pile.group.position.copy(spots[i]).setY(0.12)
    group.add(pile.group)
    return pile
  })
  const result = stack(p, own, 0.62, p.pale('stone'), 7, thick)
  result.group.position.copy(spots[3]).setY(0.12)
  const extra = seated(p, 0.3, p.crystal(), 5)
  extra.group.position.y = own * thick
  result.group.add(extra.group)
  group.add(result.group)
  // 短板的高度：一圈銅框從最高處降到最矮的那一疊。
  const level = brassFrame(p, unit * 2 - 0.1, unit * 2 - 0.1, 0.09)
  group.add(level)

  return {
    group,
    seconds: 4,
    parts: [...piles.map((pile, i) => [pile.group, bases[i]]), [result.group, bases[3]]],
    pose(u, theme) {
      piles.forEach((pile, i) => {
        pile.rise(cue(u, i, piles.length, 0, 0.42))
        shine(pile.discs, theme.chosen, values[i] === least ? phase(u, 0.56, 0.7) * 0.2 : 0)
      })
      level.position.y = lerp(2.1, 0.12 + least * thick, easeInOut(phase(u, 0.38, 0.66)))
      result.rise(phase(u, 0.62, 0.96))
      const top = settle(phase(u, 0.84, 1))
      extra.group.scale.setScalar(0.5 + 0.5 * top)
      shine([extra.gem], theme.accent, 0.1 + bump(phase(u, 0.84, 1)) * 0.7)
    },
  }
}

/* ---------- 兩條路同步走，永遠落在同一條反對角線上 ---------- */

function paths(p: HeroPalette): Hero {
  const { size, step, routes } = DATA.walk
  const group = new Group()
  const unit = 1.42
  const at = (r: number, c: number, y = 0.22) => v((c - (size - 1) / 2) * unit, y, (r - (size - 1) / 2) * unit)
  group.add(bench(p, size * unit + 0.28, size * unit + 0.28))
  const tones = [p.deep('stone'), p.soft('stone')]
  const line = stained(p, 'chosen', 'stone', 0.36)
  const tiles = Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => {
    const tile = block(p, unit - 0.1, 0.24, unit - 0.1, r + c === step ? line : tones[(r + c) % 2], r * 5 + c)
    tile.position.copy(at(r, c, 0.06))
    group.add(tile)
    return tile
  }))
  const lanes = routes.map((route, i) => route.slice(1).map(([r, c], k) => {
    const [a, b] = [at(route[k][0], route[k][1], 0.34), at(r, c, 0.34)]
    const shift = i === 0 ? -0.12 : 0.12
    for (const end of [a, b]) end.add(v(shift, 0, -shift))
    const away = b.clone().sub(a).multiplyScalar(0.33)
    const duct = new Duct(p, [a, a.clone().add(away), b.clone().sub(away), b], i === 0 ? p.pale() : stained(p, 'source', 'paper'), 0.06, i * 9 + k)
    group.add(duct)
    return duct
  }))
  const walkers = routes.map((_, i) => {
    const piece = chessman(p, i === 0 ? p.pale('stone') : stained(p, 'source', 'stone', 0.3), i + 3, 1.3)
    group.add(piece)
    return piece
  })
  const rod = rail(p, at(-0.55, size - 0.45, 0.3), at(size - 0.45, -0.55, 0.3), 0.05)
  group.add(rod)
  // 反對角線的名牌立在桿子的起點。
  const mark = seated(p, 0.2, stained(p, 'chosen', 'crystal'), 6)
  mark.group.position.copy(at(size - 0.45, -0.55, 0.36))
  group.add(mark.group)
  const goal = crystalGeometry(0.24, 4, 1.3)
  const finish = p.carve(goal, p.crystal())
  finish.position.copy(at(size - 1, size - 1, 0.5))
  group.add(finish)
  const band = Array.from({ length: size }, (_, x) => [tiles[x][step - x] as Object3D])

  return {
    group,
    seconds: 4.4,
    parts: [...walkers.map((piece) => [piece]), ...band, [rod, mark.group]],
    anchors: { [routes.length + size]: [mark.group] },
    pose(u, theme) {
      const far = phase(u, 0.05, 0.8) * step
      const now = Math.min(step - 1, Math.floor(far))
      const t = easeInOut(far - now)
      walkers.forEach((piece, i) => {
        const [a, b] = [routes[i][now], routes[i][now + 1]]
        piece.position.lerpVectors(at(a[0], a[1], 0.18), at(b[0], b[1], 0.18), t)
        piece.position.y += bump(t) * 0.4
        // 出發時兩枚棋在同一格，各讓半步。
        const apart = 0.3 * (1 - clamp(far))
        piece.position.x += i === 0 ? -apart : apart
        lanes[i].forEach((duct, k) => duct.grow(k < step ? easeInOut(clamp(far - k)) : 0))
      })
      const arrive = phase(u, 0.74, 1)
      band.forEach(([tile], x) => shine([tile], theme.chosen, bump(phase(arrive, x * 0.12, x * 0.12 + 0.6)) * 0.6 + arrive * 0.1))
      rod.position.y = (1 - settle(arrive)) * 0.5
    },
  }
}

export const SCENES = {
  'd/setup': hero(DIAGRAM_NODES['d/setup'], setup, { pitch: 0.96, yaw: 0.12, sway: 0, floor: -0.68, turnLimit: 0.6, room: [12, 12, 34, 12] }),
  'd/square': hero(DIAGRAM_NODES['d/square'], square, { pitch: 0.62, yaw: 0.24, sway: 0, floor: -0.68, turnLimit: 0.6, room: [30, 84, 30, 12] }),
  'd/paths': hero(DIAGRAM_NODES['d/paths'], paths, { pitch: 0.74, yaw: 0.12, sway: 0, floor: -0.68, turnLimit: 0.6, room: [30, 12, 12, 70] }),
}
