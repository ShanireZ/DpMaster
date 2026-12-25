import { Group } from 'three'
import type { Object3D } from 'three'
import { bench, block, bump, cue, Duct, medal, over, settle, stack, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, facet, lerp, phase, tileGeometry } from '../../kit.ts'
import { glow } from '../../scenes/hero.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { board, columnGeometry } from '../props.ts'
import { costs, DATA, id, NODES, table, walk } from './edit.nodes.ts'

const STATE = { keep: 'source', del: 'invalid', ins: 'chosen', sub: 'current' } as const

/** 三種操作的牌：刪是一槓、插是十字、改是一對錯開的箭。 */
function mark(p: HeroPalette, kind: 'del' | 'ins' | 'sub', size: number): Group {
  const group = new Group()
  const bar = (w: number, h: number, x: number, y: number, turn = 0) => {
    const mesh = p.carve(facet(tileGeometry(w * size, 0.14, h * size, 0.03).rotateX(Math.PI / 2), 4, 0, 0.12), p.brass())
    mesh.position.set(x * size, y * size, 0)
    mesh.rotation.z = turn
    group.add(mesh)
  }
  if (kind !== 'sub') bar(0.86, 0.22, 0, 0)
  if (kind === 'ins') bar(0.22, 0.86, 0, 0)
  if (kind === 'sub') for (const side of [-1, 1]) {
    bar(0.7, 0.15, 0, side * 0.2)
    bar(0.32, 0.15, side * 0.27, side * 0.2 + side * side * 0.1, -side * 0.75)
    bar(0.32, 0.15, side * 0.27, side * 0.2 - 0.1, side * 0.75)
  }
  return group
}

/* ---------- 頁首：整張距離表是一塊起伏的地形，一條最省的路從角落走到角落 ---------- */

function top(p: HeroPalette): Hero {
  const t = table()
  const path = walk()
  const [rows, cols] = [t.length, t[0].length]
  const unit = 1.14
  const on = (r: number, c: number) => path.some((step) => step.r === r && step.c === c)
  const plate = board(p, rows, cols, unit, (r, c) => (on(r, c) ? p.pale('stone') : r === 0 || c === 0 ? p.deep('stone') : p.soft('stone')), { seed: 4 })
  const { group } = plate
  const tall = (value: number) => 0.1 + value * 0.3
  const gems = t.map((row, r) => row.map((value, c) => {
    const gem = p.carve(columnGeometry(0.31, id(r, c)), on(r, c) ? p.crystal() : p.pale('crystal'))
    gem.position.copy(plate.at(r, c, 0.12))
    gem.scale.y = tall(value)
    group.add(gem)
    return gem
  }))
  const tip = ({ r, c }: { r: number; c: number }) => plate.at(r, c, 0.2 + tall(t[r][c]))
  const steps = path.slice(1).map((step, i) => {
    const duct = new Duct(p, over(tip(path[i]), tip(step), 0.36, 0), stained(p, STATE[step.op!]), 0.075, i + 3)
    group.add(duct)
    return duct
  })
  // 右側三座牌：刪、插、改，各用自己的顏色。
  const signs = (['del', 'ins', 'sub'] as const).map((kind, k) => {
    const at = v((cols * unit) / 2 + 1.35, 0, (k - 1) * 1.9)
    const post = pedestal(p, p.soft('stone'), 1.05, 0.5, k + 4)
    post.position.copy(at).setY(-0.68)
    const face = medal(p, 0.56, stained(p, STATE[kind], 'stone', 0.04))
    const glyph = mark(p, kind, 0.72)
    glyph.position.z = 0.26
    face.add(glyph)
    face.position.copy(at).setY(0.92)
    group.add(post, face)
    return face
  })
  return {
    group,
    seconds: 7,
    parts: gems.flatMap((row, r) => row.map((gem, c) => [gem, plate.tiles[r][c]])),
    pose(u, theme) {
      gems.forEach((row, r) => row.forEach((gem, c) => {
        const at = phase(u, (r + c) * 0.065, (r + c) * 0.065 + 0.16)
        gem.scale.y = lerp(0.05, tall(t[r][c]), settle(at))
        glow(gem, theme.accent, bump(at) * 0.6)
      }))
      signs.forEach((face, k) => { face.rotation.y = -0.24 + (1 - settle(phase(u, 0.3 + k * 0.08, 0.5 + k * 0.08))) * -1.5 })
      steps.forEach((duct, i) => duct.grow(easeInOut(cue(u, i, steps.length, 0.56, 1))))
    },
  }
}

/* ---------- 三排字牌：抽掉一塊、補上一塊、換掉一塊 ---------- */

function setup(p: HeroPalette): Hero {
  const group = new Group()
  const unit = 1.24
  const rows = DATA.operations.map(({ kind, word, mark: hit, result }, r) => {
    const place = v(-0.6, (2 - r) * 0.86, (r - 1) * 1.7)
    const slots = Math.max(word.length, result.length)
    const tray = bench(p, 4 * unit + 0.3, 1.2, p.shade('stone'), r === 2 ? 0.42 : 0)
    tray.position.copy(place)
    group.add(tray)
    if (r < 2) for (const side of [-1, 1]) {
      const post = pedestal(p, p.soft('stone'), (2 - r) * 0.86 + 0.4, 0.4, r + side + 5)
      post.position.copy(place).add(v(side * 2.1, -0.26 - (2 - r) * 0.86 - 0.4))
      group.add(post)
    }
    const x = (i: number) => place.x + (i - 1.5) * unit
    const cubes = word.split('').map((_, i) => {
      const cube = block(p, 1.06, 0.5, 1.0, kind === 'del' && i === hit ? stained(p, 'invalid', 'stone', 0.24) : kind === 'sub' && i === hit ? stained(p, 'current', 'stone', 0.3) : p.pale('stone'), r * 7 + i + 1)
      const rest = v(x(i), place.y + 0.26, place.z)
      cube.position.copy(rest)
      group.add(cube)
      return { cube, rest }
    })
    // 右邊一塊牌說這一排在做什麼。
    const face = medal(p, 0.5, stained(p, STATE[kind], 'stone', 0.04))
    const glyph = mark(p, kind, 0.66)
    glyph.position.z = 0.24
    face.add(glyph)
    face.position.copy(place).add(v(3.5, 0.52, 0))
    const arm = rail(p, place.clone().add(v(2.65, -0.12)), place.clone().add(v(3.5, -0.12)), 0.045)
    group.add(face, arm)
    const extra = kind === 'ins' ? block(p, 1.06, 0.5, 1.0, stained(p, 'chosen', 'stone', 0.2), r + 20) : null
    if (extra) group.add(extra)
    return { kind, cubes, face, extra, goal: v(x(slots - 1), place.y + 0.26, place.z), hit, arm }
  })
  return {
    group,
    seconds: 4.8,
    parts: rows.flatMap(({ cubes, face, extra, arm }) => [...cubes.map(({ cube }) => [cube]), [face, arm, ...(extra ? [extra] : [])]]),
    anchors: Object.fromEntries(rows.flatMap(({ face }, r) => {
      const before = rows.slice(0, r).reduce((total, { cubes }) => total + cubes.length + 1, 0)
      return [[before + rows[r].cubes.length, [face]]]
    })),
    told: () => true,
    pose(u) {
      rows.forEach(({ kind, cubes, face, extra, goal, hit }, r) => {
        const t = phase(u, 0.14 + r * 0.26, 0.42 + r * 0.26)
        cubes.forEach(({ cube, rest }, i) => {
          cube.position.copy(rest).add(v(0, (1 - settle(cue(u, r * 2 + i, 9, 0, 0.3))) * 0.6))
          if (i === hit && kind === 'del') cube.position.add(v(0, easeInOut(t) * 0.62, 0))
          if (i === hit && kind === 'sub') cube.rotation.x = easeInOut(t) * Math.PI * 2
        })
        if (extra) extra.position.copy(goal).add(v(0, (1 - settle(t)) * 1.1, 0))
        if (extra) extra.visible = t > 0
        face.rotation.y = (1 - settle(phase(t, 0, 0.7))) * -1.5
      })
    },
  }
}

/* ---------- 三個鄰格往右下角匯合，每條路各要多少 ---------- */

function transition(p: HeroPalette): Hero {
  const unit = 2.5
  const colours = [stained(p, 'source', 'stone', 0.34), stained(p, 'invalid', 'stone', 0.42), stained(p, 'chosen', 'stone', 0.32), p.pale('stone')]
  const plate = board(p, 2, 2, unit, (r, c) => colours[r * 2 + c], { seed: 5 })
  const { group } = plate
  const highs = [0.95, 1.35, 1.35, 1.35]
  const gems = highs.map((high, i) => {
    const gem = p.carve(columnGeometry(0.42, i + 3), i === 3 ? p.crystal() : p.pale('crystal'))
    gem.position.copy(plate.at(Math.floor(i / 2), i % 2, 0.12)).add(v(i % 2 ? 0.25 : -0.25, 0, -0.35))
    gem.scale.y = high
    group.add(gem)
    return gem
  })
  const goal = plate.at(1, 1, 0.2)
  const ways = [
    { a: plate.at(0, 0, 0.24).add(v(0.45, 0, 0.45)), b: goal.clone().add(v(-0.6, 0, -0.5)), state: 'source' as const, kind: 'sub' as const },
    { a: plate.at(0, 1, 0.24).add(v(-0.2, 0, 0.6)), b: goal.clone().add(v(-0.2, 0, -0.75)), state: 'invalid' as const, kind: 'del' as const },
    { a: plate.at(1, 0, 0.24).add(v(0.6, 0, 0.3)), b: goal.clone().add(v(-0.75, 0, 0.3)), state: 'chosen' as const, kind: 'ins' as const },
  ]
  const ducts = ways.map(({ a, b, state, kind }, i) => {
    const duct = new Duct(p, over(a, b, 0.62), stained(p, state), 0.09, i + 3)
    // 半路上掛一塊小牌，寫著這條路是哪一種操作。
    const face = medal(p, 0.34, stained(p, STATE[kind], 'stone', 0.04))
    const glyph = mark(p, kind, 0.46)
    glyph.position.z = 0.18
    face.add(glyph)
    face.position.copy(a).lerp(b, 0.5).add(v(0, 0.86, 0))
    face.rotation.x = -0.4
    group.add(duct, face)
    return { duct, face, rest: face.position.clone() }
  })
  return {
    group,
    seconds: 4.4,
    parts: gems.map((gem, i) => [gem, plate.tiles[Math.floor(i / 2)][i % 2], ...(i < 3 ? [ducts[i].duct, ducts[i].face] : [])]),
    anchors: Object.fromEntries(gems.map((gem, i) => [i, [i < 2 ? gem : plate.tiles[1][i % 2]]])),
    told: () => true,
    pose(u, theme) {
      gems.forEach((gem, i) => {
        const t = i < 3 ? phase(u, i * 0.07, 0.24 + i * 0.07) : phase(u, 0.74, 1)
        gem.scale.y = lerp(0.05, highs[i], settle(t))
        glow(gem, theme.accent, i === 3 ? bump(t) * 0.8 + t * 0.1 : 0)
      })
      ducts.forEach(({ duct, face, rest }, i) => {
        duct.grow(easeInOut(phase(u, 0.26 + i * 0.13, 0.5 + i * 0.13)))
        const t = settle(phase(u, 0.36 + i * 0.13, 0.56 + i * 0.13))
        face.position.copy(rest).add(v(0, (1 - t) * 0.6, 0))
        face.visible = u > 0.36 + i * 0.13
      })
    },
  }
}

/* ---------- 同樣三種操作，兩套價錢 ---------- */

function weighted(p: HeroPalette): Hero {
  const group = new Group()
  const all = costs()
  const thick = 0.24
  const piles: { pile: ReturnType<typeof stack>; holder: Object3D[] }[] = []
  const labels = all.map((row, r) => {
    const place = v(0.7, r === 0 ? 1.4 : 0, r === 0 ? -1.6 : 1.3)
    const tray = bench(p, 6.6, 1.5, p.shade('stone'), r === 0 ? 0 : 0.42)
    tray.position.copy(place)
    group.add(tray)
    if (r === 0) for (const side of [-1, 1]) {
      const post = pedestal(p, p.soft('stone'), 1.65, 0.42, side + 5)
      post.position.copy(place).add(v(side * 2.6, -1.91))
      group.add(post)
    }
    row.forEach((cost, k) => {
      const x = place.x + (k - 1) * 2.1
      const seat = block(p, 1.7, 0.2, 1.3, r === 0 ? p.pale('stone') : p.deep('stone'), r * 3 + k)
      seat.position.set(x, place.y + 0.06, place.z)
      const face = medal(p, 0.36, stained(p, STATE[(['del', 'ins', 'sub'] as const)[k]], 'stone', 0.04))
      const glyph = mark(p, (['del', 'ins', 'sub'] as const)[k], 0.48)
      glyph.position.z = 0.19
      face.add(glyph)
      face.position.set(x - 0.44, place.y + 0.54, place.z + 0.3)
      const pile = stack(p, cost, 0.4, r === 0 ? p.soft('stone') : p.bold('stone'), r * 3 + k + 1, thick)
      pile.group.position.set(x + 0.34, place.y + 0.17, place.z - 0.1)
      group.add(seat, face, pile.group)
      piles.push({ pile, holder: [pile.group, seat, face] })
    })
    const plaque = block(p, 1.0, 0.24, 1.1, r === 0 ? p.pale('stone') : p.bold('stone'), r + 9)
    plaque.position.copy(place).add(v(-4.1, 0, 0))
    const arm = rail(p, place.clone().add(v(-3.35, -0.1)), place.clone().add(v(-3.7, -0.1)), 0.05)
    group.add(plaque, arm)
    return [plaque, arm]
  })
  return {
    group,
    seconds: 4,
    parts: [...piles.map(({ holder }) => holder), ...labels],
    anchors: { ...Object.fromEntries(piles.map(({ holder }, i) => [i, [holder[0], holder[2]]])), 6: [labels[0][0]], 7: [labels[1][0]] },
    told: () => true,
    pose(u) {
      piles.forEach(({ pile }, i) => pile.rise(phase(u, i * 0.1, 0.4 + i * 0.12)))
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.56, yaw: -0.42 }],
  setup: [setup, { pitch: 0.42, yaw: 0, room: [14, 54, 14, 14] }],
  transition: [transition, { pitch: 0.66, yaw: 0, room: [30, 14, 30, 14] }],
  weighted: [weighted, { pitch: 0.36, yaw: 0, room: [30, 14, 14, 40] }],
})
