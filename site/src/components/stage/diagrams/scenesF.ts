import { Group } from 'three'
import type { Mesh } from 'three'
import type { Craft } from '../craft.ts'
import { easeInOut, phase } from '../kit.ts'
import { bowlGeometry, rimGeometry } from '../scenes/flora.ts'
import { crystalGeometry, jewelGeometry } from '../scenes/gems.ts'
import { glow, hero } from '../scenes/hero.ts'
import type { Hero, HeroPalette } from '../scenes/hero.ts'
import { pedestal } from '../scenes/joinery.ts'
import { DATA, DIAGRAM_NODES } from './diagramNodes.ts'
import { bench, bump, cue, Duct, grove, settle, shine, stained, v } from './parts.ts'

/* ---------- 葉子先亮，根最後 ---------- */

function postorder(p: HeroPalette): Hero {
  const { parent, turn } = DATA.order
  const tones = [p.pale('tile'), p.soft('tile'), p.deep('tile')]
  const tree = grove(p, parent, { wide: 7.6, row: 1.9, radius: 0.55, tone: (id) => tones[id === 0 ? 0 : id < 3 ? 1 : 2], thick: 0.14 })
  const { group, medals, spots, limbs } = tree
  const badges = parent.map((_, id) => {
    const badge = p.carve(jewelGeometry(0.2, id + 3, 1.2), p.paper((out) => out.copy(p.theme.gold), 'crystal'))
    badge.position.copy(spots[id]).add(v(0.62, 0.52, 0.12))
    group.add(badge)
    return badge
  })

  return {
    group,
    seconds: 4.6,
    parts: [...medals.map((piece) => [piece]), ...badges.map((badge) => [badge])],
    pose(u, theme) {
      tree.grow(1)
      const lit = parent.map((_, id) => cue(u, turn.indexOf(id), parent.length))
      medals.forEach((piece, id) => {
        shine([piece.children[0]], theme.accent, bump(lit[id]) * 0.8 + lit[id] * 0.08)
        badges[id].visible = lit[id] > 0.1
        badges[id].scale.setScalar(0.5 + 0.5 * settle(lit[id]))
        badges[id].rotation.y = lit[id] * 2
      })
      for (const { limb, child } of limbs) glow(limb, theme.gold, bump(lit[child]) * 0.3 + lit[child] * 0.08)
    },
  }
}

/* ---------- u 選或不選，孩子的自由就不同 ---------- */

function decision(p: HeroPalette): Hero {
  const group = new Group()
  group.add(bench(p, 9.6, 2.3))
  const cup = (at: { x: number; y: number }, size: number, stone: Craft, gem: Craft, seed: number) => {
    const holder = new Group()
    const jewel = p.carve(crystalGeometry(size * 0.74, seed, 1.15), gem)
    holder.add(p.carve(bowlGeometry(size, seed, 12), stone), p.carve(rimGeometry(size, 0.06, 12), p.brass()), jewel)
    holder.position.set(at.x, at.y, 0)
    group.add(holder)
    return { holder, jewel }
  }
  const panel = (x: number, chosen: boolean) => {
    const seed = chosen ? 9 : 2
    const trunk = pedestal(p, p.soft('stone'), 2.5, 0.42, seed)
    trunk.position.set(x, 0, -0.35)
    group.add(trunk)
    const top = cup({ x, y: 3 }, 0.72, chosen ? stained(p, 'chosen', 'stone', 0.4) : p.shade('stone'), chosen ? stained(p, 'chosen', 'crystal') : p.shade('crystal'), seed)
    const kids = [-1, 1].map((side) => {
      const stand = pedestal(p, p.deep('stone'), 0.5, 0.4, seed + side + 2)
      stand.position.set(x + side * 1.45, 0, 0.45)
      group.add(stand)
      const kid = cup({ x: x + side * 1.45, y: 0.94 }, 0.6, chosen ? stained(p, 'invalid', 'stone', 0.42) : stained(p, 'source', 'stone', 0.42), chosen ? p.shade('crystal') : stained(p, 'source', 'crystal'), seed + side + 5)
      kid.holder.position.z = 0.45
      const duct = new Duct(p, [v(x + side * 1.4, 1.75, 0.35), v(x + side * 1.45, 2.4, 0.2), v(x + side * 1.2, 2.85, 0), v(x + side * 0.72, 2.86, 0)], stained(p, chosen ? 'invalid' : 'source', 'paper'), 0.065, seed + side + 3)
      group.add(duct)
      return { ...kid, duct }
    })
    return { top, kids }
  }
  const free = panel(-2.45, false)
  const taken = panel(2.45, true)

  return {
    group,
    seconds: 4,
    parts: [free, taken].flatMap(({ top, kids }) => [[top.holder], ...kids.map(({ holder }) => [holder])]),
    pose(u, theme) {
      free.top.jewel.scale.setScalar(0.42)
      free.top.jewel.position.y = -0.18
      const pick = settle(phase(u, 0.42, 0.62))
      taken.top.jewel.position.y = pick * 0.38
      taken.top.jewel.scale.setScalar(0.6 + 0.4 * pick)
      glow(taken.top.jewel, theme.chosen, bump(phase(u, 0.42, 0.7)) * 0.7 + pick * 0.16)
      free.kids.forEach(({ jewel, duct }, i) => {
        // 自由：先試不選、再試選，停在較大的那個。
        const t = phase(u, 0.02 + i * 0.05, 0.36 + i * 0.05)
        jewel.scale.setScalar(0.55 + 0.45 * settle(t))
        jewel.position.y = settle(t) * 0.24
        glow(jewel, theme.source, bump(t) * 0.7 + t * 0.1)
        duct.grow(easeInOut(phase(t, 0.4, 1)))
      })
      taken.kids.forEach(({ jewel, duct }, i) => {
        const t = easeInOut(phase(u, 0.6 + i * 0.05, 0.84 + i * 0.05))
        jewel.scale.setScalar(1 - 0.58 * t)
        jewel.position.y = 0.24 - 0.42 * t
        glow(jewel, theme.invalid, bump(t) * 0.7)
        duct.grow(easeInOut(phase(u, 0.7 + i * 0.05, 0.95 + i * 0.05)))
      })
    },
  }
}

/* ---------- 同一棵樹的兩種選法，正好互補 ---------- */

function contrast(p: HeroPalette): Hero {
  const { parent, independent, cover } = DATA.contrast
  const group = new Group()
  const plain = p.shade('tile')
  const panel = (x: number, picked: readonly number[], tone: 'chosen' | 'source') => {
    const on = stained(p, tone, 'tile', 0.4)
    const tree = grove(p, parent, { wide: 3, row: 1.55, radius: 0.52, tone: (id) => (picked.includes(id) ? on : plain) })
    tree.group.position.set(x, 1.15, 0)
    const base = bench(p, 4.1, 1.7, p.shade('stone'), 0)
    base.position.set(x, 0, 0)
    const stand = pedestal(p, stained(p, tone, 'stone', 0.45), 0.5, 0.6, 5)
    stand.position.set(x - 1.2, 0, 0.2)
    const crown = p.carve(crystalGeometry(0.28, 4, 1.2), stained(p, tone, 'crystal'))
    crown.position.set(x - 1.2, 0.86, 0.2)
    const sign = new Group()
    sign.add(base, stand, crown)
    group.add(tree.group, sign)
    return { tree, picked, tone, sign, crown }
  }
  const panels = [panel(-2.5, independent, 'chosen'), panel(2.5, cover, 'source')]

  return {
    group,
    seconds: 3.4,
    parts: [...panels.flatMap(({ tree }) => tree.medals.map((piece) => [piece])), ...panels.map(({ sign }) => [sign])],
    pose(u, theme) {
      panels.forEach(({ tree, picked, tone, crown }, side) => {
        tree.grow(1)
        picked.forEach((id, k) => {
          const t = phase(u, side * 0.45 + k * 0.16, side * 0.45 + k * 0.16 + 0.3)
          const piece = tree.medals[id]
          piece.scale.setScalar(0.94 + 0.2 * settle(t))
          piece.position.z = settle(t) * 0.24
          shine([piece.children[0]], theme[tone], bump(t) * 0.8 + t * 0.12)
        })
        glow(crown as Mesh & { material: Craft }, theme[tone], phase(u, side * 0.45, side * 0.45 + 0.4) * 0.3)
      })
    },
  }
}

export const SCENES = {
  'f/postorder': hero(DIAGRAM_NODES['f/postorder'], postorder, { pitch: 0.1, yaw: 0.06, sway: 0, floor: null, turnLimit: 0.6, room: [30, 12, 12, 12] }),
  'f/decision': hero(DIAGRAM_NODES['f/decision'], decision, { pitch: 0.22, yaw: 0.06, sway: 0, floor: -0.68, turnLimit: 0.6, room: [34, 12, 30, 12] }),
  'f/contrast': hero(DIAGRAM_NODES['f/contrast'], contrast, { pitch: 0.14, yaw: 0.06, sway: 0, floor: -0.28, turnLimit: 0.6, room: [10, 12, 34, 12] }),
}
