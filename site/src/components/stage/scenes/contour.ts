import { Color, Group, LineCurve3, QuadraticBezierCurve3, Vector3 } from 'three'
import type { Curve } from 'three'
import type { Plug, PlugStep } from '../../../algorithms/bitmask-plug/index.ts'
import { stained } from '../diagrams/parts.ts'
import { disposeTree, facet, LabelField, MARKS, tileGeometry } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { HeroPalette, Stem } from './hero.ts'
import { brassFrame, feet, rail } from './joinery.ts'
import { nearest, sculptureScene, Swarm } from './sculpture.ts'

export interface ContourSceneProps {
  /** 1 要經過，0 是障礙。 */
  cells: number[][]
  /** 其中一種鋪法逐格的轉移。 */
  steps: PlugStep[]
  index: number
  selected: number | null
}

const MOST = 25

export interface Grid {
  rows: number
  cols: number
  x(c: number): number
  z(r: number): number
}
export const gridOf = (rows: number, cols: number): Grid => ({ rows, cols, x: (c) => c - (cols - 1) / 2, z: (r) => r - (rows - 1) / 2 })

/** 這一格裡的線：從進來的那條邊彎向出去的那條邊。 */
export function pipeOf({ x, z }: Grid, { row, col, left, up, contour }: PlugStep, y: number): Curve<Vector3> | null {
  const middle = new Vector3(x(col), y, z(row))
  const ends = [
    left && middle.clone().add(new Vector3(-0.5)),
    up && middle.clone().add(new Vector3(0, 0, -0.5)),
    contour[col] && middle.clone().add(new Vector3(0, 0, 0.5)),
    contour[col + 1] && middle.clone().add(new Vector3(0.5)),
  ].filter((end) => end instanceof Vector3)
  if (ends.length !== 2) return null
  const [a, b] = ends
  return Math.abs(a.x - b.x) > 0.9 || Math.abs(a.z - b.z) > 0.9 ? new LineCurve3(a, b) : new QuadraticBezierCurve3(a, middle, b)
}

/** 輪廓線的四個轉角：已決區與未決區的分界。 */
export function outline({ cols, x, z }: Grid, row: number, col: number, y: number): Vector3[] {
  return [
    new Vector3(x(0) - 0.5, y, z(row) + 0.5),
    new Vector3(x(col) + 0.5, y, z(row) + 0.5),
    new Vector3(x(col) + 0.5, y, z(row) - 0.5),
    new Vector3(x(cols - 1) + 0.5, y, z(row) - 0.5),
  ]
}

/** 輪廓線上第 k 個位置在哪裡。 */
export function plugSpot({ x, z }: Grid, row: number, col: number, k: number, y: number): Vector3 {
  if (k <= col) return new Vector3(x(k), y, z(row) + 0.5)
  if (k === col + 1) return new Vector3(x(col) + 0.5, y, z(row))
  return new Vector3(x(k - 1), y, z(row) - 0.5)
}

/** 網格上一條正在鋪的線；銅色折線是輪廓線，線頭寫著括號。 */
const createContourScene: SceneFactory<ContourSceneProps> = (context) => {
  const p = new HeroPalette()
  let theme: StageTheme
  const line = stained(p, 'chosen', 'stone')
  const brass = p.brass()
  const group = new Group()
  const tiles = new Swarm(facet(tileGeometry(0.93, 0.3, 0.93, 0.06), 6, 0, 0.12), MOST, 9, 'stone')
  const knobs = new Swarm(facet(tileGeometry(0.4, 0.34, 0.4, 0.08), 5, 0, 0.14), 6, 10, 'stone')
  const base = new Group()
  const pipes = new Group()
  const edge = new Group()
  const labels = new LabelField(12, undefined, 8)
  void labels.atlas.settleFonts().then(context.invalidate)
  group.add(tiles, knobs, base, pipes, edge, labels)

  let props: ContourSceneProps | null = null
  let grid = gridOf(3, 4)
  let plan = ''
  let laid = -1
  let fresh: Stem | null = null
  let u = 1
  let letters: Plug[] = []
  const tint = new Color()
  const at = new Vector3()

  function lay(): void {
    const { cells } = props!
    const { rows, cols, x, z } = grid
    disposeTree(base)
    base.clear()
    const legs = feet(p, cols - 0.2, rows - 0.2, 0.34)
    legs.position.y = -0.62
    const slab = p.carve(facet(tileGeometry(cols + 0.3, 0.2, rows + 0.3, 0.03), 7, 0, 0.18), p.shade('stone'))
    const frame = brassFrame(p, cols + 0.3, rows + 0.3, 0.26)
    slab.position.y = frame.position.y = -0.26
    base.add(slab, frame, legs)
    cells.forEach((row, r) => row.forEach((free, c) => {
      if (free) return
      const rock = p.carve(facet(tileGeometry(0.74, 0.5, 0.74, 0.12), r * 7 + c, 0.05, 0.3), p.deep('stone'))
      rock.position.set(x(c), 0.36, z(r))
      base.add(rock)
    }))
  }

  function sync(): void {
    if (!props) return
    const { cells, steps, index } = props
    const shape = JSON.stringify([cells, steps.length])
    if (shape !== plan) {
      plan = shape
      grid = gridOf(cells.length, cells[0].length)
      laid = -1
      disposeTree(pipes)
      pipes.clear()
      lay()
    }
    const { rows, cols, x, z } = grid
    const step = steps[index]
    const now = step ? step.row * cols + step.col : -1
    for (let i = 0; i < MOST; i++) {
      const [r, c] = [Math.floor(i / cols), i % cols]
      if (r >= rows) {
        tiles.set(i, 0, 0, 0, 0)
        continue
      }
      tiles.set(i, x(c), i === now ? 0.08 : 0, z(r), 1)
      tint.copy(i <= now ? theme.cellSettled : theme.cell).lerp(theme.accent, i <= now ? 0.3 : 0.08)
      if (i === now) tint.copy(theme.cellSettled).lerp(theme.current, 0.62)
      if (cells[r][c] === 0) tint.copy(theme.cell).lerp(theme.canvas, 0.4)
      tiles.tint(i, tint)
    }
    if (!step) {
      disposeTree(edge)
      edge.clear()
      letters = []
      for (let k = 0; k < 6; k++) knobs.set(k, 0, 0.3, 0, 0)
      return
    }
    if (laid !== index) {
      // 往前一步只長出新的一段，其餘直接鋪好。
      const forward = index === laid + 1
      disposeTree(pipes)
      pipes.clear()
      fresh = null
      steps.slice(0, index + 1).forEach((one, i) => {
        const curve = pipeOf(grid, one, 0.27)
        if (!curve) return
        const pipe = new Stem(curve, 0.13, line, 12, 9, i + 2)
        pipes.add(pipe)
        if (i === index) fresh = pipe
      })
      laid = index
      u = forward && !context.reduced() ? 0 : 1
      disposeTree(edge)
      edge.clear()
      const corners = outline(grid, step.row, step.col, 0.2)
      corners.slice(1).forEach((corner, i) => {
        if (corners[i].distanceTo(corner) > 0.01) edge.add(rail(p, corners[i], corner, 0.055))
      })
      edge.traverse((part) => { if ('material' in part) part.material = brass })
    }
    letters = step.contour
    for (let k = 0; k < 6; k++) {
      const plug = letters[k] ?? 0
      const spot = k <= cols ? plugSpot(grid, step.row, step.col, k, 0.3) : at.set(0, 0.3, 0)
      knobs.set(k, spot.x, 0.36, spot.z, plug ? 1 : 0)
      if (!plug) knobs.jump(k)
      knobs.tint(k, tint.copy(theme.source).lerp(theme.canvas, theme.dark ? 0.1 : 0.45))
    }
  }

  return sculptureScene(context, {
    group,
    frame: () => ({ width: 1, height: 1, y: 0 }),
    bounds() {
      const [x, z] = [grid.cols / 2 + 0.2, grid.rows / 2 + 0.2]
      return [-x, x].flatMap((side) => [new Vector3(side, -0.8, z), new Vector3(side, -0.4, -z), new Vector3(side, 0.7, -z)])
    },
    update(next: ContourSceneProps) {
      props = next
      sync()
    },
    pose(delta) {
      if (!props) return false
      const moved = [tiles.step(delta), knobs.step(delta)].some(Boolean)
      const growing = u < 1
      if (growing) u = Math.min(1, u + delta * 3.2)
      fresh?.grow(u)
      labels.begin()
      letters.forEach((plug, k) => {
        if (!plug) return
        const spot = knobs.where(k)
        labels.put(labels.atlas.slot(plug === 1 ? '(' : ')'), at.set(spot.x, spot.y + 0.32, spot.z + 0.02), WIDE, TALL, theme.dark ? theme.canvas : theme.text)
      })
      const { selected, cells } = props
      if (selected !== null && selected < cells.length * grid.cols) {
        const spot = tiles.where(selected)
        labels.put(labels.atlas.slot('#chosen', MARKS.chosen), at.set(spot.x, spot.y + 0.18, spot.z), EDGE, RISE, theme.text)
      }
      labels.end()
      return moved || growing
    },
    pick: (x, y, camera) => nearest(Array.from({ length: grid.rows * grid.cols }, (_, id) => ({ id, at: tiles.where(id) })), 0.6, group, camera, x, y),
    paint(next) {
      theme = next
      p.apply(next)
      sync()
    },
  }, { pitch: 0.82, yaw: -0.22, turnLimit: 0.9, floor: -0.85, room: [14, 14, 14, 14] })
}

const WIDE = new Vector3(0.3, 0, 0)
const TALL = new Vector3(0, 0.13, -0.19)
const EDGE = new Vector3(0.46, 0, 0)
const RISE = new Vector3(0, 0, -0.46)

export default createContourScene
