import {
  BoxGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  OrthographicCamera,
  Plane,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
} from 'three'
import type { Group } from 'three'
import type { VizModel } from '../../dp-engine/types.ts'
import { describeTable, originsOf } from '../tableModel.ts'
import type { TableStage, TableStageArc, TableStageCell } from '../stageTypes.ts'
import {
  approach,
  disposeTree,
  paper,
  easeInOut,
  easeOut,
  facet,
  LabelField,
  lightRig,
  MARKS,
  phase,
  stateColor,
  tileGeometry,
  TransitionArc,
} from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { brassFrame } from './joinery.ts'
import { Palette } from './pieces.ts'
import { ARC_HEADROOM, HEAD_COL, HEAD_ROW, LAYER_DROP, LAYER_GAP, tableDepth } from '../tableLayout.ts'

export interface TableSceneProps {
  model: VizModel
  index: number
  cell: number
  stepMs: number
  /** 俯視：字最正、最平；否則為固定斜角。 */
  flat: boolean
}

const THICK = 11
/** 銅件的一個單位等於幾個像素。 */
const UNIT = 26
const TILT = (52 * Math.PI) / 180
const TOP = (89.5 * Math.PI) / 180
const LIFT: Record<TableStageCell['state'], number> = {
  idle: -7,
  settled: 0,
  source: 6,
  chosen: 9,
  current: 15,
  invalid: -4,
}
const X_AXIS = new Vector3(1, 0, 0)

/** DP 表：一格一塊紙磚。世界單位等於 CSS 像素，所以點選、捲動與跟隨都直接對得上版面。 */
const createTableScene: SceneFactory<TableSceneProps> = (context) => {
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 4000)
  const rig = lightRig(scene, 620, 2048)
  const ray = new Raycaster()
  const ground = new Plane(new Vector3(0, 1, 0), -THICK / 2)

  let props: TableSceneProps | null = null
  let stage: TableStage | null = null
  let theme: StageTheme | null = null
  let previous: string[] = []
  let width = 1
  let left = 0
  let elevation = TILT
  let clock = 1
  let hovered: number | null = null

  let tiles: InstancedMesh | null = null
  let lower: InstancedMesh | null = null
  let labels: LabelField | null = null
  let lifts: number[] = []
  const tints: Color[] = []

  const board = new Mesh(facet(new BoxGeometry(1, 1, 1), 3, 0, 0.05), paper('stone', 40))
  board.receiveShadow = true
  const lowerBoard = board.clone()
  lowerBoard.material = board.material.clone()
  // 銅框與板同尺寸，用公分般的小單位做好再放大，邊條粗細才不會被拉長。
  const palette = new Palette()
  palette.brass()
  let frames: Group[] = []
  scene.add(board, lowerBoard)

  const arcs: TransitionArc[] = []
  const pulses: Mesh<OctahedronGeometry, MeshBasicMaterial>[] = []
  let shown: TableStageArc[] = []

  const at = new Vector3()
  const right = new Vector3()
  const up = new Vector3()
  const turn = new Quaternion()
  const one = new Vector3(1, 1, 1)
  const matrix = new Matrix4()
  const tint = new Color()

  const cellX = (c: number) => HEAD_ROW + (c + 0.5) * props!.cell
  const cellZ = (r: number) => HEAD_COL + (r + 0.5) * props!.cell
  const lowerZ = (r: number) => cellZ(r) + props!.model.rows * props!.cell + LAYER_GAP

  function build(): void {
    const { model, cell } = props!
    for (const mesh of [tiles, lower, labels]) {
      if (!mesh) continue
      scene.remove(mesh)
      disposeTree(mesh)
    }
    const count = model.rows * model.cols
    const geometry = facet(tileGeometry(cell - 4, THICK, cell - 4, 3), 11, 0, 0.035)
    const material = paper('tile', 40)
    tiles = new InstancedMesh(geometry, material, count)
    tiles.castShadow = true
    tiles.receiveShadow = true
    tiles.frustumCulled = false
    const layered = model.frames.some((frame) => frame.below)
    lower = layered ? new InstancedMesh(geometry.clone(), material.clone(), count) : null
    // 圖集容量＝整段演示會出現的不同字串，加上表頭與框線。
    const strings = new Set<string>()
    for (const frame of model.frames) for (const row of frame.values) for (const value of row) strings.add(String(value))
    labels = new LabelField((count * (layered ? 4 : 3)) + model.rows + model.cols + 4, undefined, strings.size + model.rows + model.cols + 12)
    void labels.atlas.settleFonts().then(context.invalidate)
    scene.add(tiles, labels)
    if (lower) scene.add(lower)

    lifts = Array.from({ length: count }, () => 0)
    tints.length = 0
    for (let i = 0; i < count; i++) {
      tints.push(new Color())
      tiles.setColorAt(i, tint)
      lower?.setColorAt(i, tint)
    }
    const boardWidth = model.cols * cell + 18
    const boardDepth = model.rows * cell + 18
    board.scale.set(boardWidth, 12, boardDepth)
    board.position.set(HEAD_ROW + (model.cols * cell) / 2, -THICK / 2 - 7, HEAD_COL + (model.rows * cell) / 2)
    for (const frame of frames) {
      scene.remove(frame)
      disposeTree(frame)
    }
    frames = (layered ? [0, 1] : [0]).map(() => {
      const frame = brassFrame(palette, (boardWidth + 4) / UNIT, (boardDepth + 4) / UNIT, 15 / UNIT)
      frame.scale.setScalar(UNIT)
      scene.add(frame)
      return frame
    })
    lowerBoard.visible = layered
    lowerBoard.scale.copy(board.scale)
    lowerBoard.position.copy(board.position).add(at.set(0, -LAYER_DROP, model.rows * cell + LAYER_GAP))
    frames[0].position.copy(board.position)
    frames[1]?.position.copy(lowerBoard.position)
  }

  function drawArcs(list: TableStageArc[]): void {
    shown = list
    while (arcs.length < list.length) {
      const arc = new TransitionArc(2.2, 9)
      const pulse = new Mesh(new OctahedronGeometry(5.5), new MeshBasicMaterial({ toneMapped: false }))
      arcs.push(arc)
      pulses.push(pulse)
      scene.add(arc, pulse)
    }
    arcs.forEach((arc, i) => {
      const spec = list[i]
      arc.visible = false
      pulses[i].visible = false
      if (!spec || !props || !theme) return
      const { cell } = props
      const a = new Vector3(cellX(spec.from.c), THICK, spec.below ? lowerZ(spec.from.r) : cellZ(spec.from.r))
      if (spec.below) a.y -= LAYER_DROP
      const b = new Vector3(cellX(spec.to.c), THICK + 6, cellZ(spec.to.r))
      const along = b.clone().sub(a)
      const length = along.length()
      along.normalize()
      // 同欄的弧線會壓住途中的數字，改從右側繞過。
      const beside = Math.abs(along.x) < 0.2
      a.addScaledVector(along, (beside ? 6 : cell * 0.3))
      b.addScaledVector(along, beside ? -5 : -cell * 0.36)
      if (beside) {
        a.x += cell * 0.36
        b.x += cell * 0.36
      }
      a.y += LIFT[spec.chosen ? 'chosen' : 'source']
      b.y += LIFT.current * 0.7
      const bow = Math.min(length * 0.42, 74) + 16
      const control = a.clone().add(b).multiplyScalar(0.5)
      // 同列來源在俯視時也要看得出弧度，所以同時往上與往後彎。
      control.y += bow
      control.z -= Math.abs(along.z) < 0.35 ? bow * 0.3 : 0
      if (beside) control.x += cell * 0.42 + length * 0.12
      arc.shape(a, control, b, !spec.chosen, spec.chosen ? 2.6 : 1.7)
      const color = spec.chosen ? theme.chosen : theme.source
      arc.material.color.copy(color)
      pulses[i].material.color.copy(color).lerp(theme.dark ? WHITE : theme.text, 0.35)
      arc.reveal(clock >= 1 ? 1 : 0)
    })
  }

  function aim(): void {
    if (!props) return
    const { model, cell } = props
    const layered = lower !== null
    const depth = tableDepth(model.rows, cell, layered)
    const content = HEAD_ROW + model.cols * cell + 12
    // 比舞台窄就置中，寬就跟著捲軸。
    const x = content < width ? content / 2 : left + width / 2
    const middle = depth / 2 - (layered ? 0 : ARC_HEADROOM * 0.16)
    camera.position.set(x, Math.sin(elevation) * 1600, middle + Math.cos(elevation) * 1600)
    camera.up.set(0, 1, 0)
    camera.lookAt(x, 0, middle)
    camera.updateMatrixWorld()
    rig.key.position.set(x - 340, 900, middle + 420)
    rig.key.target.position.set(x, 0, middle)
  }

  function place(): void {
    if (!props || !stage || !theme || !tiles || !labels) return
    const { cell, model } = props
    const lying = Math.sin(elevation)
    labels.begin()
    const halfW = cell * 0.46
    const halfH = (halfW * 2) / 3
    const flip = context.reduced() ? 1 : easeInOut(phase(clock, 0.5, 0.92))
    stage.cells.forEach((spec, i) => {
      const active = stage!.active?.r === spec.r && stage!.active.c === spec.c
      const angle = active ? Math.PI * (1 - flip) : 0
      at.set(cellX(spec.c), lifts[i] + (active ? Math.sin(Math.PI * flip) * 20 : 0), cellZ(spec.r))
      turn.setFromAxisAngle(X_AXIS, -angle)
      tiles!.setMatrixAt(i, matrix.compose(at, turn, one))
      tiles!.setColorAt(i, tints[i])
      // 翻面：前半段看見舊值，過了側立的瞬間換成新值。
      const facing = Math.cos(angle)
      const text = facing > 0 ? spec.text : previous[i] ?? '·'
      right.set(1, 0, 0)
      up.set(0, 0, -1).applyQuaternion(turn).multiplyScalar(facing > 0 ? 1 : -1)
      const face = at.clone().add(new Vector3(0, THICK / 2 + 0.6, 0).applyQuaternion(turn).multiplyScalar(facing > 0 ? 1 : -1))
      const blank = text === '·'
      tint.copy(blank ? theme!.muted : theme!.text)
      labels!.put(labels!.atlas.slot(text), face, right.clone().multiplyScalar(halfW), up.clone().multiplyScalar(halfH), tint, blank ? 0.5 : 1)
      const mark = spec.state in MARKS ? (spec.state as keyof typeof MARKS) : null
      if (mark) {
        tint.copy(theme![mark])
        labels!.put(labels!.atlas.slot(`#${mark}`, MARKS[mark]), face, right.multiplyScalar(cell * 0.45), up.multiplyScalar(cell * 0.45), tint)
      }
      if (hovered === i && !mark) {
        labels!.put(labels!.atlas.slot('#chosen', MARKS.chosen), face, right.multiplyScalar(cell * 0.45), up.multiplyScalar(cell * 0.45), tint.copy(theme!.accent), 0.9)
      }
    })
    tiles.instanceMatrix.needsUpdate = true
    if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true

    // 表頭立起一點，斜看時不會壓扁。
    up.set(0, 1 - lying, -lying).normalize().multiplyScalar(11)
    right.set(16.5, 0, 0)
    tint.copy(theme.accent)
    model.colHeaderLabels?.forEach((label, c) =>
      labels!.put(labels!.atlas.slot(label), at.set(cellX(c), 2, HEAD_COL - 14), right, up, tint))
    model.rowHeaderLabels?.forEach((label, r) =>
      labels!.put(labels!.atlas.slot(label), at.set(HEAD_ROW - 29, 2, cellZ(r)), right, up, tint))

    if (lower) {
      const { below } = stage
      lower.visible = lowerBoard.visible = below !== null
      if (frames[1]) frames[1].visible = below !== null
      stage.cells.forEach((spec, i) => {
        const text = below?.[spec.r][spec.c] ?? '·'
        const arc = shown.find((candidate) => candidate.below && candidate.from.r === spec.r && candidate.from.c === spec.c)
        const rise = text === '·' ? -7 : arc ? LIFT[arc.chosen ? 'chosen' : 'source'] : 0
        at.set(cellX(spec.c), rise - LAYER_DROP, lowerZ(spec.r))
        lower!.setMatrixAt(i, matrix.makeTranslation(at))
        tint.copy(theme!.cell).lerp(theme!.settled, 0.2)
        if (arc) tint.lerp(arc.chosen ? theme!.chosen : theme!.source, 0.4)
        lower!.setColorAt(i, tint)
        if (!below) return
        at.y += THICK / 2 + 0.6
        right.set(halfW, 0, 0)
        up.set(0, 0, -halfH)
        labels!.put(labels!.atlas.slot(text), at, right, up, tint.copy(theme!.text), text === '·' ? 0.35 : arc ? 1 : 0.62)
        if (arc) {
          const mark = arc.chosen ? 'chosen' : 'source'
          labels!.put(labels!.atlas.slot(`#${mark}`, MARKS[mark]), at, right.set(cell * 0.45, 0, 0), up.set(0, 0, -cell * 0.45), tint.copy(theme![mark]))
        }
      })
      lower.instanceMatrix.needsUpdate = true
      if (lower.instanceColor) lower.instanceColor.needsUpdate = true
    }
    labels.end()
  }

  return {
    scene,
    camera,
    update(next) {
      const fresh = props?.model !== next.model || props.cell !== next.cell
      const before = props?.index ?? -1
      previous = fresh ? [] : stage?.cells.map((cell) => cell.text) ?? []
      props = next
      if (fresh) build()
      const nextStage = describeTable(next.model, next.index)
      if (fresh || before !== next.index) {
        stage = nextStage
        // 只有往前走一步才演過程；跳步、後退與改數值直接給結果。
        clock = !fresh && next.index === before + 1 && !context.reduced() ? 0 : 1
        if (fresh) {
          stage.cells.forEach((cell, i) => {
            lifts[i] = LIFT[cell.state]
            if (theme) stateColor(theme, cell.state, tints[i])
          })
        }
        drawArcs(stage.arcs)
      }
      aim()
    },
    resize(w, h) {
      width = w
      Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 })
      camera.updateProjectionMatrix()
      aim()
    },
    scroll(next) {
      left = next
      aim()
      place()
    },
    tick(delta) {
      if (!props || !stage || !theme) return false
      let moving = false
      const still = context.reduced()
      if (clock < 1) {
        clock = Math.min(1, clock + (delta * 1000) / props.stepMs)
        moving = true
      }
      const goal = props.flat ? TOP : TILT
      const nextElevation = still ? goal : approach(elevation, goal, delta, 9)
      if (nextElevation !== elevation) {
        elevation = nextElevation
        aim()
        moving = true
      }
      stage.cells.forEach((cell, i) => {
        const hoverLift = hovered === i ? 5 : 0
        // 還沒輪到的當前格先停在原位，等來源亮完才升起。
        const waiting = cell.state === 'current' && clock < 0.42
        const lift = waiting ? lifts[i] : LIFT[cell.state] + hoverLift
        const nextLift = still ? lift : approach(lifts[i], lift, delta, 13)
        if (nextLift !== lifts[i]) moving = true
        lifts[i] = nextLift
        stateColor(theme!, cell.state, tint)
        if (still) tints[i].copy(tint)
        else if (Math.abs(tints[i].r - tint.r) + Math.abs(tints[i].g - tint.g) + Math.abs(tints[i].b - tint.b) > 0.004) {
          tints[i].lerp(tint, 1 - Math.exp(-14 * delta))
          moving = true
        } else tints[i].copy(tint)
      })
      const travel = phase(clock, 0.14, 0.58)
      shown.forEach((_, i) => {
        arcs[i].reveal(easeOut(travel))
        pulses[i].visible = travel > 0 && travel < 1
        arcs[i].at(easeInOut(travel), pulses[i].position)
        pulses[i].rotation.y += delta * 9
      })
      place()
      return moving
    },
    paint(next) {
      theme = next
      rig.paint(next)
      palette.repaint(next)
      board.material.color.copy(next.surface).lerp(next.accent, next.dark ? 0.1 : 0.16)
      lowerBoard.material.color.copy(next.surface)
      stage?.cells.forEach((cell, i) => stateColor(next, cell.state, tints[i]))
      drawArcs(shown)
    },
    pick(x, y) {
      if (!props) return null
      ray.setFromCamera(new Vector2(x, y), camera)
      const hit = ray.ray.intersectPlane(ground, at)
      if (!hit) return null
      const c = Math.floor((hit.x - HEAD_ROW) / props.cell)
      const r = Math.floor((hit.z - HEAD_COL) / props.cell)
      const inside = r >= 0 && r < props.model.rows && c >= 0 && c < props.model.cols
      return inside ? r * props.model.cols + c : null
    },
    hover(id) {
      hovered = id
      if (!props || !stage) return
      const origins = id === null
        ? stage.arcs
        : originsOf(props.model, props.index, { r: Math.floor(id / props.model.cols), c: id % props.model.cols })
      drawArcs(id === null ? stage.arcs : origins)
    },
    dispose() {
      disposeTree(scene)
    },
  }
}

const WHITE = new Color(0xffffff)

export default createTableScene
