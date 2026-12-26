import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three'
import type { Camera, Object3D, Scene } from 'three'
import { PART_IDS } from './stageTypes.ts'
import type { StagePart } from './stageTypes.ts'
import { seeded } from './heroModels.ts'
import type { CellState } from '../dp-engine/types.ts'
import { Craft, grade } from './craft.ts'
import type { Finish } from './craft.ts'

/** 從 tokens.css 讀到的顏色；場景不寫任何自己的色值。 */
export interface StageTheme {
  dark: boolean
  canvas: Color
  surface: Color
  text: Color
  muted: Color
  cell: Color
  cellSettled: Color
  accent: Color
  accentDeep: Color
  onAccent: Color
  gold: Color
  current: Color
  source: Color
  chosen: Color
  settled: Color
  invalid: Color
  family: Record<StagePart, Color>
}

export function readTheme(element: Element): StageTheme {
  const style = getComputedStyle(element)
  const token = (name: string) => new Color(style.getPropertyValue(name).trim())
  return {
    dark: document.documentElement.dataset.theme !== 'light',
    canvas: token('--canvas'),
    surface: token('--surface-3'),
    text: token('--text-1'),
    muted: token('--text-3'),
    cell: token('--viz-cell'),
    cellSettled: token('--viz-cell-2'),
    accent: token('--accent-1'),
    accentDeep: token('--accent-2'),
    onAccent: token('--text-on-accent'),
    gold: token('--a-1'),
    current: token('--viz-current'),
    source: token('--viz-source'),
    chosen: token('--viz-chosen'),
    settled: token('--viz-settled'),
    invalid: token('--viz-invalid'),
    family: Object.fromEntries(PART_IDS.map((id) => [id, token(`--${id}-1`)])) as Record<StagePart, Color>,
  }
}

/** 狀態色只有這一處定義：表格、樹、棋盤與映射圖共用。 */
export function stateColor(t: StageTheme, state: CellState, out: Color): Color {
  switch (state) {
    case 'current': return out.copy(t.cellSettled).lerp(t.current, 0.55)
    case 'source': return out.copy(t.cellSettled).lerp(t.source, 0.42)
    case 'chosen': return out.copy(t.cellSettled).lerp(t.chosen, 0.48)
    case 'invalid': return out.copy(t.cell).lerp(t.invalid, 0.34)
    case 'settled': return out.copy(t.cellSettled).lerp(t.accent, t.dark ? 0.17 : 0.12)
    default: return out.copy(t.cell).lerp(t.settled, t.dark ? 0.12 : 0.18)
  }
}

export interface Spot {
  x: number
  y: number
  w: number
  h: number
  /** 這一刻零件還沒出場，貼在上面的字也先不出現。 */
  seen?: boolean
}

export interface StageScene<P> {
  scene: Scene
  camera: Camera
  update(props: P): void
  resize(width: number, height: number): void
  /** 推進動畫；true 表示還在動，需要下一影格；'idle' 表示只剩閒置緩動，慢一點畫也看不出來。 */
  tick(delta: number): boolean | 'idle'
  paint(theme: StageTheme): void
  dispose(): void
  /** 畫面座標（-1..1）下的可點目標編號。 */
  pick?(x: number, y: number): number | null
  hover?(id: number | null): void
  choose?(id: number): void
  /** 指標在畫面中的位置（-1..1），離開時為 null。 */
  lean?(point: { x: number; y: number } | null): void
  turn?(pixels: number): void
  recenter?(): void
  /** 某個目標目前在畫面上的範圍（中心與半寬半高，-1..1），供網頁文字貼著它擺放。 */
  spot?(id: number): Spot
  scroll?(left: number): void
}

export interface StageContext {
  /** 使用者要求減少動態。 */
  reduced(): boolean
  /** 閒置時可否持續緩動；減少動態或裝置太慢時為 false。 */
  idle(): boolean
  invalidate(): void
}

export type SceneFactory<P> = (context: StageContext) => StageScene<P>

export const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** 把整體進度切成一段自己的 0..1。 */
export const phase = (t: number, start: number, end: number) => clamp((t - start) / (end - start))
export const easeOut = (t: number) => 1 - (1 - t) ** 3
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
/** 與影格率無關的趨近。 */
export const approach = (value: number, target: number, delta: number, rate = 14) =>
  Math.abs(target - value) < 1e-3 ? target : target + (value - target) * Math.exp(-rate * delta)

/* ---------------- 摺紙感低多邊形 ---------------- */

/** 拆成獨立三角面，頂點微移、每面深淺不同，得到與既有插畫同一種摺紙刻面。 */
export function facet(source: BufferGeometry, seed = 1, jitter = 0, tone = 0.2): BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source.clone()
  source.dispose()
  const position = geometry.getAttribute('position')
  const moved = new Map<string, [number, number, number]>()
  const random = seeded(seed)
  for (let i = 0; i < position.count; i++) {
    const at = [position.getX(i), position.getY(i), position.getZ(i)]
    const id = at.map((value) => Math.round(value * 1000)).join()
    let next = moved.get(id)
    if (!next) {
      next = at.map((value) => value + (random() - 0.5) * jitter) as [number, number, number]
      moved.set(id, next)
    }
    position.setXYZ(i, ...next)
  }
  const colors = new Float32Array(position.count * 3)
  for (let face = 0; face < position.count / 3; face++) {
    colors.fill(1 - tone * random(), face * 9, face * 9 + 9)
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  geometry.deleteAttribute('uv')
  geometry.computeVertexNormals()
  return grade(geometry, seed)
}

export const paper = (finish: Finish = 'paper', unit = 1): Craft => new Craft(finish, unit)

export function carve(geometry: BufferGeometry, material: Craft): Mesh<BufferGeometry, Craft> {
  const mesh = new Mesh(geometry, material)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export const pebble = (radius: number, seed: number, detail = 1) =>
  facet(new IcosahedronGeometry(radius, detail), seed, radius * 0.16)

/** 沿高度堆疊的截面放樣：背包、塔、棋子、地磚都由它長出來。 */
export function loft(profile: readonly (readonly [y: number, rx: number, rz: number])[], sides: number, turn = 0): BufferGeometry {
  const points: number[] = []
  const ring = profile.map(([y, rx, rz]) =>
    Array.from({ length: sides }, (_, i) => {
      const angle = turn + (i / sides) * Math.PI * 2
      return new Vector3(Math.cos(angle) * rx, y, Math.sin(angle) * rz)
    }),
  )
  const push = (...corners: Vector3[]) => corners.forEach((corner) => points.push(corner.x, corner.y, corner.z))
  for (let level = 0; level + 1 < ring.length; level++) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      push(ring[level][i], ring[level + 1][i], ring[level + 1][j])
      push(ring[level][i], ring[level + 1][j], ring[level][j])
    }
  }
  const cap = (corners: Vector3[], up: boolean) => {
    const centre = corners.reduce((sum, corner) => sum.add(corner), new Vector3()).divideScalar(sides)
    corners.forEach((corner, i) => {
      const next = corners[(i + 1) % sides]
      if (up) push(centre, next, corner)
      else push(centre, corner, next)
    })
  }
  cap(ring[0], false)
  cap(ring.at(-1)!, true)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  geometry.computeVertexNormals()
  return geometry
}

/** 把幾個幾何疊成一個，讓一整件零件只佔一次繪製。 */
export function fuse(parts: BufferGeometry[]): BufferGeometry {
  const points: number[] = []
  for (const part of parts) {
    const flat = part.index ? part.toNonIndexed() : part
    points.push(...flat.getAttribute('position').array)
    part.dispose()
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  geometry.computeVertexNormals()
  return geometry
}

/** 方形地磚，頂緣削角。 */
export function tileGeometry(width: number, height: number, depth: number, bevel: number): BufferGeometry {
  const half = Math.SQRT1_2
  return loft(
    [
      [-height / 2, width * half, depth * half],
      [height / 2 - bevel, width * half, depth * half],
      [height / 2, (width - bevel * 2) * half, (depth - bevel * 2) * half],
    ],
    4,
    Math.PI / 4,
  )
}

/** 兩點之間的細桿；place() 可反覆重擺，不重建幾何。 */
export class Rod extends Mesh<BufferGeometry, Craft> {
  private readonly from = new Vector3()
  private readonly axis = new Vector3()
  constructor(material: Craft, radius: number, sides = 5) {
    super(facet(new CylinderGeometry(radius, radius, 1, sides, 1)), material)
    this.castShadow = true
  }
  place(a: Vector3, b: Vector3, reveal = 1): void {
    this.axis.subVectors(b, a)
    const length = this.axis.length() * reveal
    this.visible = length > 1e-4
    if (!this.visible) return
    this.axis.normalize()
    this.from.copy(a).addScaledVector(this.axis, length / 2)
    this.position.copy(this.from)
    this.quaternion.setFromUnitVectors(UP, this.axis)
    this.scale.set(1, length, 1)
  }
}

const UP = new Vector3(0, 1, 0)

/* ---------------- 轉移弧線 ---------------- */

const ARC_STEPS = 28
const ARC_SIDES = 6

/** 一條轉移弧：實線＝被選，虛線＝其他來源；reveal 控制長出多少，並附箭頭。 */
export class TransitionArc extends Group {
  private readonly tube: Mesh<BufferGeometry, MeshBasicMaterial>
  private readonly head: Mesh<BufferGeometry, MeshBasicMaterial>
  readonly material: MeshBasicMaterial
  private readonly a = new Vector3()
  private readonly b = new Vector3()
  private readonly c = new Vector3()
  private rings = 0
  private readonly headSize: number

  constructor(radius: number, headSize: number) {
    super()
    this.headSize = headSize
    this.material = new MeshBasicMaterial({ transparent: true, toneMapped: false })
    this.tube = new Mesh(new BufferGeometry(), this.material)
    this.head = new Mesh(new ConeGeometry(headSize * 0.62, headSize * 1.5, 6), this.material)
    this.tube.castShadow = true
    this.tube.userData.radius = radius
    this.add(this.tube, this.head)
  }

  shape(a: Vector3, control: Vector3, b: Vector3, dashed: boolean, radius = this.tube.userData.radius as number): void {
    this.a.copy(a)
    this.b.copy(b)
    this.c.copy(control)
    const points: number[] = []
    const index: number[] = []
    const centre = new Vector3()
    const tangent = new Vector3()
    const side = new Vector3()
    const lift = new Vector3()
    for (let i = 0; i <= ARC_STEPS; i++) {
      const t = i / ARC_STEPS
      this.at(t, centre)
      this.tangent(t, tangent)
      side.crossVectors(tangent, UP)
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0)
      side.normalize()
      lift.crossVectors(side, tangent).normalize()
      for (let s = 0; s < ARC_SIDES; s++) {
        const angle = (s / ARC_SIDES) * Math.PI * 2
        points.push(
          centre.x + (side.x * Math.cos(angle) + lift.x * Math.sin(angle)) * radius,
          centre.y + (side.y * Math.cos(angle) + lift.y * Math.sin(angle)) * radius,
          centre.z + (side.z * Math.cos(angle) + lift.z * Math.sin(angle)) * radius,
        )
      }
      if (i === ARC_STEPS) break
      const gap = dashed && i % 4 >= 2
      for (let s = 0; s < ARC_SIDES; s++) {
        const next = (s + 1) % ARC_SIDES
        const p = i * ARC_SIDES
        const q = gap ? p : p + ARC_SIDES
        index.push(p + s, q + s, q + next, p + s, q + next, p + next)
      }
    }
    this.tube.geometry.dispose()
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
    geometry.setIndex(index)
    this.tube.geometry = geometry
    this.rings = ARC_STEPS
    this.reveal(1)
  }

  at(t: number, out: Vector3): Vector3 {
    const u = 1 - t
    return out.set(0, 0, 0)
      .addScaledVector(this.a, u * u)
      .addScaledVector(this.c, 2 * u * t)
      .addScaledVector(this.b, t * t)
  }

  private tangent(t: number, out: Vector3): Vector3 {
    return out.set(0, 0, 0)
      .addScaledVector(this.a, 2 * t - 2)
      .addScaledVector(this.c, 2 - 4 * t)
      .addScaledVector(this.b, 2 * t)
      .normalize()
  }

  reveal(t: number): void {
    this.visible = t > 0.001
    this.tube.geometry.setDrawRange(0, Math.round(this.rings * t) * ARC_SIDES * 6)
    const direction = this.tangent(t, new Vector3())
    this.at(t, this.head.position).addScaledVector(direction, -this.headSize * 0.4)
    this.head.quaternion.setFromUnitVectors(UP, direction)
  }
}

/* ---------------- 文字 ---------------- */

const SLOT_W = 96
const SLOT_H = 64
const PER_ROW = 10

type Draw = (context: CanvasRenderingContext2D, width: number, height: number) => void

/** 數字圖集：每個不同的字串只畫一次，格子再多也只是一張貼圖。滿了就把這一影格沒用到的格子讓出來。 */
export class LabelAtlas {
  readonly texture: CanvasTexture
  private readonly canvas = document.createElement('canvas')
  private readonly context: CanvasRenderingContext2D
  private readonly slots = new Map<string, { index: number; draw: Draw; used: number }>()
  private readonly rows: number
  private frame = 0

  constructor(capacity: number) {
    this.rows = Math.max(1, Math.ceil(capacity / PER_ROW))
    this.canvas.width = SLOT_W * PER_ROW
    this.canvas.height = SLOT_H * this.rows
    this.context = this.canvas.getContext('2d')!
    this.texture = new CanvasTexture(this.canvas)
    this.texture.colorSpace = SRGBColorSpace
    this.texture.generateMipmaps = false
    this.texture.minFilter = LinearFilter
  }

  /** 字型載入完成後重畫一次，避免停在後備字型。 */
  async settleFonts(): Promise<void> {
    await document.fonts.load('700 40px "JetBrains Mono"', '0123456789')
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height)
    for (const { index, draw } of this.slots.values()) this.render(index, draw)
    this.texture.needsUpdate = true
  }

  /** 每次重擺文字之前呼叫：之後要到的格子，在下一次呼叫之前都不會換字。 */
  begin(): void {
    this.frame++
  }

  /** capacity 要放得下同一影格的所有字串。 */
  slot(id: string, draw: Draw = drawText(id)): number {
    const known = this.slots.get(id)
    if (known) {
      known.used = this.frame
      return known.index
    }
    const index = this.slots.size < this.rows * PER_ROW ? this.slots.size : this.reclaim()
    this.slots.set(id, { index, draw, used: this.frame })
    this.render(index, draw)
    this.texture.needsUpdate = true
    return index
  }

  private reclaim(): number {
    let oldest: [string, { index: number; used: number }] | null = null
    for (const entry of this.slots) if (!oldest || entry[1].used < oldest[1].used) oldest = entry
    this.slots.delete(oldest![0])
    return oldest![1].index
  }

  private render(index: number, draw: Draw): void {
    this.context.save()
    this.context.translate((index % PER_ROW) * SLOT_W, Math.floor(index / PER_ROW) * SLOT_H)
    this.context.beginPath()
    this.context.rect(0, 0, SLOT_W, SLOT_H)
    this.context.clip()
    this.context.clearRect(0, 0, SLOT_W, SLOT_H)
    this.context.fillStyle = '#fff'
    this.context.strokeStyle = '#fff'
    draw(this.context, SLOT_W, SLOT_H)
    this.context.restore()
  }

  uv(index: number): [u0: number, v0: number, u1: number, v1: number] {
    const inset = 0.5
    const x = (index % PER_ROW) * SLOT_W
    const y = Math.floor(index / PER_ROW) * SLOT_H
    const { width, height } = this.canvas
    return [
      (x + inset) / width,
      1 - (y + SLOT_H - inset) / height,
      (x + SLOT_W - inset) / width,
      1 - (y + inset) / height,
    ]
  }
}

function drawText(text: string): Draw {
  return (context, width, height) => {
    let size = 40
    // 畫布讀不到 var()；字形要跟著頁面語言，所以從權杖取字體。
    const script = getComputedStyle(document.documentElement).getPropertyValue('--font-script').trim() || '"Noto Sans SC"'
    const font = () => `700 ${size}px "JetBrains Mono", ui-monospace, ${script}, monospace`
    context.font = font()
    const measured = context.measureText(text).width
    if (measured > width - 6) {
      size = Math.floor((size * (width - 6)) / measured)
      context.font = font()
    }
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(text, width / 2, height / 2 + size * 0.06)
  }
}

/** 狀態的第二種線索：框線樣式，不靠顏色也分得出來。 */
export const MARKS = {
  current: squareMark((context) => {
    context.lineWidth = 7
    context.strokeRect(8, 8, 80, 80)
    context.lineWidth = 2.5
    context.strokeRect(18, 18, 60, 60)
  }),
  source: squareMark((context) => {
    context.lineWidth = 4.5
    context.setLineDash([13, 9])
    context.strokeRect(8, 8, 80, 80)
  }),
  chosen: squareMark((context) => {
    context.lineWidth = 5
    context.strokeRect(8, 8, 80, 80)
    context.beginPath()
    context.moveTo(66, 11)
    context.lineTo(85, 11)
    context.lineTo(85, 30)
    context.fill()
  }),
  invalid: squareMark((context) => {
    context.lineWidth = 4
    context.beginPath()
    context.moveTo(12, 12)
    context.lineTo(84, 84)
    context.moveTo(84, 12)
    context.lineTo(12, 84)
    context.globalAlpha = 0.5
    context.stroke()
  }),
} as const

/** 圓形節點用的同一套線索。 */
export const ROUND_MARKS = {
  current: squareMark((context) => {
    context.lineWidth = 6
    ring(context, 42)
    context.lineWidth = 2.5
    ring(context, 34)
  }),
  source: squareMark((context) => {
    context.lineWidth = 5
    context.setLineDash([13, 9])
    ring(context, 42)
  }),
  chosen: squareMark((context) => {
    context.lineWidth = 6
    ring(context, 42)
  }),
} as const

function ring(context: CanvasRenderingContext2D, radius: number): void {
  context.beginPath()
  context.arc(48, 48, radius, 0, Math.PI * 2)
  context.stroke()
}

function squareMark(draw: (context: CanvasRenderingContext2D) => void): Draw {
  return (context, width, height) => {
    context.scale(width / 96, height / 96)
    draw(context)
  }
}

const CORNERS = [[-1, -1, 0, 1], [1, -1, 2, 1], [1, 1, 2, 3], [-1, 1, 0, 3]] as const

/** 一次繪製全部文字：每影格直接改寫四角座標，適合數百格同時移動。 */
export class LabelField extends Mesh<BufferGeometry, MeshBasicMaterial> {
  readonly atlas: LabelAtlas
  private readonly spots: Float32Array
  private readonly uvs: Float32Array
  private readonly tints: Float32Array
  private used = 0
  private readonly capacity: number

  /** strings 是同一影格最多有幾個不同的字串。 */
  constructor(capacity: number, strings = capacity) {
    const atlas = new LabelAtlas(strings)
    const geometry = new BufferGeometry()
    const material = new MeshBasicMaterial({
      map: atlas.texture,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    })
    super(geometry, material)
    this.atlas = atlas
    this.capacity = capacity
    this.spots = new Float32Array(capacity * 12)
    this.uvs = new Float32Array(capacity * 8)
    this.tints = new Float32Array(capacity * 16)
    geometry.setAttribute('position', new BufferAttribute(this.spots, 3))
    geometry.setAttribute('uv', new BufferAttribute(this.uvs, 2))
    geometry.setAttribute('color', new BufferAttribute(this.tints, 4))
    geometry.setIndex(
      Array.from({ length: capacity }, (_, i) => [0, 1, 2, 0, 2, 3].map((corner) => i * 4 + corner)).flat(),
    )
    this.frustumCulled = false
    this.renderOrder = 5
  }

  begin(): void {
    this.used = 0
    this.atlas.begin()
  }

  /** right、up 為半寬與半高向量，決定字面朝向。 */
  put(slot: number, centre: Vector3, right: Vector3, up: Vector3, color: Color, alpha = 1): void {
    if (this.used >= this.capacity) return
    const quad = this.used++
    const uv = this.atlas.uv(slot)
    CORNERS.forEach(([sx, sy, u, v], corner) => {
      const p = quad * 12 + corner * 3
      this.spots[p] = centre.x + right.x * sx + up.x * sy
      this.spots[p + 1] = centre.y + right.y * sx + up.y * sy
      this.spots[p + 2] = centre.z + right.z * sx + up.z * sy
      const t = quad * 8 + corner * 2
      this.uvs[t] = uv[u]
      this.uvs[t + 1] = uv[v]
      const k = quad * 16 + corner * 4
      this.tints[k] = color.r
      this.tints[k + 1] = color.g
      this.tints[k + 2] = color.b
      this.tints[k + 3] = alpha
    })
  }

  end(): void {
    this.geometry.setDrawRange(0, this.used * 6)
    for (const name of ['position', 'uv', 'color']) this.geometry.getAttribute(name).needsUpdate = true
  }

  dispose(): void {
    this.atlas.texture.dispose()
  }
}

/* ---------------- 光 ---------------- */

export interface Rig {
  key: DirectionalLight
  paint(theme: StageTheme): void
}

/** 暖主光＋冷背光；span 是陰影要涵蓋的範圍（世界單位）。 */
export function lightRig(scene: Scene, span: number, shadowSize = 1024): Rig {
  const sky = new HemisphereLight()
  const key = new DirectionalLight()
  const rim = new DirectionalLight()
  key.position.set(-0.55 * span, 1.5 * span, 0.75 * span)
  rim.position.set(0.9 * span, 0.35 * span, -0.8 * span)
  key.castShadow = true
  key.shadow.mapSize.set(shadowSize, shadowSize)
  Object.assign(key.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.05 * span, far: 4 * span })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = span * 0.004
  key.shadow.bias = -0.0008
  key.shadow.radius = 3
  scene.add(sky, key, key.target, rim)
  return {
    key,
    paint(theme) {
      sky.color.set(theme.dark ? 0xfff1dc : 0xffffff)
      sky.groundColor.copy(theme.canvas).lerp(theme.accent, theme.dark ? 0.4 : 0.24)
      sky.intensity = theme.dark ? 0.45 : 0.95
      key.color.set(0xffe4bd)
      key.intensity = theme.dark ? 2.5 : 2.1
      rim.color.copy(theme.accent).lerp(new Color(0xcfe0ff), 0.55)
      rim.intensity = theme.dark ? 2.6 : 0.9
    },
  }
}

export function disposeTree(root: Object3D): void {
  root.traverse((node) => {
    const mesh = node as Partial<Mesh>
    mesh.geometry?.dispose()
    if (mesh.material) for (const material of [mesh.material].flat()) material.dispose()
    if (node instanceof LabelField) node.dispose()
    if (node instanceof DirectionalLight) node.dispose()
    if ('isInstancedMesh' in node) (node as unknown as { dispose(): void }).dispose()
  })
}
