import { Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, OctahedronGeometry, TorusGeometry, Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'
import { easeInOut, facet, LabelField, phase, Rod, ROUND_MARKS, stateColor } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import type { TreeStage } from '../stageTypes.ts'
import { Palette } from './pieces.ts'
import { sculptureScene, Swarm } from './sculpture.ts'

export interface TreeSceneProps {
  tree: TreeStage
  /** 整段演示出現過的最大深度：換根時鏡頭不忽遠忽近。 */
  levels: number
  step: number
  stepMs: number
}

const MAX = 12
const ROW = 1.72
const RADIUS = 0.68

/** 有根樹：值沿著邊流動；換根時整棵樹重新懸掛，根環跟著移到新的根。 */
const createTreeScene: SceneFactory<TreeSceneProps> = (context) => {
  const palette = new Palette()
  let theme: StageTheme
  const calm = palette.paper((c) => c.copy(theme.cellSettled).lerp(theme.accent, 0.3))
  const source = palette.paper((c) => c.copy(theme.source))
  const chosen = palette.paper((c) => c.copy(theme.chosen))
  const group = new Group()
  const discs = new Swarm(facet(new CylinderGeometry(RADIUS * 0.94, RADIUS, 0.34, 10).rotateX(Math.PI / 2), 5, 0, 0.09), MAX, 7)
  const labels = new LabelField(MAX * 5, undefined, 120)
  void labels.atlas.settleFonts().then(context.invalidate)
  const crown = new Mesh(new TorusGeometry(RADIUS + 0.16, 0.055, 6, 40), new MeshBasicMaterial())
  const crownGoal = new Vector3()
  group.add(discs, labels, crown)

  const rods: Rod[] = []
  const pulses: Mesh<OctahedronGeometry, MeshBasicMaterial>[] = []
  let props: TreeSceneProps | null = null
  let previous = new Map<number, string[]>()
  let clock = 1
  let widest = 0
  let shape = ''
  let hovered: number | null = null
  const tint = new Color()
  const a = new Vector3()
  const b = new Vector3()

  const nodeY = (depth: number) => (props!.levels - depth) * ROW

  function sync(first: boolean): void {
    if (!props) return
    const { nodes, edges } = props.tree
    const parents = new Set(nodes.map((node) => node.parent))
    const leaves = nodes.filter((node) => !parents.has(node.id)).length
    widest = Math.max(first ? 0 : widest, leaves * 1.62, 3.4)
    for (let id = 0; id < MAX; id++) {
      const node = nodes.find((candidate) => candidate.id === id)
      if (!node) {
        discs.set(id, 0, 0, 0, 0)
        continue
      }
      const live = node.state === 'current' || node.state === 'chosen'
      discs.set(id, (node.x - 0.5) * widest, nodeY(node.depth), live ? 0.2 : 0, live ? 1.1 : 1)
      stateColor(theme, node.state, tint)
      discs.tint(id, hovered === id ? tint.lerp(theme.text, 0.14) : tint)
      if (node.root) crownGoal.set((node.x - 0.5) * widest, nodeY(node.depth), 0.1)
      if (first) discs.jump(id)
    }
    if (first) crown.position.copy(crownGoal)
    while (rods.length < edges.length) {
      const rod = new Rod(calm, 0.075, 6)
      const pulse = new Mesh(new OctahedronGeometry(0.17), new MeshBasicMaterial())
      rods.push(rod)
      pulses.push(pulse)
      group.add(rod, pulse)
    }
    rods.forEach((rod, i) => {
      const edge = edges[i]
      rod.visible = edge !== undefined
      pulses[i].visible = false
      if (edge) rod.material = edge.chosen ? chosen : edge.flow ? source : calm
    })
  }

  return sculptureScene(context, {
    group,
    frame() {
      const height = (props?.levels ?? 2) * ROW + RADIUS * 2 + 0.7
      return { width: widest + 0.5, height, y: ((props?.levels ?? 2) * ROW) / 2 }
    },
    update(next: TreeSceneProps) {
      const nextShape = next.tree.edges.map((edge) => `${edge.a}-${edge.b}`).join()
      const first = nextShape !== shape
      const forward = !first && next.step === (props?.step ?? -1) + 1
      if (next.step !== props?.step || first) {
        previous = new Map(first ? [] : props?.tree.nodes.map((node) => [node.id, node.lines]))
        clock = forward && !context.reduced() ? 0 : 1
      }
      shape = nextShape
      props = next
      sync(first)
    },
    pose(delta) {
      if (!props) return false
      const { nodes, edges } = props.tree
      let moving = discs.step(delta)
      if (clock < 1) {
        clock = Math.min(1, clock + (delta * 1000) / props.stepMs)
        moving = true
      }
      if (crown.position.distanceToSquared(crownGoal) > 1e-5) {
        crown.position.lerp(crownGoal, 1 - Math.exp(-7 * delta))
        moving = true
      }
      const travel = phase(clock, 0.15, 0.62)
      edges.forEach((edge, i) => {
        a.copy(discs.where(edge.a)).setZ(-0.06)
        b.copy(discs.where(edge.b)).setZ(-0.06)
        rods[i].place(a, b)
        pulses[i].visible = edge.flow !== null && travel > 0 && travel < 1
        if (!edge.flow) return
        const [from, to] = edge.flow
        pulses[i].position.lerpVectors(discs.where(from), discs.where(to), easeInOut(travel)).setZ(0.42)
        pulses[i].material.color.copy(edge.chosen ? theme.chosen : theme.source)
      })
      labels.begin()
      for (const node of nodes) {
        const spot = discs.where(node.id)
        // 流動的值抵達之前，正在結算的節點先維持上一步的文字。
        const lines = node.state === 'current' && clock < 0.62 ? previous.get(node.id) ?? [] : node.lines
        const top = lines.length === 0 ? 0 : lines.length === 1 ? 0.17 : 0.3
        tint.copy(theme.text)
        labels.put(labels.atlas.slot(node.label), a.set(spot.x, spot.y + top, spot.z + 0.2), WIDE, TALL, tint)
        lines.forEach((line, i) => {
          a.set(spot.x, spot.y + top - 0.38 - i * 0.29, spot.z + 0.2)
          labels.put(labels.atlas.slot(line), a, SUB_WIDE, SUB_TALL, tint)
        })
        if (node.state in ROUND_MARKS) {
          const mark = node.state as keyof typeof ROUND_MARKS
          const size = RADIUS * (node.state === 'source' ? 1.02 : 1.12)
          labels.put(labels.atlas.slot(`@${mark}`, ROUND_MARKS[mark]), a.set(spot.x, spot.y, spot.z + 0.19), b.set(size, 0, 0), RISE.set(0, size, 0), theme[mark])
        }
      }
      labels.end()
      return moving
    },
    pick(x, y, camera: PerspectiveCamera) {
      if (!props) return null
      let best: number | null = null
      let nearest = 0.075
      for (const node of props.tree.nodes) {
        group.localToWorld(a.copy(discs.where(node.id))).project(camera)
        const away = Math.hypot((a.x - x) * camera.aspect, a.y - y) / 2
        const reach = (RADIUS / ((props.levels * ROW + RADIUS * 2 + 0.7) / 2)) * 0.55
        if (away < Math.max(nearest, reach) && away < (best === null ? Infinity : nearest)) {
          best = node.id
          nearest = away
        }
      }
      return best
    },
    hover(id) {
      hovered = id
      sync(false)
    },
    paint(next) {
      theme = next
      palette.repaint()
      crown.material.color.copy(next.accent)
      sync(false)
    },
  }, { pitch: 0.06, turnLimit: 0.6, floor: null })
}

const WIDE = new Vector3(0.45, 0, 0)
const TALL = new Vector3(0, 0.3, 0)
const SUB_WIDE = new Vector3(0.39, 0, 0)
const SUB_TALL = new Vector3(0, 0.26, 0)
const RISE = new Vector3()

export default createTreeScene
