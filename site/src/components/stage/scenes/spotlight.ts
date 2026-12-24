import { Box3, Color, Group, Matrix4, Mesh, Raycaster, Vector2, Vector3 } from 'three'
import type { Material, Object3D, PerspectiveCamera } from 'three'
import type { Craft } from '../craft.ts'
import { trail } from '../trail.ts'
import type { StageNode } from '../heroNodes.ts'
import { approach, TransitionArc } from '../kit.ts'
import type { Spot, StageTheme } from '../kit.ts'

type Role = 'self' | 'chosen' | 'source' | 'trail' | 'rest'

/** 手指比滑鼠粗：沒有正中零件時，就近找這個距離（像素）內的節點。 */
const REACH = 26

/**
 * 點選之後的打光：選中的零件與它的來源亮起、其餘退到底色裡，再從每個來源拉一條弧線過來。
 * 每影格先 release()、讓場景照常擺姿勢，再 light()；場景本身不必知道有這一層。
 */
export class Spotlight {
  readonly arcs = new Group()
  private readonly root: Group
  private readonly nodes: readonly StageNode[]
  private readonly parts: readonly (readonly Object3D[])[]
  private readonly owner = new Map<Object3D, number>()
  private readonly meshes: Mesh[] = []
  private readonly clones = new Map<Mesh, Material>()
  private readonly worn: { mesh: Mesh; material: Mesh['material'] }[] = []
  private readonly ray = new Raycaster()
  private readonly links: TransitionArc[]
  private roles = new Map<number, Role>()
  private selected: number | null = null
  private shown: number | null = null
  private hovered: number | null = null
  private level = 0
  private drawn = 0

  constructor(root: Group, nodes: readonly StageNode[], parts: readonly (readonly Object3D[])[]) {
    this.root = root
    this.nodes = nodes
    this.parts = parts
    parts.forEach((pieces, id) => pieces.forEach((piece) => piece.traverse((child) => this.owner.set(child, id))))
    root.traverse((child) => {
      if (child instanceof Mesh) this.meshes.push(child)
    })
    this.links = Array.from({ length: Math.max(1, ...nodes.map((node) => node.sources.length)) }, () => new TransitionArc(0.032, 0.13))
    this.links.forEach((link) => {
      link.visible = false
    })
    this.arcs.add(...this.links)
    root.add(this.arcs)
  }

  get active(): boolean {
    return this.selected !== null
  }

  select(id: number | null): void {
    if (id === this.selected) return
    this.selected = id
    this.drawn = 0
    if (id === null) return
    this.shown = id
    this.roles = new Map([...trail(this.nodes, id)].map((step) => [step, 'trail']))
    for (const source of this.nodes[id].sources) this.roles.set(source.id, source.chosen ? 'chosen' : 'source')
    this.roles.set(id, 'self')
  }

  hover(id: number | null): void {
    this.hovered = id
  }

  release(): void {
    for (const { mesh, material } of this.worn) mesh.material = material
    this.worn.length = 0
  }

  /** 回傳 true 表示還在變化。 */
  light(theme: StageTheme, delta: number): boolean {
    const goal = this.selected === null ? 0 : 1
    const level = approach(this.level, goal, delta, 9)
    const drawn = approach(this.drawn, goal, delta, 5)
    const moving = level !== this.level || drawn !== this.drawn
    this.level = level
    this.drawn = drawn
    if (level > 0) for (const mesh of this.meshes) this.wear(mesh, theme)
    else if (this.hovered !== null) for (const mesh of this.meshes) if (this.owner.get(mesh) === this.hovered) this.wear(mesh, theme)
    this.link(theme)
    return moving
  }

  private wear(mesh: Mesh, theme: StageTheme): void {
    const original = mesh.material as Craft
    let clone = this.clones.get(mesh) as Craft | undefined
    if (!clone) {
      clone = original.clone()
      this.clones.set(mesh, clone)
    }
    clone.color.copy(original.color)
    if ('emissive' in original) {
      clone.emissive.copy(original.emissive)
      clone.emissiveIntensity = original.emissiveIntensity
    }
    const id = this.owner.get(mesh)
    const role = (id === undefined ? undefined : this.roles.get(id)) ?? 'rest'
    if (this.level > 0) {
      if (role === 'rest') {
        clone.color.lerp(theme.canvas, this.level * 0.74)
        if ('emissive' in clone) clone.emissiveIntensity *= 1 - this.level
      } else if (role !== 'trail') {
        const hue = roleColor(theme, role)
        clone.color.lerp(hue, this.level * 0.42)
        if ('emissive' in clone) {
          clone.emissive.copy(hue)
          clone.emissiveIntensity = this.level * (role === 'self' ? 0.5 : 0.32)
        }
      }
    }
    if (id !== undefined && id === this.hovered && role !== 'self') clone.color.lerp(theme.text, 0.28)
    this.worn.push({ mesh, material: original })
    mesh.material = clone
  }

  private link(theme: StageTheme): void {
    const sources = this.shown === null ? [] : this.nodes[this.shown].sources
    this.links.forEach((link, i) => {
      const source = sources[i]
      if (!source || this.drawn <= 0.001) {
        link.visible = false
        return
      }
      if (this.drawn < 1 || link.userData.route !== `${source.id}>${this.shown}`) {
        const from = this.top(source.id, new Vector3())
        const to = this.top(this.shown!, new Vector3())
        const control = from.clone().add(to).multiplyScalar(0.5)
        control.y = Math.max(from.y, to.y) + 0.35 + from.distanceTo(to) * 0.24
        control.z += 0.35
        link.shape(from, control, to, !source.chosen)
        link.userData.route = `${source.id}>${this.shown}`
      }
      link.material.color.copy(roleColor(theme, source.chosen ? 'chosen' : 'source'))
      link.reveal(this.selected === null ? this.level : this.drawn)
      if (this.selected === null) link.material.opacity = this.level
      else link.material.opacity = 1
    })
  }

  /** 節點在 root 座標裡的外框；每次重算，因為零件會動。 */
  private box(pieces: readonly Object3D[]): Box3 {
    BOX.makeEmpty()
    INVERSE.copy(this.root.matrixWorld).invert()
    for (const piece of pieces) {
      piece.updateWorldMatrix(true, true)
      piece.traverse((child) => {
        if (!(child instanceof Mesh)) return
        if (!child.geometry.boundingBox) child.geometry.computeBoundingBox()
        PART.copy(child.geometry.boundingBox!).applyMatrix4(MATRIX.multiplyMatrices(INVERSE, child.matrixWorld))
        BOX.union(PART)
      })
    }
    return BOX
  }

  /** 弧線落在主零件真正的最高處：拱與彎曲的連線，外框正中往往是空的。 */
  private top(id: number, out: Vector3): Vector3 {
    INVERSE.copy(this.root.matrixWorld).invert()
    const points: Vector3[] = []
    this.parts[id][0].updateWorldMatrix(true, true)
    this.parts[id][0].traverse((child) => {
      if (!(child instanceof Mesh)) return
      const positions = child.geometry.getAttribute('position')
      MATRIX.multiplyMatrices(INVERSE, child.matrixWorld)
      for (let i = 0; i < positions.count; i++) points.push(new Vector3().fromBufferAttribute(positions, i).applyMatrix4(MATRIX))
    })
    const high = points.reduce((most, point) => Math.max(most, point.y), -Infinity)
    const crest = points.filter((point) => point.y > high - 0.06)
    out.set(0, 0, 0)
    for (const point of crest) out.add(point)
    out.divideScalar(crest.length)
    out.y = high + 0.04
    return out
  }

  spot(id: number, camera: PerspectiveCamera, pieces = this.parts[id]): Spot {
    const box = this.box(pieces)
    const at = box.getCenter(new Vector3()).applyMatrix4(this.root.matrixWorld).project(camera)
    let [w, h] = [0, 0]
    for (let corner = 0; corner < 8; corner++) {
      CORNER.set(corner & 1 ? box.max.x : box.min.x, corner & 2 ? box.max.y : box.min.y, corner & 4 ? box.max.z : box.min.z)
        .applyMatrix4(this.root.matrixWorld).project(camera)
      w = Math.max(w, Math.abs(CORNER.x - at.x))
      h = Math.max(h, Math.abs(CORNER.y - at.y))
    }
    return { x: at.x, y: at.y, w, h }
  }

  pick(x: number, y: number, camera: PerspectiveCamera, size: { width: number; height: number }): number | null {
    this.root.updateWorldMatrix(true, true)
    this.ray.setFromCamera(new Vector2(x, y), camera)
    for (const hit of this.ray.intersectObjects(this.meshes, false)) {
      const id = this.owner.get(hit.object)
      if (id !== undefined && visible(hit.object)) return id
    }
    let best: number | null = null
    let reach = REACH
    this.parts.forEach((_, id) => {
      const at = this.spot(id, camera)
      const away = Math.hypot(((at.x - x) / 2) * size.width, ((at.y - y) / 2) * size.height)
      if (away < reach) {
        reach = away
        best = id
      }
    })
    return best
  }

  dispose(): void {
    this.release()
    for (const material of this.clones.values()) material.dispose()
  }
}

const BOX = new Box3()
const PART = new Box3()
const CORNER = new Vector3()
const INVERSE = new Matrix4()
const MATRIX = new Matrix4()

function visible(object: Object3D): boolean {
  for (let at: Object3D | null = object; at; at = at.parent) if (!at.visible) return false
  return true
}

function roleColor(theme: StageTheme, role: 'self' | 'chosen' | 'source'): Color {
  return role === 'self' ? theme.current : role === 'chosen' ? theme.chosen : theme.source
}
