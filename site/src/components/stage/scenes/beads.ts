import { Color, Group, IcosahedronGeometry, Vector3 } from 'three'
import { approach, facet, LabelField, Rod } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { SECOND_STRING } from '../stageTypes.ts'
import type { PropSceneProps } from '../stageTypes.ts'
import { Halo, medalGeometry, medalRim, Palette } from './pieces.ts'
import { nearest, sculptureScene, Swarm } from './sculpture.ts'

const MAX = SECOND_STRING
const GAP = 0.92
const SPLIT = 1
const MIDDLE = 1.25

/** 兩串字珠：正在比較的一對往前靠，相等才搭起橋；回溯選中的橋不會互相交叉。 */
const createBeadsScene: SceneFactory<PropSceneProps<'beads'>> = (context) => {
  const palette = new Palette()
  let theme: StageTheme
  const cord = palette.paper((c) => c.copy(theme.accentDeep), 'brass')
  const faint = palette.paper((c) => c.copy(theme.accent).lerp(theme.surface, 0.5))
  const brass = palette.brass()
  const chosen = palette.paper((c) => c.copy(theme.chosen))
  const group = new Group()
  const beads = new Swarm(medalGeometry(0.37, 0.34, 10), MAX * 2, 11, 'tile')
  const rims = new Swarm(medalRim(0.385, 0.4, 10), MAX * 2, 11, 'brass')
  const labels = new LabelField(MAX * 2, undefined, 30)
  void labels.atlas.settleFonts().then(context.invalidate)
  const cords = [new Rod(cord, 0.05), new Rod(cord, 0.05)]
  const bridges: { rod: Rod; from: number; to: number; grown: number }[] = []
  const halo = new Halo(0.47, false)
  // 兩條軌的兩端各有一顆銅球收尾。
  const knobs = [0, 1, 2, 3].map((i) => palette.carve(facet(new IcosahedronGeometry(0.13, 1), i + 2, 0, 0.08), brass))
  group.add(beads, rims, labels, halo, ...cords, ...knobs)

  let prop: PropSceneProps<'beads'>['prop'] | null = null
  let selected: number | null = null
  let signature = ''
  let upright = false
  const tint = new Color()
  const a = new Vector3()
  const b = new Vector3()

  const rowAt = (row: number, index: number, out: Vector3) => {
    const text = row === 0 ? prop!.first : prop!.second
    const along = (index - (text.length - 1) / 2) * GAP
    // 窄欄裡兩串直立，寬欄裡橫放；閱讀順序都從起點開始。
    return upright
      ? out.set(row === 0 ? -SPLIT : SPLIT, MIDDLE - along, 0)
      : out.set(along, row === 0 ? MIDDLE + SPLIT : MIDDLE - SPLIT, 0)
  }

  function sync(): void {
    if (!prop) return
    const { first, second, pair, matches, chosen: picked } = prop
    const nextSignature = `${first}|${second}`
    if (nextSignature !== signature) {
      signature = nextSignature
      for (const { rod } of bridges.splice(0)) {
        group.remove(rod)
        rod.geometry.dispose()
      }
    }
    for (let row = 0; row < 2; row++) {
      const text = row === 0 ? first : second
      for (let i = 0; i < MAX; i++) {
        const id = row * MAX + i
        rowAt(row, Math.min(i, text.length - 1), a)
        const live = pair?.[row] === i
        const kept = picked.some((match) => match[row] === i)
        for (const part of [beads, rims]) part.set(id, a.x, a.y, a.z + (live ? 0.34 : 0), i < text.length ? (live ? 1.16 : 1) : 0)
        rims.tint(id, METAL.copy(theme.gold).lerp(theme.text, theme.dark ? 0.22 : 0.06))
        tint.copy(theme.accent).lerp(theme.surface, theme.dark ? 0.42 : 0.1)
        if (kept) tint.copy(theme.chosen)
        else if (live) tint.copy(theme.current)
        beads.tint(id, tint)
      }
      cords[row].place(rowAt(row, -0.75, a), rowAt(row, text.length - 0.25, b))
      knobs[row * 2].position.copy(a)
      knobs[row * 2 + 1].position.copy(b)
    }
    const wanted = picked.length > 0 ? picked : matches
    for (const [from, to] of wanted) {
      if (bridges.some((bridge) => bridge.from === from && bridge.to === to)) continue
      const rod = new Rod(faint, 0.045)
      bridges.push({ rod, from, to, grown: 0 })
      group.add(rod)
    }
    for (const bridge of bridges) {
      const live = pair?.[0] === bridge.from && pair[1] === bridge.to
      bridge.rod.material = picked.length > 0 || live ? chosen : faint
    }
  }

  return sculptureScene(context, {
    group,
    frame(aspect) {
      const longest = Math.max(4, prop?.first.length ?? 1, prop?.second.length ?? 1) * GAP + 0.9
      if (upright !== aspect < 1) {
        upright = aspect < 1
        sync()
        for (let i = 0; i < MAX * 2; i++) {
          beads.jump(i)
          rims.jump(i)
        }
      }
      return upright ? { width: 3.2, height: longest, y: MIDDLE } : { width: longest, height: 3.1, y: MIDDLE }
    },
    update(next: PropSceneProps<'beads'>) {
      prop = next.prop
      selected = next.selected
      sync()
    },
    pose(delta) {
      if (!prop) return false
      rims.step(delta)
      let moving = beads.step(delta)
      const { first, second, matches, chosen: picked } = prop
      const wanted = picked.length > 0 ? picked : matches
      for (const bridge of bridges) {
        const goal = wanted.some(([from, to]) => from === bridge.from && to === bridge.to) ? 1 : 0
        const grown = approach(bridge.grown, goal, delta, 9)
        if (grown !== bridge.grown) moving = true
        bridge.grown = grown
        a.copy(beads.where(bridge.from))
        b.copy(beads.where(MAX + bridge.to))
        if (upright) {
          a.x += 0.32
          b.x -= 0.32
        } else {
          a.y -= 0.32
          b.y += 0.32
        }
        bridge.rod.place(a, b, grown)
      }
      labels.begin()
      ;[first, second].forEach((text, row) => {
        ;[...text].forEach((letter, i) => {
          const spot = beads.where(row * MAX + i)
          labels.put(labels.atlas.slot(letter), a.set(spot.x, spot.y, spot.z + 0.2), WIDE, TALL, theme.dark ? theme.canvas : theme.text)
        })
      })
      labels.end()
      const shown = selected !== null && (selected < MAX ? selected < first.length : selected - MAX < second.length)
      halo.ring(shown ? beads.where(selected!) : null)
      return moving
    },
    pick(x, y, camera) {
      if (!prop) return null
      const spots = [prop.first, prop.second].flatMap((text, row) =>
        Array.from(text, (_, i) => ({ id: row * MAX + i, at: beads.where(row * MAX + i) })))
      return nearest(spots, 0.46, group, camera, x, y)
    },
    paint(next) {
      theme = next
      halo.material.color.copy(next.text)
      palette.repaint(next)
      sync()
    },
  }, { pitch: 0.12, turnLimit: 0.6, floor: null })
}

const METAL = new Color()
const WIDE = new Vector3(0.36, 0, 0)
const TALL = new Vector3(0, 0.24, 0)

export default createBeadsScene
