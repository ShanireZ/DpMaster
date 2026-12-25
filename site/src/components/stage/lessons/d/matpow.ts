import { Group } from 'three'
import type { Matrix } from '../../../../algorithms/matrix-power/index.ts'
import { companionMatrix } from '../../../../algorithms/matrix-power/index.ts'
import type { Craft } from '../../craft.ts'
import { bench, block, bump, cue, Duct, over, settle, shine, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, facet, phase, tileGeometry } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { brassFrame, pedestal } from '../../scenes/joinery.ts'
import { layMachine } from '../../scenes/machine.ts'
import { lesson } from '../kit.ts'
import { beacon, board, columnGeometry, columns, sign } from '../props.ts'
import { advance, DATA, NODES, states, steps } from './matpow.nodes.ts'

const tall = (value: number, scale = 0.42) => 0.16 + Math.log2(value + 1) * scale

/** 疊了 count 片的矩陣：每平方一次厚度加倍，最上面一片是 2×2 的格子。 */
function folded(p: HeroPalette, count: number, thick: number, tone: Craft, seed: number) {
  const group = new Group()
  const slabs = Array.from({ length: count }, (_, k) => {
    const slab = new Group()
    slab.add(p.carve(facet(tileGeometry(1.7, thick * 0.78, 1.7, 0.03), seed + k, 0, 0.22), k % 2 ? p.pale('stone') : tone))
    slab.position.y = (k + 0.5) * thick
    group.add(slab)
    return slab
  })
  const top = slabs[count - 1]
  for (const [i, [x, z]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
    const cell = block(p, 0.74, 0.1, 0.74, i === 3 ? p.shade('stone') : tone, seed + i)
    cell.position.set(x * 0.4, thick * 0.45, z * 0.4)
    top.add(cell)
  }
  const rim = brassFrame(p, 1.74, 1.74, 0.12)
  rim.position.y = thick * 0.2
  top.add(rim)
  return {
    group,
    top: count * thick + 0.12,
    /** 後一半是把前一半折上來的。 */
    fold(t: number) {
      slabs.forEach((slab, k) => {
        const late = k >= count / 2 && count > 1
        const on = late ? settle(phase(t, 0.3 + (k - count / 2) * 0.03, 0.8 + (k - count / 2) * 0.03)) : settle(phase(t, 0, 0.4))
        slab.position.y = (k + 0.5) * thick + (1 - on) * (late ? 0.9 : 0.35)
      })
    },
  }
}

/* ---------- 頁首：狀態一路穿過折厚的矩陣，跳過用不到的那一疊 ---------- */

function top(p: HeroPalette): Hero {
  const group = new Group()
  const all = steps()
  const at = [-4.3, -1.5, 1.3, 4.1]
  const thick = 0.24
  const table = bench(p, 11, 2.2, p.shade('stone'))
  table.position.z = -0.8
  group.add(table)
  const stacks = all.map(({ bit, used }) => {
    const stack = folded(p, 2 ** bit, thick, used ? p.bold('stone') : p.deep('stone'), bit * 9 + 2)
    stack.group.position.set(at[bit], 0.1, -0.8)
    group.add(stack.group)
    return stack
  })
  const path = states()
  const spots = [-5.9, -2.9, 2.7, 5.9].map((x) => v(x, 0, 1.5))
  const stops = path.map(({ value }, i) => {
    const stop = new Group()
    const tile = block(p, 1.4, 0.3, 0.92, i === path.length - 1 ? stained(p, 'chosen', 'stone', 0.3) : p.pale('stone'), i + 4)
    tile.position.y = -0.27
    stop.add(tile)
    const gems = value.map((term, k) => {
      const gem = p.carve(columnGeometry(0.2, i * 2 + k + 3), k === 0 ? p.crystal() : p.pale('crystal'))
      gem.position.set(k * 0.56 - 0.28, -0.14, 0)
      gem.scale.y = tall(term, 0.13)
      stop.add(gem)
      return gem
    })
    stop.position.copy(spots[i])
    group.add(stop)
    return { stop, gems }
  })
  const arcs = path.slice(1).map(({ through }, i) => {
    const crest = v(at[through!], stacks[through!].top + 0.42, -0.8)
    const a = spots[i].clone().add(v(0.3, 0.75))
    const b = spots[i + 1].clone().add(v(-0.35, tall(path[i + 1].value[0], 0.13) + 0.1))
    const arcTone = stained(p, 'chosen')
    const pair = [
      new Duct(p, [a, a.clone().add(v(0, 1)), crest.clone().add(v(-1.2, 0.3, 0.2)), crest], arcTone, 0.1, i + 3),
      new Duct(p, [crest, crest.clone().add(v(1.1, 0.3, 0.3)), b.clone().add(v(-0.1, 1.3)), b], arcTone, 0.1, i + 7),
    ]
    group.add(...pair)
    return pair
  })
  return {
    group,
    seconds: 7,
    parts: [...stacks.map((stack) => [stack.group]), ...stops.map(({ stop }) => [stop])],
    told: () => true,
    pose(u, theme) {
      stacks.forEach((stack, k) => stack.fold(phase(u, k * 0.1, 0.24 + k * 0.1)))
      arcs.forEach(([up, down], k) => {
        const start = 0.4 + k * 0.18
        up.grow(easeInOut(phase(u, start, start + 0.1)))
        down.grow(easeInOut(phase(u, start + 0.08, start + 0.2)))
      })
      stops.forEach(({ gems }, i) => {
        const t = i === 0 ? phase(u, 0, 0.2) : phase(u, 0.38 + i * 0.18, 0.46 + i * 0.18)
        gems.forEach((gem, k) => { gem.scale.y = 0.05 + tall(path[i].value[k], 0.13) * settle(t) })
        shine(gems, theme.accent, bump(t) * 0.6)
      })
    },
  }
}

/* ---------- 一格一格走，終點遠得走不到 ---------- */

function explode(p: HeroPalette): Hero {
  const terms = NODES.explode().slice(0, DATA.shown).map(({ value }) => Number(value))
  const group = new Group()
  const line = columns(p, terms, 1.05, { high: 1.5, deep: 0.95, seed: 4, tone: () => p.pale('stone') })
  line.group.position.set(-3, 0, 1)
  group.add(line.group)
  // 後面的路越遠越小，一直退到天邊的塔。
  const far = Array.from({ length: 13 }, (_, k) => {
    const t = (k + 1) / 13
    const s = 1 - t * 0.72
    const slab = block(p, 0.9 * s, 0.22 * s, 0.82 * s, k % 2 ? p.shade('stone') : p.deep('stone'), k + 3)
    slab.position.set(0.55 + Math.sin(t * 2.2) * 3.4 + t * 1.1, 0.02 + t * t * 0.9, 1 - t * 7.4)
    group.add(slab)
    return slab
  })
  const end = far.at(-1)!.position
  const goal = beacon(p, 0.52, stained(p, 'invalid', 'crystal', 0.1), 1.1, 6)
  goal.group.position.copy(end).add(v(0.6, 0.05, -0.8))
  group.add(goal.group)
  const hops = terms.slice(2).map((_, k) => {
    const i = k + 2
    const top = (j: number) => v(-3 + line.x(j), 0.16 + line.tall(terms[j]) + 0.42, 1)
    const hop = new Duct(p, over(top(i - 1), top(i).add(v(-0.12, 0)), 0.3), p.soft(), 0.05, i)
    group.add(hop)
    return hop
  })
  return {
    group,
    seconds: 4.4,
    parts: [...line.gems.map((gem, i) => [gem, line.tiles[i]]), [goal.group]],
    told: () => true,
    pose(u, theme) {
      terms.forEach((value, i) => line.lift(i, value, cue(u, i, terms.length, 0, 0.55), theme))
      hops.forEach((hop, k) => hop.grow(easeInOut(cue(u, k + 1, terms.length, 0.05, 0.6))))
      far.forEach((slab, k) => { slab.scale.setScalar(0.82 + 0.18 * settle(cue(u, k, far.length, 0.45, 0.9))) })
      shine([goal.gem], theme.invalid, bump(phase(u, 0.84, 1)) * 0.5)
    },
  }
}

/** 狀態與矩陣相乘的圖：入口、格子、出口，水只走不是 0 的格子。 */
function flow(p: HeroPalette, matrix: Matrix, side: 'left' | 'back', values?: { old: number[]; next: number[] }): Hero {
  const n = matrix.length
  const group = new Group()
  const machine = layMachine(p, matrix, side, {
    cell: (r, c) => (matrix[r][c] === 0 ? p.deep('stone') : side === 'back' && r === 0 ? stained(p, 'chosen', 'stone', 0.3) : p.pale('stone')),
    end: p.pale('stone'),
  })
  group.add(machine.group)
  const rise = (value: number) => 0.3 + value * 0.12
  const gems = values && [...values.old.map((value, i) => ({ value, spot: machine.inAt[i], source: true })), ...values.next.map((value, i) => ({ value, spot: machine.outAt[i], source: false }))].map(({ value, spot, source }, i) => {
    const gem = p.carve(columnGeometry(0.3, i + 3), source ? stained(p, 'source', 'crystal', 0.1) : p.crystal())
    gem.position.copy(spot).add(v(source ? -0.12 : 0, 0.14, source ? 0 : 0.12))
    group.add(gem)
    return { gem, value }
  })
  const links = Array.from({ length: n }, (_, output) => Array.from({ length: n }, (_unused, input) => ({ output, input })))
    .flat()
    .filter(({ input, output }) => (side === 'left' ? matrix[input][output] : matrix[output][input]) !== 0)
    .map(({ input, output }) => ({ output, ducts: machine.link(input, output, stained(p, 'source'), output === 0 ? stained(p, 'chosen') : p.soft()) }))
  return {
    group,
    seconds: 4.8,
    parts: [...machine.ins.map((tile, i) => (gems ? [gems[i].gem, tile] : [tile])), ...machine.cells.flat().map((cell) => [cell]), ...machine.outs.map((tile, i) => (gems ? [gems[n + i].gem, tile] : [tile]))],
    told: () => true,
    pose(u, theme) {
      links.forEach(({ ducts: [first, second] }, k) => {
        const start = 0.08 + (k / links.length) * 0.56
        first.grow(easeInOut(phase(u, start, start + 0.16)))
        second.grow(easeInOut(phase(u, start + 0.13, start + 0.3)))
      })
      gems?.forEach(({ gem, value }, i) => {
        const t = i < n ? cue(u, i, n, 0, 0.14) : phase(u, 0.4 + (i - n) * 0.28, 0.64 + (i - n) * 0.28)
        gem.scale.y = 0.05 + rise(value) * settle(t)
        shine([gem], theme.accent, bump(t) * 0.5)
      })
    },
  }
}

/* ---------- 二進位挑冪 ---------- */

function square(p: HeroPalette): Hero {
  const all = steps()
  const group = new Group()
  const x = (k: number) => (k - (all.length - 1) / 2) * 2.5
  const places = all.map(({ bit, used, power }) => {
    const place = board(p, 2, 2, 0.88, (r, c) => (r + c === 2 ? p.deep('stone') : used ? stained(p, 'chosen', 'stone', 0.4) : p.pale('stone')), { seed: bit + 2, legs: 0 })
    place.group.position.set(x(bit), 0.9, -1)
    const post = pedestal(p, p.soft('stone'), 1.14, 0.8, bit + 3)
    post.position.set(x(bit), -0.42, -1)
    group.add(place.group, post)
    const gems = power.flat().map((value, i) => {
      const gem = p.carve(columnGeometry(0.24, bit * 4 + i + 3), used ? p.crystal() : p.pale('crystal'))
      gem.position.copy(place.at(Math.floor(i / 2), i % 2, 0.12))
      place.group.add(gem)
      return { gem, high: tall(value, 0.22) }
    })
    const tile = block(p, 0.82, 0.42, 0.72, used ? stained(p, 'chosen', 'stone', 0.3) : p.deep('stone'), bit + 5)
    tile.position.set(x(bit), -0.2, 0.75)
    group.add(tile)
    return { place, gems, tile, used }
  })
  const arcs = all.slice(1).flatMap(({ bit }) => [-0.22, 0.22].map((side) => {
    // 平方就是同一個矩陣用兩次：兩道並排的水路。
    const arc = new Duct(p, over(v(x(bit - 1) + 0.98, 1.05, -1 + side), v(x(bit) - 0.98, 1.05, -1 + side), 0.3), p.soft(), 0.055, bit * 2 + 3)
    group.add(arc)
    return { arc, bit }
  }))
  const goal = sign(p, 0.62, p.bold(), 0.62, 5)
  goal.group.position.set(0, -0.42, 3.4)
  group.add(goal.group)
  const picks = all.filter(({ used }) => used).map(({ bit }) => {
    const side = Math.sign(x(bit))
    const pick = new Duct(p, [v(x(bit), -0.1, 1.15), v(x(bit), 0.4, 2.2), v(side * (1.4 + bit * 0.3), 0.5 + (bit === 3 ? 0.7 : 0), 3.4), v(side * 0.68, 0.72 + (bit === 3 ? 0.34 : 0), 3.4)], stained(p, 'chosen'), 0.085, bit + 5)
    group.add(pick)
    return pick
  })
  return {
    group,
    seconds: 5,
    parts: [...places.map(({ place }) => [place.group]), ...places.map(({ tile }) => [tile]), [goal.group]],
    told: () => true,
    pose(u, theme) {
      places.forEach(({ gems }, k) => gems.forEach(({ gem, high }) => { gem.scale.y = 0.05 + high * settle(phase(u, k * 0.13, 0.18 + k * 0.13)) }))
      arcs.forEach(({ arc, bit }) => arc.grow(easeInOut(phase(u, bit * 0.13 - 0.05, bit * 0.13 + 0.08))))
      picks.forEach((pick, k) => pick.grow(easeInOut(phase(u, 0.58 + k * 0.07, 0.78 + k * 0.07))))
      const t = phase(u, 0.84, 1)
      goal.face.rotation.y = (1 - settle(t)) * -1
      shine([goal.face], theme.accent, bump(t) * 0.4)
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.26, yaw: -0.2 }],
  explode: [explode, { pitch: 0.24, yaw: 0.04, room: [34, 14, 14, 14] }],
  step: [(p) => flow(p, DATA.fib, 'left', advance()), { pitch: 0.72, yaw: -0.22, room: [24, 14, 34, 14] }],
  square: [square, { pitch: 0.42, yaw: 0, room: [30, 14, 34, 14] }],
  rows: [(p) => flow(p, companionMatrix(DATA.coef), 'back'), { pitch: 0.82, yaw: -0.04, room: [34, 60, 14, 14] }],
})
