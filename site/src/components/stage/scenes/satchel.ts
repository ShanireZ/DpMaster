import { BoxGeometry, CatmullRomCurve3, CylinderGeometry, Group, InstancedMesh, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three'
import type { Object3D } from 'three'
import type { Craft } from '../craft.ts'
import { facet, loft, tileGeometry } from '../kit.ts'
import { collarGeometry } from './flora.ts'
import { Stem } from './hero.ts'
import type { Smith } from './joinery.ts'

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z)
const ONE = new Vector3(1, 1, 1)

export interface SatchelTones {
  cloth: Craft
  side: Craft
  leather: Craft
  dark: Craft
  roll: Craft
}

/** 沿折線縫一排線腳。 */
function stitches(thread: Craft, points: Vector3[], gap = 0.13): InstancedMesh {
  const spots: { at: Vector3; dir: Vector3 }[] = []
  for (let i = 0; i + 1 < points.length; i++) {
    const dir = points[i + 1].clone().sub(points[i])
    const length = dir.length()
    dir.normalize()
    const count = Math.max(1, Math.round(length / gap))
    for (let k = 0; k < count; k++) spots.push({ at: points[i].clone().addScaledVector(dir, ((k + 0.5) / count) * length), dir })
  }
  const mesh = new InstancedMesh(facet(new BoxGeometry(0.034, gap * 0.56, 0.026), 2), thread, spots.length)
  const turned = new Quaternion()
  const matrix4 = new Matrix4()
  spots.forEach(({ at, dir }, i) => mesh.setMatrixAt(i, matrix4.compose(at, turned.setFromUnitVectors(v(0, 1), dir), ONE)))
  return mesh
}

/** 方形扣環：四邊各一段圓角銅條，中間一根扣針。 */
function buckle(p: Smith, brass: Craft, width: number, height: number): Group {
  const group = new Group()
  const bar = (w: number, h: number, x: number, y: number) => {
    const mesh = p.carve(facet(tileGeometry(w, 0.09, h, 0.025), 3, 0, 0.05), brass)
    mesh.rotation.x = Math.PI / 2
    mesh.position.set(x, y, 0)
    group.add(mesh)
  }
  bar(width, 0.075, 0, height / 2)
  bar(width, 0.075, 0, -height / 2)
  bar(0.075, height, width / 2, 0)
  bar(0.075, height, -width / 2, 0)
  bar(0.05, height * 0.9, 0, 0)
  return group
}

/** 旅行背包；open(0..1) 掀開蓋子，flutter 是蓋布的微動。 */
export function satchel(p: Smith, { cloth, side, leather, dark, roll }: SatchelTones): { bag: Group; open: (t: number, flutter?: number) => void } {
  const bag = new Group()
  const brass = p.brass()
  const add = <T extends Object3D>(mesh: T, x: number, y: number, z: number, parent: Group = bag): T => {
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const quarter = Math.PI / 4
  // 袋身：底部一圈皮、中段飽滿、袋口收束。
  add(p.carve(facet(loft([[0, 1.36, 1.0], [0.1, 1.5, 1.12], [0.42, 1.56, 1.17]], 12, Math.PI / 12), 5, 0.04, 0.2), leather), 0, 0, 0)
  add(p.carve(facet(loft([[0.4, 1.53, 1.14], [0.95, 1.6, 1.2], [1.5, 1.58, 1.16], [2.0, 1.46, 1.04], [2.34, 1.3, 0.92], [2.52, 1.36, 0.97], [2.55, 1.24, 0.86], [2.2, 1.14, 0.78]], 12, Math.PI / 12), 6, 0.1, 0.26), cloth), 0, 0, 0)
  add(p.carve(facet(loft([[2.18, 1.16, 0.8], [2.24, 1.16, 0.8]], 12, Math.PI / 12), 7), dark), 0, 0, 0)
  for (const x of [-1, 1]) {
    add(p.carve(facet(loft([[0, 0.3, 0.62], [0.12, 0.4, 0.74], [0.6, 0.41, 0.75], [0.95, 0.36, 0.68]], 8), 18 + x, 0.05, 0.26), side), x * 1.4, 0.2, 0)
    add(p.carve(facet(loft([[0.9, 0.38, 0.71], [1.0, 0.44, 0.77], [1.18, 0.4, 0.72], [1.24, 0.24, 0.5]], 8), 28 + x, 0.03, 0.2), cloth), x * 1.4, 0.2, 0)
    add(p.carve(facet(tileGeometry(0.12, 0.5, 0.05, 0.015), 9), leather), x * 1.83, 1.12, 0.1)
    add(p.carve(facet(new CylinderGeometry(0.06, 0.06, 0.05, 8).rotateZ(Math.PI / 2), 4), brass), x * 1.86, 0.98, 0.1)
  }
  // 前袋：袋身、袋蓋、滾邊線與一顆銅扣。
  add(p.carve(facet(loft([[0, 1.02, 0.3], [0.1, 1.14, 0.42], [0.5, 1.16, 0.44], [0.86, 1.04, 0.32]], 4, quarter), 12, 0.03, 0.26), side), 0, 0.24, 0.98)
  add(p.carve(facet(new BoxGeometry(1.72, 0.34, 0.66, 5, 2, 1), 13, 0.05, 0.24), cloth), 0, 1.06, 1.02)
  add(stitches(leather, [v(-0.78, 0.94, 0), v(0.78, 0.94, 0)]), 0, 0, 1.375)
  add(p.carve(facet(tileGeometry(0.2, 0.05, 0.36, 0.02).rotateX(Math.PI / 2), 9), leather), 0, 0.92, 1.38)
  add(p.carve(facet(new CylinderGeometry(0.075, 0.09, 0.06, 10).rotateX(Math.PI / 2), 4), brass), 0, 0.84, 1.42)
  // 袋身正面兩條壓帶與銅扣：掀蓋打開後仍看得到做工。
  for (const x of [-0.72, 0.72]) {
    const web = p.carve(facet(new BoxGeometry(0.2, 1.05, 0.05, 1, 4, 1), 24, 0.012), leather)
    web.rotation.x = -0.1
    add(web, x, 1.82, 1.13)
    const clasp = buckle(p, brass, 0.32, 0.24)
    clasp.rotation.x = -0.1
    add(clasp, x, 1.66, 1.2)
  }
  // 背帶與提把
  for (const x of [-0.62, 0.62]) {
    const strap = new CatmullRomCurve3([v(x, 2.4, -0.82), v(x * 1.1, 2.2, -1.3), v(x * 1.25, 1.2, -1.42), v(x * 1.3, 0.35, -1.1), v(x * 1.2, 0.1, -0.86)])
    bag.add(new Stem(strap, 0.13, side, 11, 4, 7))
  }
  add(p.carve(facet(new TorusGeometry(0.34, 0.075, 6, 12, Math.PI), 10), leather), 0, 2.56, -0.7)
  for (const x of [-0.34, 0.34]) add(p.carve(collarGeometry(0.1, 0.12), brass), x, 2.58, -0.7)
  // 捲起的睡墊綁在底下，輪廓才像真的要遠行。
  add(p.carve(facet(new CylinderGeometry(0.34, 0.34, 2.5, 11, 3).rotateZ(Math.PI / 2), 15, 0.05, 0.26), roll), 0, 0.36, -1.42)
  // 掀蓋：以後緣為軸，中段再折一次，打開時是翻過去而不是立著。
  const lid = new Group()
  lid.position.set(0, 2.52, -0.84)
  add(p.carve(facet(new BoxGeometry(2.62, 0.17, 1.0, 6, 1, 3), 14, 0.09, 0.24), cloth), 0, 0.09, 0.48, lid)
  const flap = new Group()
  flap.position.set(0, 0.09, 0.96)
  add(p.carve(facet(new BoxGeometry(2.6, 0.17, 1.0, 6, 1, 3), 16, 0.09, 0.24), cloth), 0, 0, 0.48, flap)
  const drop = new Group()
  drop.position.set(0, 0, 0.96)
  add(p.carve(facet(new BoxGeometry(2.54, 0.92, 0.15, 6, 3, 1), 17, 0.08, 0.26), cloth), 0, -0.4, 0.02, drop)
  add(stitches(leather, [v(-1.16, -0.1, 0), v(-1.16, -0.76, 0), v(1.16, -0.76, 0), v(1.16, -0.1, 0)]), 0, 0, 0.125, drop)
  for (const x of [-0.66, 0.66]) {
    add(p.carve(facet(new BoxGeometry(0.24, 1.3, 0.06, 1, 4, 1), 26, 0.02), leather), x, -0.52, 0.14, drop)
    add(p.carve(facet(new BoxGeometry(0.24, 0.07, 0.94, 1, 1, 3), 27, 0.02), leather), x, 0.1, 0.5, flap)
    add(buckle(p, brass, 0.36, 0.3), x, -0.62, 0.2, drop)
    for (const y of [-0.86, -0.98, -1.1]) add(p.carve(facet(new CylinderGeometry(0.022, 0.022, 0.02, 6).rotateX(Math.PI / 2), 5), dark), x, y, 0.178, drop)
  }
  flap.add(drop)
  lid.add(flap)
  bag.add(lid)
  return {
    bag,
    open(t, flutter = 0) {
      lid.rotation.x = -t * 1.3
      flap.rotation.x = -t * (1.3 - flutter)
      drop.rotation.x = t * 2.3
    },
  }
}
