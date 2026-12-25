import { Group } from 'three'
import { block, bump, cue, Duct, settle, shine, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, phase } from '../../kit.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { bow, chain, columns, lamps, rostrum } from '../props.ts'
import { DATA, landing, NODES, remainders, subsets, WIDTH } from './subset.nodes.ts'

/* ---------- 頁首：七階石梯，一階一個子集；鎖住的那一位始終空著 ---------- */

function top(p: HeroPalette): Hero {
  const list = subsets()
  const group = new Group()
  const unit = 0.98
  const rise = 0.36
  const locked = Array.from({ length: WIDTH }, (_, k) => k).filter((k) => !((DATA.source >> (WIDTH - 1 - k)) & 1))
  const x = (k: number) => (k - (WIDTH - 1) / 2) * unit
  const at = (i: number) => ({ y: (list.length - 1 - i) * rise, z: (i - (list.length - 1) / 2) * 0.9 })
  const steps = list.map((mask, i) => {
    const step = new Group()
    const { y, z } = at(i)
    const riser = block(p, WIDTH * unit + 0.34, y + 0.5, 0.9, i % 2 ? p.shade('stone') : p.deep('stone'), i + 3)
    riser.position.y = (y - 0.5) / 2 - 0.1
    step.add(riser, rail(p, v(-WIDTH * unit * 0.5 - 0.16, y - 0.06, 0.44), v(WIDTH * unit * 0.5 + 0.16, y - 0.06, 0.44), 0.045))
    const lights = Array.from({ length: WIDTH }, (_, k) => {
      const on = (mask >> (WIDTH - 1 - k)) & 1
      const tile = block(p, unit - 0.12, on ? 0.46 : 0.12, 0.66, on ? stained(p, i === 0 ? 'current' : 'chosen', 'stone', 0.1) : locked.includes(k) ? p.shade('stone') : p.pale('stone'), i * 5 + k)
      tile.position.set(x(k), y + (on ? 0.14 : 0), 0)
      step.add(tile)
      return { tile, on, y: y + (on ? 0.14 : 0) }
    })
    step.position.z = z
    group.add(step)
    return { step, lights }
  })
  // S 裡沒有的那一位：一道銅鏈從上封到下。
  const bars = locked.map((k) => {
    const [a, b] = [at(0), at(list.length - 1)]
    const bar = chain(p, v(x(k), a.y + 0.42, a.z), v(x(k), b.y + 0.42, b.z), 0.02)
    group.add(bar.group)
    return bar
  })
  return {
    group,
    seconds: 4.6,
    parts: steps.map(({ step }) => [step]),
    told: () => true,
    pose(u, theme) {
      bars.forEach((bar) => bar.grow(phase(u, 0, 0.3)))
      steps.forEach(({ lights }, i) => {
        const t = cue(u, i, steps.length, 0.12, 0.98)
        lights.forEach(({ tile, on, y }) => {
          if (!on) return
          tile.position.y = y - (1 - settle(t)) * 0.4
          shine([tile], i === 0 ? theme.accent : theme.chosen, bump(t) * 0.5)
        })
      })
    },
  }
}

/* ---------- 數值由大到小，不屬於 S 的數被跨過 ---------- */

function hops(p: HeroPalette): Hero {
  const list = subsets()
  const group = new Group()
  const unit = 1.05
  const row = columns(p, list, unit, { most: DATA.source, high: 2.2, seed: 5, tone: (i) => stained(p, i === 0 ? 'current' : 'source', 'stone', 0.36), gem: (i) => stained(p, i === 0 ? 'current' : 'source', 'crystal', 0.06) })
  group.add(row.group)
  const tip = (i: number) => v(row.x(i), 0.12 + row.tall(list[i]) + 0.1)
  const arcs = list.slice(1).map((_, i) => {
    const arc = bow(p, tip(i), tip(i + 1), 0.42, list[i] - list[i + 1] > 1 ? stained(p, 'chosen') : p.deep('bark'), 0.055, i + 3)
    group.add(arc.group)
    return arc
  })
  return {
    group,
    seconds: 4.4,
    parts: row.tiles.map((tile, i) => [tile, row.gems[i]]),
    told: () => true,
    pose(u, theme) {
      list.forEach((mask, i) => row.lift(i, mask, cue(u, i, list.length, 0, 0.8), theme))
      arcs.forEach((arc, i) => {
        const t = cue(u, i + 1, list.length, 0.12, 0.98)
        arc.group.visible = t > 0
        arc.grow(easeInOut(t))
      })
    },
  }
}

/* ---------- 可自由取值的三位，與鎖住的一位 ---------- */

function mother(p: HeroPalette): Hero {
  const group = new Group()
  const unit = 1.5
  const bits = lamps(p, DATA.source, WIDTH, unit, { seed: 4, high: 0.9 })
  group.add(bits.group)
  const cages = bits.tiles.flatMap((_, k) => {
    if ((DATA.source >> (WIDTH - 1 - k)) & 1) return []
    const cage = new Group()
    const [w, h] = [0.52, 1.15]
    for (const x of [-w, 0, w]) for (const z of [-w, w]) cage.add(rail(p, v(x, 0.1, z), v(x, h, z), 0.045))
    for (const z of [-w, w]) cage.add(rail(p, v(-w, h, z), v(w, h, z), 0.055))
    for (const x of [-w, w]) cage.add(rail(p, v(x, h, -w), v(x, h, w), 0.055))
    cage.position.x = bits.x(k)
    group.add(cage)
    return [{ cage, k }]
  })
  return {
    group,
    seconds: 3.4,
    parts: bits.tiles.map((tile, k) => [tile, bits.gems[k], ...cages.filter((one) => one.k === k).map(({ cage }) => cage)]),
    told: () => true,
    pose(u, theme) {
      cages.forEach(({ cage }) => { cage.position.y = (1 - settle(phase(u, 0, 0.3))) * 0.9 })
      // 能選的位各自起落一次，最後停在 1。
      bits.tiles.forEach((_, k) => bits.light(k, u < 0.62 ? 0.5 + 0.5 * Math.sin(u * 14 + k * 2) : phase(u, 0.56 + k * 0.05, 0.8 + k * 0.05), theme))
    },
  }
}

/* ---------- 位掩碼管「用了誰」，餘數管「算到哪」 ---------- */

function remainder(p: HeroPalette): Hero {
  const { digits, used, add } = DATA
  const dp = remainders()
  const next = used | (1 << add)
  const group = new Group()
  const most = Math.max(...dp[used], ...dp[next])
  const layer = (mask: number, y: number, z: number, seed: number, tone: 'source' | 'chosen') => {
    const legs = 0.42 + y
    const base = rostrum(p, 1, 0.3, seed)
    base.scale.set(4.3, 1, 1.05)
    base.position.set(0.1, y - 0.56, z)
    const bits = lamps(p, mask, digits.length, 0.82, { seed, high: 0.4, tone })
    bits.group.position.set(-2.55, y, z)
    const row = columns(p, dp[mask], 0.98, { most, high: 0.9, seed: seed + 4, tone: (r) => (dp[mask][r] > 0 ? stained(p, tone, 'stone', 0.35) : p.deep('stone')), gem: () => stained(p, tone, 'crystal') })
    row.group.position.set(1.85, y, z)
    group.add(base, bits.group, row.group)
    if (y > 0) for (const side of [-1, 1]) group.add(rail(p, v(side * 3.4, -0.6, z), v(side * 3.4, legs - 0.85, z), 0.13))
    return { bits, row, y, z }
  }
  const before = layer(used, 0, 1.4, 3, 'source')
  const after = layer(next, 1.9, -1.4, 12, 'chosen')
  const flows = landing().map(({ r, to }, i) => {
    const start = v(1.85 + before.row.x(r), 0.4 + before.row.tall(dp[used][r]), 1.4)
    const end = v(1.85 + after.row.x(to), 1.98, -0.62)
    const flow = new Duct(p, [start, start.clone().add(v(0, 0.9, -0.3)), end.clone().add(v(0, 0.2, 1.1)), end], stained(p, 'current'), 0.07, i + 4)
    group.add(flow)
    return flow
  })
  return {
    group,
    seconds: 4.2,
    parts: [[before.bits.group], ...before.row.tiles.map((tile, r) => [tile, before.row.gems[r]]), [after.bits.group], ...after.row.tiles.map((tile, r) => [tile, after.row.gems[r]])],
    told: () => true,
    pose(u, theme) {
      ;[before, after].forEach(({ bits, row }, i) => {
        const start = i * 0.42
        bits.tiles.forEach((_, k) => bits.light(k, phase(u, start + k * 0.04, start + 0.2 + k * 0.04), theme))
        row.tiles.forEach((_, r) => row.lift(r, dp[i === 0 ? used : next][r], phase(u, start + 0.12 + i * 0.12 + r * 0.03, start + 0.32 + i * 0.12 + r * 0.03), theme))
      })
      flows.forEach((flow, i) => flow.grow(easeInOut(phase(u, 0.4 + i * 0.06, 0.64 + i * 0.06))))
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.5, yaw: -0.42 }],
  hops: [hops, { pitch: 0.26, yaw: -0.06, room: [16, 14, 34, 14] }],
  mother: [mother, { pitch: 0.36, yaw: -0.14, room: [16, 14, 34, 14] }],
  remainder: [remainder, { pitch: 0.3, yaw: -0.04, room: [38, 14, 36, 14] }],
})
