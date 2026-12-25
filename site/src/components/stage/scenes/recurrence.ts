import { Group, Vector3 } from 'three'
import type { Matrix } from '../../../algorithms/matrix-power/index.ts'
import type { Craft } from '../craft.ts'
import { stained, v } from '../diagrams/parts.ts'
import type { Duct } from '../diagrams/parts.ts'
import { disposeTree, easeInOut, easeOut, LabelField, phase } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { HeroPalette } from './hero.ts'
import { CELL, layMachine } from './machine.ts'
import type { Machine } from './machine.ts'
import { nearest, sculptureScene } from './sculpture.ts'

export interface RecurrenceSceneProps {
  matrix: Matrix
  old: readonly number[]
  next: readonly number[]
  row: number
  step: number
  stepMs: number
}

/** 舊狀態從後面流進矩陣，每一行匯成新狀態的一格；選中的那一行亮起來。 */
const createRecurrenceScene: SceneFactory<RecurrenceSceneProps> = (context) => {
  const p = new HeroPalette()
  let theme: StageTheme
  const group = new Group()
  const stand = new Group()
  const labels = new LabelField(32, undefined, 180)
  void labels.atlas.settleFonts().then(context.invalidate)
  group.add(stand, labels)

  let props: RecurrenceSceneProps | null = null
  let machine: Machine | null = null
  let links: { row: number; ducts: [Duct, Duct] }[] = []
  let t = 1
  const at = new Vector3()

  function lay(): void {
    const { matrix, row } = props!
    disposeTree(stand)
    stand.clear()
    machine = layMachine(p, matrix, 'back', {
      cell: (r, c): Craft => (matrix[r][c] === 0 ? p.deep('stone') : r === row ? stained(p, 'chosen', 'stone', 0.25) : p.pale('stone')),
      end: p.pale('stone'),
    }, 0.36)
    links = matrix.flatMap((cells, r) => cells.flatMap((value, c) => (value === 0 ? [] : [{
      row: r,
      ducts: machine!.link(c, r, r === row ? stained(p, 'source') : p.soft(), r === row ? stained(p, 'chosen') : p.soft()),
    }])))
    stand.add(machine.group)
  }

  return sculptureScene(context, {
    group,
    frame: () => ({ width: 1, height: 1, y: 0 }),
    bounds() {
      const half = ((props?.matrix.length ?? 3) * CELL) / 2
      return [v(-half, -0.4, half), v(half + 1.75, -0.4, half), v(-half, 0.7, -half - 1.75), v(half, 0.7, -half - 1.75)]
    },
    update(next: RecurrenceSceneProps) {
      const first = props === null
      const relay = first || props!.matrix !== next.matrix || props!.row !== next.row
      const moved = first || relay || props!.step !== next.step
      props = next
      if (relay) lay()
      if (moved) t = first || context.reduced() ? 1 : 0
    },
    pose(delta) {
      if (!props || !machine) return false
      if (t < 1) t = Math.min(1, t + (delta * 1000) / props.stepMs)
      const { matrix, old, next } = props
      links.forEach(({ row, ducts: [first, second] }) => {
        const late = (row / matrix.length) * 0.24
        first.grow(easeInOut(phase(t, late, late + 0.36)))
        second.grow(easeInOut(phase(t, late + 0.3, late + 0.66)))
      })
      const arrived = easeOut(phase(t, 0.7, 1))
      const [ink, light] = theme.dark ? [theme.canvas, theme.text] : [theme.text, theme.canvas]
      labels.begin()
      matrix.forEach((cells, r) => cells.forEach((value, c) => {
        labels.put(labels.atlas.slot(String(value)), at.copy(machine!.at(r, c, 0.2)).add(CORNER), DIGIT, LYING, value === 0 ? light : ink)
      }))
      old.forEach((value, i) => labels.put(labels.atlas.slot(String(value)), at.copy(machine!.inAt[i]).add(ABOVE), WIDE, LYING, ink))
      next.forEach((value, i) => labels.put(labels.atlas.slot(String(value)), at.copy(machine!.outAt[i]).add(ABOVE), WIDE, LYING, ink, arrived))
      labels.end()
      return t < 1
    },
    pick(px, py, camera) {
      if (!props || !machine) return null
      const { matrix } = props
      const n = matrix.length
      const targets = matrix.flatMap((cells, r) => [...cells.map((_, c) => ({ id: r * (n + 1) + c, at: machine!.at(r, c, 0.1) })), { id: r * (n + 1) + n, at: machine!.outAt[r].clone() }])
      return nearest(targets, 0.55, group, camera, px, py)
    },
    paint(next) {
      theme = next
      p.apply(next)
    },
  }, { pitch: 0.86, yaw: -0.08, turnLimit: 0.6, floor: null, room: [16, 14, 14, 14] })
}

const WIDE = new Vector3(0.52, 0, 0)
const DIGIT = new Vector3(0.5, 0, 0)
const LYING = new Vector3(0, 0.15, -0.26)
const CORNER = v(0.22, 0.05, 0.22)
const ABOVE = v(0, 0.26, 0.2)

export default createRecurrenceScene
