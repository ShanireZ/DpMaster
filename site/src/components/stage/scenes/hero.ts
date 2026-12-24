import { Color, Mesh, MeshBasicMaterial, OctahedronGeometry, TubeGeometry, Vector3 } from 'three'
import type { BufferGeometry, Curve, Group, Object3D } from 'three'
import type { Craft, Finish } from '../craft.ts'
import { facet } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { Palette } from './pieces.ts'
import { sculptureScene } from './sculpture.ts'
import type { SculptureOptions } from './sculpture.ts'
import { Spotlight } from './spotlight.ts'
import type { StageNode } from '../heroNodes.ts'
import type { HeroProps } from '../stageTypes.ts'

/** 一件主視覺：姿勢完全由進度 u（0..1）決定，所以重播、減少動態與截圖都落在同一個終點。 */
export interface Hero {
  group: Group
  seconds: number
  /** 手動取景的範圍；文章裡的圖改用 options.room，依零件自動取景。 */
  size?: { width: number; height: number; y: number }
  /** drift 是閒置時的秒數，只用來做風與微光，不影響教學內容。 */
  pose(u: number, theme: StageTheme, drift: number): void
  /** 每個節點由哪些零件組成；順序就是 heroNodes 的編號。 */
  parts: Object3D[][]
  /** 貼在零件上的字此刻該不該出現；沒寫就看零件本身是否可見。 */
  told?(id: number): boolean
  /** 文字與卡片貼著哪些零件；沒寫就是整組。 */
  anchors?: Partial<Record<number, Object3D[]>>
}

/** 主視覺用的三階紙色，全部由家族色推得。 */
export class HeroPalette extends Palette {
  private readonly cream = new Color()
  private readonly mix = (weight: number) => (out: Color) => {
    out.copy(this.theme.accent).lerp(this.cream, weight)
  }
  pale = (finish?: Finish): Craft => this.paper(this.mix(0.62), finish)
  soft = (finish?: Finish): Craft => this.paper(this.mix(0.3), finish)
  bold = (finish?: Finish): Craft => this.paper(this.mix(0), finish)
  deep = (finish?: Finish): Craft => this.paper((out) => out.copy(this.theme.accentDeep).lerp(this.theme.canvas, this.theme.dark ? 0.18 : 0), finish)
  shade = (finish?: Finish): Craft => this.paper((out) => out.copy(this.theme.accentDeep).lerp(this.theme.dark ? this.theme.canvas : this.theme.text, this.theme.dark ? 0.62 : 0.4), finish)
  /** 裝著數值的晶體：比紙色飽和，亮起時像有光在裡面。 */
  crystal = (): Craft => this.paper((out) => out.copy(this.theme.accent).lerp(this.theme.dark ? this.theme.text : this.theme.canvas, 0.16), 'crystal')
  /** 主視覺的銅件各自發光，所以每次都給新的一份。 */
  override brass = (): Craft => this.paper(this.alloy, 'brass')
  apply(theme: StageTheme): void {
    this.cream.copy(theme.dark ? theme.text : theme.canvas)
    this.repaint(theme)
  }
}

/** 自發光：只表示「這一刻有值經過」，不改零件本身的紙色。 */
export function glow(mesh: Mesh, color: Color, amount: number): void {
  const material = mesh.material as Craft
  material.emissive.copy(color)
  material.emissiveIntensity = amount
}

/** 沿曲線的刻面桿，可從起點長到終點。 */
export class Stem extends Mesh<BufferGeometry, Craft> {
  private readonly vertices: number
  constructor(curve: Curve<Vector3>, radius: number, material: Craft, segments = 12, sides = 6, seed = 3) {
    super(facet(new TubeGeometry(curve, segments, radius, sides), seed, radius * 0.22, 0.24), material)
    this.vertices = this.geometry.getAttribute('position').count
    this.castShadow = true
    this.receiveShadow = true
    this.userData.ring = sides * 6
  }
  grow(t: number): void {
    const ring = this.userData.ring as number
    this.visible = t > 0
    this.geometry.setDrawRange(0, Math.round((this.vertices / ring) * t) * ring)
  }
}

/** 看得見的零件各自外框的角點，換算到 group 座標。 */
function cornersOf(group: Group): Vector3[] {
  group.updateWorldMatrix(true, true)
  const inverse = group.matrixWorld.clone().invert()
  const points: Vector3[] = []
  group.traverseVisible((child) => {
    if (!(child instanceof Mesh)) return
    child.geometry.computeBoundingBox()
    const { min, max } = child.geometry.boundingBox!
    for (let corner = 0; corner < 8; corner++) {
      points.push(new Vector3(corner & 1 ? max.x : min.x, corner & 2 ? max.y : min.y, corner & 4 ? max.z : min.z)
        .applyMatrix4(child.matrixWorld).applyMatrix4(inverse))
    }
  })
  return points
}

export function hero(nodes: () => StageNode[], build: (palette: HeroPalette) => Hero, options: SculptureOptions = {}): SceneFactory<HeroProps> {
  return (context) => {
    const palette = new HeroPalette()
    const piece = build(palette)
    const light = new Spotlight(piece.group, nodes(), piece.parts)
    let corners: Vector3[] | null = null
    let u = context.reduced() ? 1 : 0
    let hold = 0.35
    let replays = 0
    let paused = false
    let drift = 0
    return sculptureScene<HeroProps>(context, {
      group: piece.group,
      frame: () => piece.size ?? { width: 1, height: 1, y: 0 },
      bounds() {
        if (corners) return corners
        piece.pose(1, palette.theme, 0)
        corners = cornersOf(piece.group)
        piece.pose(u, palette.theme, drift)
        return corners
      },
      update({ selected, replay, waiting = false }) {
        paused = waiting && !context.reduced()
        light.select(selected)
        // 來源與結果都要在場才指得出來，所以選取時直接看終局。
        if (selected !== null) u = 1
        if (replay === replays) return
        replays = replay
        if (context.reduced()) return
        u = 0
        hold = 0.15
      },
      pose(delta, seconds) {
        drift = seconds
        const running = u < 1 && !paused
        // 先靜一拍再開始，淡入時才看得到起點。
        if (running && hold > 0 && delta < 1) hold -= delta
        else if (running) u = Math.min(1, u + delta / piece.seconds)
        light.release()
        piece.pose(u, palette.theme, drift)
        return light.light(palette.theme, delta) || running
      },
      paint(theme) {
        light.release()
        palette.apply(theme)
        piece.pose(u, theme, drift)
        light.light(theme, 0)
      },
      pick: (x, y, camera, size) => light.pick(x, y, camera, size),
      hover: (id) => light.hover(id),
      spot: (id, camera) => ({ ...light.spot(id, camera, piece.anchors?.[id]), seen: piece.told?.(id) ?? piece.parts[id][0].visible }),
      held: () => light.active,
      dispose: () => light.dispose(),
    }, { sway: 0.16, ...options })
  }
}

/** 一顆沿路徑移動的光。 */
export class Spark extends Mesh<BufferGeometry, MeshBasicMaterial> {
  constructor(radius = 0.09) {
    super(new OctahedronGeometry(radius), new MeshBasicMaterial({ toneMapped: false }))
    this.visible = false
  }
  /** t 在 0..1 之間才看得見。 */
  ride(from: Vector3, to: Vector3, t: number, color: Color, rise = 0): void {
    this.visible = t > 0 && t < 1
    this.material.color.copy(color)
    this.position.lerpVectors(from, to, t)
    this.position.y += Math.sin(Math.PI * t) * rise
    this.rotation.y = t * 9
  }
}

/** 樹的共同骨架：節點位置可以在兩種懸掛方式之間移動，枝條每影格重新接上。 */
export function treeSpots(tree: { nodes: { id: number; x: number; depth: number }[]; maxDepth: number }, width: number, row: number, bulge = 0): Vector3[] {
  const spots: Vector3[] = []
  for (const node of tree.nodes) {
    const x = (node.x - 0.5) * width
    // 往兩側的節點略為靠前，轉動時才有前後層次。
    spots[node.id] = new Vector3(x, (tree.maxDepth - node.depth) * row, Math.cos(node.x * Math.PI * 2 * 1.5) * bulge * node.depth)
  }
  return spots
}
