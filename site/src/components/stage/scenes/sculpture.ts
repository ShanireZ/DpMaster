import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Vector3,
} from 'three'
import type { BufferGeometry } from 'three'
import { Craft } from '../craft.ts'
import type { Finish } from '../craft.ts'
import { approach, clamp, disposeTree, lightRig } from '../kit.ts'
import type { Spot, StageContext, StageScene, StageTheme } from '../kit.ts'

/** 一件可以轉動的雕塑：場景只描述自己的零件與姿勢，相機、光、陰影與拖曳都在這裡。 */
export interface Sculpture<P> {
  group: Group
  /** 依畫面長寬比擺放，回傳要完整入鏡的範圍（世界單位）。 */
  frame(aspect: number): { width: number; height: number; y: number }
  /** 演完時每個零件外框的角點（group 座標）；配合 room 使用，鏡頭依實際大小取景。 */
  bounds?(): readonly Vector3[]
  update?(props: P): void
  pose(delta: number, seconds: number): boolean
  paint(theme: StageTheme): void
  pick?(x: number, y: number, camera: PerspectiveCamera, size: { width: number; height: number }): number | null
  hover?(id: number | null): void
  spot?(id: number, camera: PerspectiveCamera): Spot
  /** 有東西被選中時停住擺動，讀的時候畫面不漂。 */
  held?(): boolean
  dispose?(): void
}

export interface SculptureOptions {
  /** 相機俯角（弧度）。 */
  pitch?: number
  yaw?: number
  turnLimit?: number
  /** 閒置時的緩慢擺動幅度；0 表示不動。 */
  sway?: number
  floor?: number | null
  /** 四邊留給文字的空間（CSS 像素）：上、右、下、左。給了它就不看 frame。 */
  room?: readonly [number, number, number, number]
  /** 陰影範圍（世界單位）。 */
  span?: number
}

const FOV = 24

/** 離指標最近、且落在自己半徑內的零件；座標與半徑都是場景內的單位。 */
export function nearest(
  spots: readonly { id: number; at: Vector3 }[],
  reach: number,
  group: Group,
  camera: PerspectiveCamera,
  x: number,
  y: number,
): number | null {
  let best: number | null = null
  let closest = Infinity
  for (const { id, at } of spots) {
    group.localToWorld(PROBE.copy(at))
    RIM.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(reach).add(PROBE).project(camera)
    PROBE.project(camera)
    const radius = Math.hypot((RIM.x - PROBE.x) * camera.aspect, RIM.y - PROBE.y)
    const away = Math.hypot((PROBE.x - x) * camera.aspect, PROBE.y - y)
    if (away <= radius && away < closest) {
      best = id
      closest = away
    }
  }
  return best
}

const PROBE = new Vector3()
const RIM = new Vector3()

export function sculptureScene<P>(
  context: StageContext,
  sculpture: Sculpture<P>,
  { pitch = 0.3, yaw = 0, turnLimit = 0.9, sway = 0, floor = 0, span = 6, room }: SculptureOptions = {},
): StageScene<P> {
  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 200)
  const pivot = new Group()
  pivot.add(sculpture.group)
  scene.add(pivot)
  const rig = lightRig(scene, span)
  if (floor !== null) {
    const shadow = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.26, depthWrite: false }))
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = floor
    shadow.receiveShadow = true
    scene.add(shadow)
  }

  let aspect = 1
  const size = { width: 1, height: 1 }
  let clock = 0
  let turned = 0
  let goal = 0
  const target = new Vector3()

  /**
   * 相機方向固定，求剛好裝下所有角點的距離與平移。對每個角點 p（相機座標），
   * 條件是 |p.x − cx| ≤ t·(D − p.z)，所以 D 與 cx 都有閉式解，直向同理。
   */
  function fit(points: readonly Vector3[], [top, right, bottom, left]: NonNullable<SculptureOptions['room']>): void {
    const half = Math.tan((FOV * Math.PI) / 360)
    // 邊距最多吃掉畫面的一半，窄螢幕上圖仍是主角。
    const ease = (a: number, b: number, whole: number) => Math.min(1, (whole * 0.5) / (a + b || 1))
    const across = ease(left, right, size.width)
    const down = ease(top, bottom, size.height)
    const tx = half * aspect * (1 - ((left + right) * across) / size.width)
    const ty = half * (1 - ((top + bottom) * down) / size.height)
    const [sin, cos] = [Math.sin(pitch), Math.cos(pitch)]
    const [turnSin, turnCos] = [Math.sin(pivot.rotation.y), Math.cos(pivot.rotation.y)]
    // 兩側邊距不等時，畫面裡可用的範圍偏向空的那一邊。
    const lx = (half * aspect * (left - right) * across) / size.width
    const ly = (half * (bottom - top) * down) / size.height
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const { x, y, z } of points) {
      const px = x * turnCos + z * turnSin
      const deep = z * turnCos - x * turnSin
      const py = y * cos - deep * sin
      const pz = y * sin + deep * cos
      x0 = Math.min(x0, px - (tx - lx) * pz)
      x1 = Math.max(x1, px + (tx + lx) * pz)
      y0 = Math.min(y0, py - (ty - ly) * pz)
      y1 = Math.max(y1, py + (ty + ly) * pz)
    }
    const distance = Math.max((x1 - x0) / (2 * tx), (y1 - y0) / (2 * ty))
    const cx = (x0 + x1) / 2 - lx * distance
    const cy = (y0 + y1) / 2 - ly * distance
    target.set(cx, cy * cos, -cy * sin)
    camera.position.set(cx, target.y + sin * distance, target.z + cos * distance)
    camera.near = distance / 20
    camera.far = distance * 4
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  function aim(): void {
    const points = room && sculpture.bounds?.()
    if (room && points) {
      fit(points, room)
      return
    }
    const { width, height, y } = sculpture.frame(aspect)
    const half = Math.tan((FOV * Math.PI) / 360)
    const distance = Math.max(height / 2 / half, width / 2 / (half * aspect))
    target.set(0, y, 0)
    camera.position.set(0, y + Math.sin(pitch) * distance, Math.cos(pitch) * distance)
    camera.near = distance / 20
    camera.far = distance * 4
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  return {
    scene,
    camera,
    update(props) {
      sculpture.update?.(props)
      aim()
    },
    resize(width, height) {
      aspect = width / height
      Object.assign(size, { width, height })
      camera.aspect = aspect
      aim()
    },
    tick(delta) {
      const held = sculpture.held?.() ?? false
      if (!held) clock += delta
      const idle = sway > 0 && context.idle()
      turned = context.reduced() ? goal : approach(turned, goal, delta, 10)
      const angle = yaw + turned + (idle ? Math.sin(clock * 0.42) * sway : 0)
      if (angle !== pivot.rotation.y) {
        pivot.rotation.y = angle
        if (room) aim()
      }
      const moving = sculpture.pose(context.reduced() ? 1e3 : delta, clock)
      if (moving || turned !== goal) return true
      return idle && !held && 'idle'
    },
    paint(theme) {
      rig.paint(theme)
      sculpture.paint(theme)
    },
    turn(pixels) {
      goal = clamp(goal + pixels * 0.008, -turnLimit, turnLimit)
    },
    recenter() {
      goal = 0
    },
    ...(sculpture.pick ? { pick: (x: number, y: number) => sculpture.pick!(x, y, camera, size) } : {}),
    hover: sculpture.hover?.bind(sculpture),
    ...(sculpture.spot ? { spot: (id: number) => sculpture.spot!(id, camera) } : {}),
    dispose() {
      sculpture.dispose?.()
      disposeTree(scene)
    },
  }
}

/** 一群同形零件：各自朝自己的位置、大小與顏色靠近，合成一次繪製。 */
export class Swarm extends InstancedMesh<BufferGeometry, Craft> {
  private readonly parts: { at: Vector3; goal: Vector3; size: number; sizeGoal: number; hue: Color; hueGoal: Color; wait: number; fresh: boolean }[]
  private readonly rate: number

  constructor(geometry: BufferGeometry, capacity: number, rate = 8, finish: Finish = 'paper') {
    super(geometry, new Craft(finish), capacity)
    this.rate = rate
    this.parts = Array.from({ length: capacity }, () => ({
      at: new Vector3(), goal: new Vector3(), size: 0, sizeGoal: 0, hue: new Color(), hueGoal: new Color(), wait: 0, fresh: true,
    }))
    this.castShadow = true
    this.receiveShadow = true
    this.frustumCulled = false
    for (let i = 0; i < capacity; i++) this.setColorAt(i, new Color())
  }

  set(i: number, x: number, y: number, z: number, size = 1, wait = 0): void {
    const part = this.parts[i]
    part.goal.set(x, y, z)
    part.sizeGoal = size
    part.wait = wait
    if (part.fresh) part.at.copy(part.goal)
    part.fresh = false
  }

  /** 直接就位，不演過程。 */
  jump(i: number): void {
    const part = this.parts[i]
    part.at.copy(part.goal)
    part.size = part.sizeGoal
    part.hue.copy(part.hueGoal)
  }

  tint(i: number, color: Color): void {
    this.parts[i].hueGoal.copy(color)
  }

  where(i: number): Vector3 {
    return this.parts[i].at
  }

  step(delta: number): boolean {
    let moving = false
    const pull = 1 - Math.exp(-this.rate * delta)
    this.parts.forEach((part, i) => {
      if (part.wait > 0) {
        part.wait -= delta
        moving = true
      } else if (part.at.distanceToSquared(part.goal) > 1e-6) {
        part.at.lerp(part.goal, pull)
        moving = true
      } else part.at.copy(part.goal)
      if (Math.abs(part.size - part.sizeGoal) > 1e-3) {
        part.size += (part.sizeGoal - part.size) * pull
        moving = true
      } else part.size = part.sizeGoal
      const { hue, hueGoal } = part
      if (Math.abs(hue.r - hueGoal.r) + Math.abs(hue.g - hueGoal.g) + Math.abs(hue.b - hueGoal.b) > 0.004) {
        hue.lerp(hueGoal, pull)
        moving = true
      } else hue.copy(hueGoal)
      MATRIX.makeScale(part.size, part.size, part.size).setPosition(part.at)
      this.setMatrixAt(i, MATRIX)
      this.setColorAt(i, hue)
    })
    this.instanceMatrix.needsUpdate = true
    if (this.instanceColor) this.instanceColor.needsUpdate = true
    return moving
  }
}

const MATRIX = new Matrix4()
