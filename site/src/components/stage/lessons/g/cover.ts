import { Group } from 'three'
import { block, bump, cue, Duct, settle, shine, stack, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, phase } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { pedestal, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { columns, lamps, sign, wreath } from '../props.ts'
import { climb, DATA, members, NODES } from './cover.nodes.ts'

/** 一塊蓋板：蓋幾個元素就有幾格寬，中間立一個提鈕。 */
function lid(p: HeroPalette, count: number, unit: number, tone: 'chosen' | 'source' | null, seed: number) {
  const group = new Group()
  const material = tone ? stained(p, tone, 'stone', 0.12) : p.soft('stone')
  for (let k = 0; k < count; k++) {
    const slab = block(p, unit - 0.06, 0.3, unit * 0.98, material, seed + k)
    slab.position.x = (k - (count - 1) / 2) * unit
    group.add(slab)
  }
  const wide = (count * unit) / 2 - 0.2
  for (const z of [-0.34, 0.34]) group.add(rail(p, v(-wide, 0.2, z * unit), v(wide, 0.2, z * unit), 0.045))
  const knob = pedestal(p, p.brass(), 0.42, 0.17, seed)
  knob.position.y = 0.14
  group.add(knob)
  return group
}

/* ---------- 頁首：A、B 兩塊蓋板拼滿四格，全包的 C 擱在一旁 ---------- */

function top(p: HeroPalette): Hero {
  const { choices } = DATA
  const group = new Group()
  const unit = 1.3
  const wells = columns(p, [1, 1, 1, 1], unit, { most: 1, high: 0.4, seed: 4, tone: () => p.pale('stone'), gem: () => p.crystal() })
  group.add(wells.group)
  const lids = choices.map(({ cover, cost }, i) => {
    const ids = members(cover)
    const plate = lid(p, ids.length, i === 2 ? 0.86 : unit, i === 2 ? null : i === 0 ? 'chosen' : 'source', i * 5 + 3)
    const x = i === 2 ? 0 : ids.reduce((sum, id) => sum + wells.x(3 - id), 0) / ids.length
    const price = stack(p, cost, 0.26, i === 2 ? p.pale('stone') : stained(p, i === 0 ? 'chosen' : 'source', 'stone', 0.3), i + 2, 0.13)
    // 代價壓在蓋板上，跟著它走。
    price.group.position.set((ids.length * (i === 2 ? 0.86 : unit)) / 2 - 0.42, 0.16, 0)
    plate.add(price.group)
    if (i === 2) {
      for (const side of [-1, 1]) {
        const post = pedestal(p, p.soft('stone'), 1.7, 0.42, side + 6)
        post.position.set(side * 1.25, -0.68, -2.3)
        group.add(post)
      }
      plate.position.set(0, 1.18, -2.3)
    }
    group.add(plate)
    return { plate, price, x }
  })
  const total = sign(p, 0.58, stained(p, 'chosen', 'paper', 0.1), 1.2, 7)
  total.group.position.set(3.7, -0.68, 0)
  total.face.add(wreath(p, 0.72))
  group.add(total.group)
  return {
    group,
    seconds: 4.6,
    parts: [...lids.map(({ plate }) => [plate]), ...wells.tiles.map((tile, i) => [tile, wells.gems[i]]), [total.group]],
    told: () => true,
    pose(u, theme, drift) {
      wells.tiles.forEach((_, i) => wells.lift(i, 1, cue(u, i, 4, 0, 0.34), theme))
      lids.forEach(({ plate, price, x }, i) => {
        price.rise(cue(u, i, 3, 0.06, 0.5))
        if (i === 2) return
        const t = phase(u, 0.34 + i * 0.2, 0.62 + i * 0.2)
        plate.position.set(x, 0.96 + (1 - settle(t)) * 1.5 + Math.sin(drift + i) * 0.015, 0)
        shine([plate], i === 0 ? theme.chosen : theme.source, bump(t) * 0.4)
      })
      total.face.scale.setScalar(0.8 + 0.2 * settle(phase(u, 0.82, 1)))
      shine([total.face], theme.chosen, bump(phase(u, 0.82, 1)) * 0.5)
    },
  }
}

/* ---------- 三個 mask，挑兩個按位或 ---------- */

function masks(p: HeroPalette): Hero {
  const { masks: sets, picks } = DATA
  const group = new Group()
  const unit = 0.92
  const spots = [v(0, 1.95, -1.7), v(0, 3.1, -3.4), v(0, 0.85, 0)]
  const rows = sets.map((mask, i) => {
    const row = lamps(p, mask, 5, unit, { seed: i * 4 + 2, legs: 0.42 + spots[i].y, tone: picks.includes(i) ? 'source' : 'current', high: 0.45 })
    row.group.position.copy(spots[i])
    group.add(row.group)
    return row
  })
  const total = lamps(p, picks.reduce((all, i) => all | sets[i], 0), 5, unit, { seed: 15, high: 0.7 })
  total.group.position.set(0, 0, 1.9)
  group.add(total.group)
  // 每一位由蓋得到它的那個選擇供給。
  const flows = picks.flatMap((i) => members(sets[i]).map((bit) => {
    const k = 4 - bit
    const start = v(spots[i].x + rows[i].x(k), spots[i].y - 0.06, spots[i].z + 0.62)
    const end = v(total.x(k), 1.1, 1.9)
    const flow = new Duct(p, [start, start.clone().add(v(0, -0.1, 0.5)), end.clone().add(v(0, 1, -0.2)), end], stained(p, 'source'), 0.05, k + i * 5)
    group.add(flow)
    return { flow, k }
  }))
  return {
    group,
    seconds: 4,
    parts: [...rows.map((row) => [row.group]), [total.group]],
    told: () => true,
    pose(u, theme) {
      rows.forEach((row, i) => row.tiles.forEach((_, k) => row.light(k, cue(u, k, 5, i * 0.06, 0.36 + i * 0.06), theme)))
      flows.forEach(({ flow, k }) => flow.grow(easeInOut(phase(u, 0.42 + k * 0.03, 0.68 + k * 0.03))))
      total.tiles.forEach((_, k) => total.light(k, phase(u, 0.62 + k * 0.03, 0.86 + k * 0.03), theme))
    },
  }
}

/* ---------- 從空集一階一階走到全集 ---------- */

function full(p: HeroPalette): Hero {
  const path = climb()
  const group = new Group()
  const unit = 0.74
  const spots = path.map((_, i) => v((i - (path.length - 1) / 2) * 3.2, i * 0.95, -i * 0.9 + 0.8))
  const rows = path.map((mask, i) => {
    const row = lamps(p, mask, 5, unit, { seed: i * 6 + 2, legs: 0.42 + spots[i].y, high: 0.5, tone: i === path.length - 1 ? 'chosen' : 'source' })
    row.group.position.copy(spots[i])
    group.add(row.group)
    return row
  })
  const hops = path.slice(1).map((_, i) => {
    const start = spots[i].clone().add(v(rows[i].x(3), path[i] & 2 ? 0.86 : 0.34))
    const end = spots[i + 1].clone().add(v(rows[i + 1].x(0), path[i + 1] & 16 ? 0.84 : 0.34, 0.1))
    const hop = new Duct(p, [start, start.clone().add(v(0.3, 1.1)), end.clone().add(v(-0.7, 1.1)), end], stained(p, 'current'), 0.08, i + 5)
    group.add(hop)
    return hop
  })
  return {
    group,
    seconds: 4,
    parts: rows.map((row) => [row.group]),
    told: () => true,
    pose(u, theme) {
      rows.forEach((row, i) => row.tiles.forEach((_, k) => row.light(k, phase(u, i * 0.34 + (4 - k) * 0.03, i * 0.34 + 0.18 + (4 - k) * 0.03), theme)))
      hops.forEach((hop, i) => hop.grow(easeInOut(phase(u, 0.14 + i * 0.34, 0.38 + i * 0.34))))
    },
  }
}

/* ---------- 選擇 A：蓋到哪兩格，哪兩位就是 1 ---------- */

function choice(p: HeroPalette): Hero {
  const { cover } = DATA.choices[0]
  const group = new Group()
  const unit = 1.4
  const bits = lamps(p, cover, 4, unit, { seed: 3, high: 0.5 })
  group.add(bits.group)
  const ids = members(cover)
  const x = ids.reduce((sum, id) => sum + bits.x(3 - id), 0) / ids.length
  const plate = lid(p, ids.length, unit, 'chosen', 4)
  group.add(plate)
  return {
    group,
    seconds: 3,
    parts: [...bits.tiles.map((tile, k) => [tile, bits.gems[k]]), [plate]],
    told: () => true,
    pose(u, theme) {
      bits.tiles.forEach((_, k) => bits.light(k, phase(u, 0.5, 0.84), theme))
      const on = easeInOut(phase(u, 0.06, 0.5))
      plate.position.set(x, 1.75 + (1 - on) * 0.9, -0.1)
      plate.rotation.x = 0.2
      shine([plate], theme.chosen, bump(phase(u, 0.3, 0.7)) * 0.4)
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.36, yaw: -0.18 }],
  masks: [masks, { pitch: 0.3, yaw: 0, room: [16, 60, 34, 60] }],
  full: [full, { pitch: 0.26, yaw: 0, room: [38, 14, 34, 14] }],
  choice: [choice, { pitch: 0.34, yaw: -0.14, room: [38, 14, 34, 14] }],
})
