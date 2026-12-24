import { BufferAttribute, BufferGeometry, CubicBezierCurve3, Group, Mesh, Vector3 } from 'three'
import type { Craft } from '../craft.ts'
import { grade } from '../craft.ts'
import { seeded } from '../heroModels.ts'
import { facet, lerp, loft } from '../kit.ts'

/* ---------------- 枝幹 ---------------- */

const UP = new Vector3(0, 1, 0)
const AXIS = new Vector3()
const SIDE = new Vector3()
const LIFT = new Vector3()
const POINT = new Vector3()

export interface LimbShape {
  /** 三次曲線的四個控制點。 */
  path: readonly [Vector3, Vector3, Vector3, Vector3]
  /** 起點與終點的粗細。 */
  from: number
  to: number
}

/**
 * 一段樹枝：粗細漸收、截面不圓、表面有稜。頂點由 lay() 重算，
 * 所以同一根枝條可以長出來、彎曲，也可以整段改掛到別的節點。
 */
export class Limb extends Mesh<BufferGeometry, Craft> {
  private readonly segments: number
  private readonly sides: number
  /** 每個截面、每一面的凹凸；固定不變，枝條移動時樹皮才不會流動。 */
  private readonly ridge: number[][]
  private readonly rings: Vector3[][]
  private readonly curve = new CubicBezierCurve3()

  constructor(material: Craft, seed: number, { segments = 9, sides = 7, rough = 0.3 }: { segments?: number; sides?: number; rough?: number } = {}) {
    super(new BufferGeometry(), material)
    this.segments = segments
    this.sides = sides
    const random = seeded(seed + 3)
    // 稜線順著枝條走：同一面在相鄰截面的起伏大致相同，只再加一點變化。
    const spine = Array.from({ length: sides }, () => (random() - 0.5) * rough)
    this.ridge = Array.from({ length: segments + 1 }, () => spine.map((value) => 1 + value + (random() - 0.5) * rough * 0.7))
    this.rings = this.ridge.map((ring) => ring.map(() => new Vector3()))
    this.geometry.setAttribute('position', new BufferAttribute(new Float32Array((segments * sides * 2 + sides * 2) * 9), 3))
    this.castShadow = true
    this.receiveShadow = true
    this.frustumCulled = false
    // 樹皮紋理與摺線取自一根直的標準枝條。
    this.lay({ path: [new Vector3(), new Vector3(0, 0.5, 0), new Vector3(0, 1, 0), new Vector3(0, 1.5, 0)], from: 0.2, to: 0.14 })
    grade(this.geometry, seed)
    const random2 = seeded(seed + 17)
    const tones = new Float32Array(this.geometry.getAttribute('position').count * 3)
    for (let face = 0; face < tones.length / 9; face++) tones.fill(1 - 0.24 * random2(), face * 9, face * 9 + 9)
    this.geometry.setAttribute('color', new BufferAttribute(tones, 3))
  }

  /** grown 在 0..1 之間：從起點往外長，尖端一路收細。 */
  lay({ path, from, to }: LimbShape, grown = 1): void {
    this.visible = grown > 0.004
    if (!this.visible) return
    const { curve, segments, sides } = this
    curve.v0.copy(path[0])
    curve.v1.copy(path[1])
    curve.v2.copy(path[2])
    curve.v3.copy(path[3])
    SIDE.set(0, 0, 0)
    this.rings.forEach((ring, i) => {
      const along = i / segments
      const t = along * grown
      curve.getPoint(t, POINT)
      curve.getTangent(Math.min(t, 0.999), AXIS)
      if (i === 0) SIDE.crossVectors(Math.abs(AXIS.y) > 0.9 ? LIFT.set(0, 0, 1) : UP, AXIS).normalize()
      else SIDE.addScaledVector(AXIS, -SIDE.dot(AXIS)).normalize()
      LIFT.crossVectors(AXIS, SIDE)
      const tip = grown >= 1 ? 1 : lerp(1, 0.12, along ** 3)
      const radius = lerp(from, to, t ** 0.8) * tip
      ring.forEach((corner, s) => {
        const angle = (s / sides) * Math.PI * 2 + i * 0.16
        const wide = radius * this.ridge[i][s]
        corner.copy(POINT).addScaledVector(SIDE, Math.cos(angle) * wide).addScaledVector(LIFT, Math.sin(angle) * wide)
      })
    })
    const position = this.geometry.getAttribute('position') as BufferAttribute
    let at = 0
    const put = (corner: Vector3) => position.setXYZ(at++, corner.x, corner.y, corner.z)
    for (let i = 0; i < segments; i++) {
      for (let s = 0; s < sides; s++) {
        const next = (s + 1) % sides
        const [a, b, c, d] = [this.rings[i][s], this.rings[i][next], this.rings[i + 1][next], this.rings[i + 1][s]]
        // 對角線交錯，刻面才像摺出來的，而不是一格一格。
        if ((i + s) % 2 === 0) for (const corner of [a, b, c, a, c, d]) put(corner)
        else for (const corner of [a, b, d, b, c, d]) put(corner)
      }
    }
    for (const [ring, flip] of [[this.rings[0], true], [this.rings[segments], false]] as const) {
      POINT.set(0, 0, 0)
      for (const corner of ring) POINT.add(corner)
      POINT.divideScalar(sides)
      for (let s = 0; s < sides; s++) {
        const next = ring[(s + 1) % sides]
        put(POINT)
        put(flip ? next : ring[s])
        put(flip ? ring[s] : next)
      }
    }
    position.needsUpdate = true
    this.geometry.boundingBox = null
    this.geometry.boundingSphere = null
  }
}

/** 枝條上某一點，供小枝接上去。 */
export const along = ({ path }: LimbShape, t: number): Vector3 => new CubicBezierCurve3(...path).getPoint(t)

/** 兩個節點之間自然的一段枝：先順著父枝往外，再垂向子節點。 */
export function bough(a: Vector3, b: Vector3, from: number, to: number, sag = 0.28): LimbShape {
  const reach = b.clone().sub(a)
  const drop = Math.abs(reach.y)
  return {
    path: [
      a.clone(),
      new Vector3(a.x + reach.x * 0.42, a.y + reach.y * 0.08 + sag * 0.4, a.z + reach.z * 0.42),
      new Vector3(a.x + reach.x * 0.96, a.y + reach.y * 0.42 + sag * 0.3, a.z + reach.z * 0.9),
      b.clone(),
    ].map((point) => (drop < 1e-4 ? point.setY(point.y + sag * 0.2) : point)) as [Vector3, Vector3, Vector3, Vector3],
    from,
    to,
  }
}

/* ---------------- 底座與接頭 ---------------- */

/** 套在枝頭的黃銅箍：上下各一道翻邊。 */
export const collarGeometry = (radius: number, height: number, seed = 1): BufferGeometry =>
  facet(loft([
    [-height / 2, radius * 0.92, radius * 0.92],
    [-height * 0.36, radius * 1.12, radius * 1.12],
    [-height * 0.16, radius * 1.12, radius * 1.12],
    [-height * 0.08, radius * 0.98, radius * 0.98],
    [height * 0.14, radius * 0.98, radius * 0.98],
    [height * 0.22, radius * 1.18, radius * 1.18],
    [height / 2, radius * 1.18, radius * 1.18],
  ], 10), seed, 0, 0.08)

/** 有厚度的碗：外壁收腰、口沿翻邊、內壁下凹。半徑 1，口沿在 y=0。 */
export const bowlGeometry = (radius: number, seed: number, sides = 9): BufferGeometry =>
  facet(loft([
    [-0.72 * radius, radius * 0.2, radius * 0.2],
    [-0.62 * radius, radius * 0.42, radius * 0.42],
    [-0.34 * radius, radius * 0.8, radius * 0.8],
    [-0.04 * radius, radius * 0.98, radius * 0.98],
    [0, radius * 0.86, radius * 0.86],
    [-0.24 * radius, radius * 0.7, radius * 0.7],
    [-0.36 * radius, radius * 0.34, radius * 0.34],
  ], sides), seed, radius * 0.035, 0.24)

/** 碗口的銅圈。 */
export const rimGeometry = (radius: number, thick: number, sides = 9): BufferGeometry =>
  facet(loft([
    [-thick, radius * 0.99, radius * 0.99],
    [-thick * 0.8, radius * 1.06, radius * 1.06],
    [thick * 0.5, radius * 1.07, radius * 1.07],
    [thick * 0.8, radius * 1.0, radius * 1.0],
    [thick * 0.5, radius * 0.88, radius * 0.88],
    [-thick, radius * 0.86, radius * 0.86],
  ], sides), 3, 0, 0.06)

/** 圓形石座：銅腳圈、一圈切石、銅箍與微凸的頂面；頂面約在 y=0.5。 */
export function masonry(stone: Craft, inner: Craft, brass: Craft, radius: number, blocks = 14): Group {
  const group = new Group()
  const add = (geometry: BufferGeometry, material: Craft) => {
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  const ring = (y: number, high: number, r: number, out: number) =>
    facet(loft([[y, r, r], [y + high * 0.3, r + out, r + out], [y + high * 0.7, r + out, r + out], [y + high, r, r], [y + high, r - 0.12, r - 0.12]], 40), 3, 0, 0.06)
  add(ring(0, 0.12, radius, 0.05), brass)
  add(facet(loft([[0.1, radius * 0.9, radius * 0.9], [0.32, radius * 0.9, radius * 0.9]], 32), 2, 0, 0.1), inner)
  // 一圈扇形切石，石縫一樣寬。
  const step = (Math.PI * 2) / blocks
  for (let i = 0; i < blocks; i++) {
    const [from, to] = [i * step + 0.022, (i + 1) * step - 0.022]
    const corner = (angle: number, r: number, y: number) => [Math.cos(angle) * r, y, Math.sin(angle) * r]
    const [low, high, r, rim] = [0.12, 0.38, radius * 0.97, radius * 0.74]
    const middle = (from + to) / 2
    const points: number[] = []
    const quad = (a: number[], b: number[], c: number[], d: number[]) => points.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (const [start, end] of [[from, middle], [middle, to]]) {
      quad(corner(start, r, low), corner(start, r, high - 0.05), corner(end, r, high - 0.05), corner(end, r, low))
      quad(corner(start, r, high - 0.05), corner(start, r - 0.06, high), corner(end, r - 0.06, high), corner(end, r, high - 0.05))
      quad(corner(start, r - 0.06, high), corner(start, rim, high), corner(end, rim, high), corner(end, r - 0.06, high))
    }
    quad(corner(from, rim, low), corner(from, rim, high), corner(from, r - 0.06, high), corner(from, r, low))
    quad(corner(to, r, low), corner(to, r - 0.06, high), corner(to, rim, high), corner(to, rim, low))
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
    add(facet(geometry, i + 5, 0, 0.3), stone)
  }
  add(ring(0.34, 0.1, radius * 0.74, 0.025), brass)
  add(facet(loft([[0.36, radius * 0.71, radius * 0.71], [0.42, radius * 0.7, radius * 0.7], [0.5, radius * 0.5, radius * 0.5], [0.53, radius * 0.24, radius * 0.24]], 18), 9, 0, 0.2), inner)
  return group
}

/** 從樹幹底部抓向岩座的根。 */
export function roots(material: Craft, count: number, height: number, reach: number, thick: number, seed: number): Limb[] {
  const random = seeded(seed + 51)
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + random() * 0.5
    const far = reach * (0.75 + random() * 0.45)
    const x = Math.cos(angle)
    const z = Math.sin(angle) * 0.86
    const limb = new Limb(material, seed + i * 7, { segments: 7, sides: 6, rough: 0.4 })
    limb.lay({
      path: [
        new Vector3(x * thick * 0.5, height, z * thick * 0.5),
        new Vector3(x * far * 0.34, height * 0.62, z * far * 0.34),
        new Vector3(x * far * 0.68, height * 0.42, z * far * 0.68),
        new Vector3(x * far, height * 0.12, z * far),
      ],
      from: thick * (0.7 + random() * 0.3),
      to: thick * 0.16,
    })
    return limb
  })
}
