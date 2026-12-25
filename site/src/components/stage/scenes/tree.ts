import { Color, CubicBezierCurve3, Group, Mesh, MeshBasicMaterial, OctahedronGeometry, TorusGeometry, Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'
import { disposeTree, easeInOut, facet, LabelField, phase, ROUND_MARKS, stateColor, tileGeometry } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import type { TreeStage } from '../stageTypes.ts'
import { stained, strip } from '../diagrams/parts.ts'
import { HeroPalette } from './hero.ts'
import { rail } from './joinery.ts'
import { bough, collarGeometry, Limb } from './flora.ts'
import { Halo, medalGeometry, medalRim, Palette } from './pieces.ts'
import { sculptureScene, Swarm } from './sculpture.ts'

export interface TreeSceneProps {
  tree: TreeStage
  selected: number | null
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
  const discs = new Swarm(medalGeometry(RADIUS, 0.3), MAX, 7, 'tile')
  // 每個節點一圈銅框，框頂有吊環接枝條；與牌面同位置、同大小地移動。
  const rims = new Swarm(medalRim(RADIUS, 0.36), MAX, 7, 'brass')
  const caps = new Swarm(collarGeometry(0.17, 0.24), MAX, 7, 'brass')
  // 邊上掛的數：一塊小圓牌。
  const tags = new Swarm(medalGeometry(TAG, 0.16), MAX, 7, 'tile')
  const labels = new LabelField(MAX * 7, undefined, 120)
  void labels.atlas.settleFonts().then(context.invalidate)
  const crown = new Mesh(facet(new TorusGeometry(RADIUS + 0.17, 0.05, 6, 40), 3, 0, 0.05), palette.brass())
  const crownGoal = new Vector3()
  const halo = new Halo(RADIUS + 0.3, false)
  // 中序長條只有二叉樹用得到。
  const p = new HeroPalette()
  const [lit, unlit] = [stained(p, 'chosen', 'stone', 0.3), p.pale('stone')]
  const shelf = new Group()
  let cells: Group[] = []
  group.add(discs, rims, caps, tags, labels, crown, halo, shelf)

  const rods: Limb[] = []
  const pulses: Mesh<OctahedronGeometry, MeshBasicMaterial>[] = []
  let props: TreeSceneProps | null = null
  let previous = new Map<number, string[]>()
  let clock = 1
  let widest = 0
  let reach = 0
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
    widest = Math.max(first ? 0 : widest, leaves * 1.62, (props.tree.order?.length ?? 0) * 1.3, 3.4)
    // 最靠邊的節點連同選取圈都要入鏡；換根時只放大不縮小，鏡頭才不會來回跳。
    reach = Math.max(first ? 0 : reach, ...nodes.map((node) => Math.abs(node.x - 0.5) * widest))
    for (let id = 0; id < MAX; id++) {
      const node = nodes.find((candidate) => candidate.id === id)
      if (!node) {
        for (const part of [discs, rims, caps]) part.set(id, 0, 0, 0, 0)
        continue
      }
      const live = node.state === 'current' || node.state === 'chosen'
      const grow = live ? 1.1 : 1
      const [x, y] = [(node.x - 0.5) * widest, nodeY(node.depth)]
      discs.set(id, x, y, live ? 0.2 : 0, grow)
      rims.set(id, x, y, live ? 0.2 : 0, grow)
      caps.set(id, x, y + (RADIUS + 0.06) * grow, live ? 0.14 : -0.04, node.root ? 0 : 1)
      stateColor(theme, node.state, tint)
      discs.tint(id, hovered === id ? tint.lerp(theme.text, 0.14) : tint)
      if (node.root) crownGoal.set((node.x - 0.5) * widest, nodeY(node.depth), 0.1)
      if (first) for (const part of [discs, rims, caps]) part.jump(id)
    }
    if (first) crown.position.copy(crownGoal)
    const { order = [] } = props.tree
    if (first) {
      disposeTree(shelf)
      shelf.clear()
      cells = []
      if (order.length > 0) {
        const unit = widest / order.length
        const row = strip(p, order.length, unit, () => unlit, { deep: DEEP / unit, seed: 5 })
        row.group.position.y = SHELF
        shelf.add(row.group)
        // 立起來的字磚不對應節點，不必拉桿。
        if (order[0].face !== undefined) for (const tile of row.tiles) {
          const cube = p.carve(facet(tileGeometry(Math.min(0.92, unit * 0.78), CUBE, 0.5, 0.06), 6, 0, 0.18), unlit)
          cube.position.y = 0.1 + CUBE / 2
          tile.add(cube)
        }
        else for (const node of nodes) shelf.add(rail(p, new Vector3((node.x - 0.5) * widest, SHELF + 0.16, -0.3), new Vector3((node.x - 0.5) * widest, nodeY(node.depth) - RADIUS, -0.3), 0.035))
        cells = row.tiles
      }
    }
    cells.forEach((cell, i) => cell.traverse((part) => { if (part instanceof Mesh) part.material = order[i].on ? lit : unlit }))
    while (rods.length < edges.length) {
      const rod = new Limb(calm, rods.length * 3 + 7, { segments: 12, sides: 7, rough: 0.2 })
      const pulse = new Mesh(new OctahedronGeometry(0.17), new MeshBasicMaterial({ toneMapped: false }))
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
    for (let i = 0; i < MAX; i++) if (edges[i]?.tag !== undefined) tags.tint(i, stateColor(theme, edges[i].chosen ? 'chosen' : 'settled', tint))
      else {
        tags.set(i, 0, 0, 0, 0)
        tags.jump(i)
      }
  }

  return sculptureScene(context, {
    group,
    frame() {
      const under = props?.tree.order ? -SHELF - 0.3 : 0
      const height = (props?.levels ?? 2) * ROW + RADIUS * 2 + 0.7 + under
      return { width: 2 * (reach + RADIUS + 0.5), height, y: ((props?.levels ?? 2) * ROW - under) / 2 }
    },
    update(next: TreeSceneProps) {
      const nextShape = `${next.tree.edges.map((edge) => `${edge.a}-${edge.b}`).join()}|${next.tree.order?.length ?? 0}`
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
      rims.step(delta)
      caps.step(delta)
      tags.step(delta)
      let moving = discs.step(delta)
      if (clock < 1) {
        clock = Math.min(1, clock + (delta * 1000) / props.stepMs)
        moving = true
      }
      if (crown.position.distanceToSquared(crownGoal) > 1e-5) {
        crown.position.lerp(crownGoal, 1 - Math.exp(-7 * delta))
        moving = true
      }
      halo.ring(nodes.some((node) => node.id === props!.selected) ? discs.where(props.selected!) : null)
      const travel = phase(clock, 0.15, 0.62)
      edges.forEach((edge, i) => {
        // 枝條從上方節點的下緣長出，接到下方節點的銅環。
        const falls = discs.where(edge.a).y >= discs.where(edge.b).y
        const [upper, lower] = falls ? [edge.a, edge.b] : [edge.b, edge.a]
        a.copy(discs.where(upper)).add(DROP)
        b.copy(discs.where(lower)).add(CATCH)
        const shape = bough(a, b, 0.13, 0.085, 0.16)
        rods[i].lay(shape, 1)
        if (edge.tag !== undefined) {
          WAY.v0.copy(shape.path[0])
          WAY.v1.copy(shape.path[1])
          WAY.v2.copy(shape.path[2])
          WAY.v3.copy(shape.path[3])
          WAY.getPoint(0.6, a)
          tags.set(i, a.x, a.y, 0.12, 1)
          tags.jump(i)
        }
        pulses[i].visible = edge.flow !== null && travel > 0 && travel < 1
        if (!edge.flow) return
        const along = easeInOut(travel)
        WAY.v0.copy(shape.path[0])
        WAY.v1.copy(shape.path[1])
        WAY.v2.copy(shape.path[2])
        WAY.v3.copy(shape.path[3])
        WAY.getPoint(edge.flow[0] === upper ? along : 1 - along, pulses[i].position).z += 0.3
        pulses[i].material.color.copy(edge.chosen ? theme.chosen : theme.source)
      })
      labels.begin()
      for (const node of nodes) {
        const spot = discs.where(node.id)
        // 流動的值抵達之前，正在結算的節點先維持上一步的文字。
        const lines = node.state === 'current' && clock < 0.62 ? previous.get(node.id) ?? [] : node.lines
        const top = [0, 0.17, 0.38, 0.46][lines.length]
        const gap = lines.length > 2 ? 0.25 : 0.31
        const first = lines.length > 2 ? 0.34 : 0.37
        tint.copy(theme.text)
        labels.put(labels.atlas.slot(node.label), a.set(spot.x, spot.y + top, spot.z + 0.2), WIDE, TALL, tint)
        lines.forEach((line, i) => {
          a.set(spot.x, spot.y + top - first - i * gap, spot.z + 0.2)
          labels.put(labels.atlas.slot(line), a, SUB_WIDE, SUB_TALL, tint)
        })
        if (node.state in ROUND_MARKS) {
          const mark = node.state as keyof typeof ROUND_MARKS
          const size = RADIUS * (node.state === 'source' ? 1.02 : 1.12)
          labels.put(labels.atlas.slot(`@${mark}`, ROUND_MARKS[mark]), a.set(spot.x, spot.y, spot.z + 0.19), b.set(size, 0, 0), RISE.set(0, size, 0), theme[mark])
        }
      }
      edges.forEach(({ tag }, i) => {
        if (tag !== undefined) labels.put(labels.atlas.slot(tag), a.copy(tags.where(i)).add(FRONT), TAG_WIDE, TAG_TALL, tint.copy(theme.text))
      })
      props.tree.order?.forEach(({ text, face }, i, { length }) => {
        if (face !== undefined) labels.put(labels.atlas.slot(face), a.set(((i + 0.5) / length - 0.5) * widest, SHELF + 0.11 + CUBE / 2, 0.28), WIDE, TALL, theme.dark ? theme.canvas : theme.text)
        labels.put(labels.atlas.slot(text), a.set(((i + 0.5) / length - 0.5) * widest, SHELF - 0.14, DEEP / 2 + 0.2), WIDE, face === undefined ? FLAT : THIN, theme.dark ? theme.text : theme.canvas)
      })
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
      palette.repaint(next)
      p.apply(next)
      METAL.copy(next.gold).lerp(next.text, next.dark ? 0.22 : 0.06)
      for (const part of [rims, caps]) for (let id = 0; id < MAX; id++) part.tint(id, METAL)
      halo.material.color.copy(next.text)
      sync(false)
    },
  }, { pitch: 0.06, turnLimit: 0.6, floor: null })
}

const DROP = new Vector3(0, -RADIUS * 0.96, -0.14)
const CATCH = new Vector3(0, RADIUS + 0.14, -0.04)
const WAY = new CubicBezierCurve3()
const METAL = new Color()
const WIDE = new Vector3(0.45, 0, 0)
/** 中序長條的高度與寫在前緣的字。 */
const SHELF = -1.75
const DEEP = 1.4
const FLAT = new Vector3(0, 0.27, -0.06)
const THIN = new Vector3(0, 0.15, -0.03)
const TALL = new Vector3(0, 0.3, 0)
const SUB_WIDE = new Vector3(0.39, 0, 0)
const SUB_TALL = new Vector3(0, 0.26, 0)
const RISE = new Vector3()
/** 邊上的小牌與立起來的字磚。 */
const TAG = 0.34
const CUBE = 0.74
const FRONT = new Vector3(0, 0, 0.12)
const TAG_WIDE = new Vector3(0.3, 0, 0)
const TAG_TALL = new Vector3(0, 0.23, 0)

export default createTreeScene
