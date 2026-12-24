import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, OctahedronGeometry, Vector3 } from 'three'
import type { Craft } from '../craft.ts'
import { approach, disposeTree, easeInOut, facet, LabelField, phase, Rod, stateColor, tileGeometry, TransitionArc } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { SECOND_STRING } from '../stageTypes.ts'
import { pedestal, slabs } from './joinery.ts'
import { Halo, Palette } from './pieces.ts'
import { nearest, sculptureScene, Swarm } from './sculpture.ts'

export interface LisMapProps {
  first: number[]
  second: number[]
  /** B 的每一項在 A 裡的位置（1-based）。 */
  positions: number[]
  mapped: number
  current: number
  picked: number[]
  /** 參數台選中的牌：A 從 0 起，B 從 SECOND_STRING 起。 */
  selected: number | null
  step: number
  stepMs: number
}

const MAX = 8
const GAP = 1.3
const UNIT = 0.5

/** 後排是 A 的位置，前排每根柱子的高度就是「B 的這一項排在 A 的第幾位」；最後點亮一路升高的柱子。 */
const createLisMapScene: SceneFactory<LisMapProps> = (context) => {
  const palette = new Palette()
  let theme: StageTheme
  const thread = palette.paper((c) => c.copy(theme.chosen))
  const group = new Group()
  const shelf = new Swarm(facet(tileGeometry(0.98, 0.4, 0.62, 0.06).rotateX(Math.PI / 2), 3, 0, 0.1), MAX, 9, 'stone')
  const pale = palette.paper((c) => c.copy(theme.cellSettled).lerp(theme.accent, 0.22), 'stone')
  const slate = palette.paper((c) => c.copy(theme.surface).lerp(theme.accentDeep, 0.4), 'stone')
  const brass = palette.brass()
  // 上方掛牌的石楣與下方立柱的石階；長度跟著項數。
  const frame = new Group()
  let span = 0
  const lay = (count: number) => {
    if (count === span) return
    span = count
    disposeTree(frame)
    frame.clear()
    const long = count * GAP + 0.3
    const lintel = slabs(palette, long, 0.5, pale, slate)
    lintel.position.set(0, 3.0, -1.1)
    const step = slabs(palette, long, 1.2, pale, slate)
    step.position.set(0, 0.02, 0.7)
    frame.add(lintel, step)
    for (const side of [-1, 1]) {
      const post = pedestal(palette, pale, 3.0, 0.3, side + 4)
      post.position.set(side * (long / 2 - 0.1), -0.4, -1.1)
      frame.add(post)
    }
  }
  const bars = Array.from({ length: MAX }, (_, i) => {
    const material: Craft = palette.paper(() => {}, 'stone')
    const bar = palette.carve(facet(new BoxGeometry(0.8, 1, 0.8), i + 4, 0, 0.14), material)
    const cap = palette.carve(facet(tileGeometry(0.9, 0.12, 0.9, 0.04), i + 2, 0, 0.14), material)
    const foot = palette.carve(facet(tileGeometry(0.94, 0.07, 0.94, 0.02), i, 0, 0.06), brass)
    group.add(bar, cap, foot)
    return { bar, cap, foot, material, height: 0, hue: new Color() }
  })
  const links = Array.from({ length: MAX }, () => new Rod(thread, 0.06, 6))
  const arc = new TransitionArc(0.045, 0.22)
  const pulse = new Mesh(new OctahedronGeometry(0.14), new MeshBasicMaterial({ toneMapped: false }))
  const labels = new LabelField(MAX * 5, undefined, 24)
  void labels.atlas.settleFonts().then(context.invalidate)
  const halo = new Halo(0.66, false)
  group.add(frame, shelf, arc, pulse, labels, halo, ...links)

  let props: LisMapProps | null = null
  let clock = 1
  let strung = 0
  const tint = new Color()
  const a = new Vector3()
  const b = new Vector3()
  const x = (index: number) => (index - (props!.second.length - 1) / 2) * GAP

  function sync(): void {
    if (!props) return
    for (let i = 0; i < MAX; i++) {
      const shown = i < props.first.length
      const live = shown && props.current >= 0 && props.positions[props.current] === i + 1
      shelf.set(i, shown ? x(i) : 0, 3.35, -1.1 + (live ? 0.25 : 0), shown ? 1 : 0)
      shelf.tint(i, stateColor(theme, live ? 'source' : 'settled', tint))
    }
    arc.visible = false
    if (props.current >= 0) {
      a.set(x(props.positions[props.current] - 1), 3.04, -0.75)
      b.set(x(props.current), props.positions[props.current] * UNIT + 0.12, 0.7)
      arc.shape(a, new Vector3((a.x + b.x) / 2, Math.max(a.y, b.y) - 0.1, 1.7), b, false)
      arc.material.color.copy(theme.source)
      pulse.material.color.copy(theme.source)
      arc.reveal(clock)
    }
  }

  return sculptureScene(context, {
    group,
    frame: () => ({ width: (props?.second.length ?? 5) * GAP + 2.1, height: 5.2, y: 1.55 }),
    update(next: LisMapProps) {
      if (next.step !== props?.step) clock = next.step === (props?.step ?? -1) + 1 && next.current >= 0 && !context.reduced() ? 0 : 1
      props = next
      lay(next.second.length)
      sync()
    },
    pose(delta) {
      if (!props) return false
      let moving = shelf.step(delta)
      if (clock < 1) {
        clock = Math.min(1, clock + (delta * 1000) / props.stepMs)
        moving = true
      }
      const travel = phase(clock, 0.1, 0.6)
      if (props.current >= 0) {
        arc.reveal(travel)
        arc.at(easeInOut(travel), pulse.position)
      }
      pulse.visible = props.current >= 0 && travel > 0 && travel < 1
      labels.begin()
      bars.forEach((column, i) => {
        const present = i < props!.second.length
        const filled = present && i < props!.mapped && !(i === props!.current && travel < 1)
        const height = approach(column.height, filled ? props!.positions[i] * UNIT : 0.1, delta, 9)
        if (height !== column.height) moving = true
        column.height = height
        column.bar.visible = column.cap.visible = column.foot.visible = present
        if (!present) return
        column.bar.scale.y = height
        column.bar.position.set(x(i), height / 2, 0.7)
        column.cap.position.set(x(i), height, 0.7)
        column.foot.position.set(x(i), 0.05, 0.7)
        stateColor(theme, props!.picked.includes(i) ? 'chosen' : i === props!.current ? 'current' : filled ? 'settled' : 'idle', tint)
        column.hue.lerp(tint, 1 - Math.exp(-10 * delta))
        if (Math.abs(column.hue.r - tint.r) + Math.abs(column.hue.g - tint.g) > 0.004) moving = true
        column.material.color.copy(column.hue)
        a.set(x(i), height - 0.26, 1.13)
        if (filled) labels.put(labels.atlas.slot(`${props!.positions[i]}`), a, WIDE, TALL, theme.text)
        labels.put(labels.atlas.slot(`${props!.second[i]}`), a.set(x(i), -0.18, 1.5), WIDE, TALL, theme.accent)
      })
      props.first.forEach((value, i) => {
        const at = shelf.where(i)
        labels.put(labels.atlas.slot(`${value}`), a.set(at.x, at.y, at.z + 0.21), BIG, HIGH, theme.text)
        labels.put(labels.atlas.slot(`${i + 1}`), a.set(at.x, at.y + 0.5, at.z), WIDE, TALL, theme.muted)
      })
      labels.put(labels.atlas.slot('A'), a.set(x(0) - 0.95, 3.35, -1), WIDE, TALL, theme.muted)
      labels.put(labels.atlas.slot('B'), a.set(x(0) - 1.15, -0.18, 1.5), WIDE, TALL, theme.muted)
      labels.end()
      const { selected } = props
      if (selected === null) halo.ring(null)
      else if (selected < SECOND_STRING) halo.ring(shelf.where(selected))
      else halo.ring(a.set(x(selected - SECOND_STRING), Math.max(0.5, bars[selected - SECOND_STRING].height / 2), 1.2))

      const goal = props.picked.length > 1 ? 1 : 0
      const next = context.reduced() ? goal : approach(strung, goal, delta, 4)
      if (next !== strung) moving = true
      strung = next
      links.forEach((link, i) => {
        const from = props!.picked[i]
        const to = props!.picked[i + 1]
        link.visible = to !== undefined && strung > 0
        if (!link.visible) return
        a.set(x(from), bars[from].height + 0.04, 0.3)
        b.set(x(to), bars[to].height + 0.04, 0.3)
        link.place(a, b, phase(strung * props!.picked.length, i, i + 1))
      })
      return moving
    },
    pick(px, py, camera) {
      if (!props) return null
      const spots = [
        ...props.first.map((_, id) => ({ id, at: shelf.where(id) })),
        ...props.second.map((_, id) => ({ id: SECOND_STRING + id, at: new Vector3(x(id), Math.max(0.3, bars[id].height / 2), 1.1) })),
      ]
      return nearest(spots, 0.62, group, camera, px, py)
    },
    paint(next) {
      theme = next
      halo.material.color.copy(next.text)
      palette.repaint(next)
      sync()
    },
  }, { pitch: 0.16, turnLimit: 0.6, floor: -0.42 })
}

const WIDE = new Vector3(0.36, 0, 0)
const TALL = new Vector3(0, 0.24, 0)
const BIG = new Vector3(0.45, 0, 0)
const HIGH = new Vector3(0, 0.3, 0)

export default createLisMapScene
