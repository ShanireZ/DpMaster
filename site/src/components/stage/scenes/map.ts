import { CurvePath, Group, LineCurve3, Mesh, SphereGeometry, Vector3 } from 'three'
import type { Craft } from '../craft.ts'
import { bump, medal, stained } from '../diagrams/parts.ts'
import { carve, disposeTree, facet, LabelField, tileGeometry } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import type { PropSceneProps } from '../stageTypes.ts'
import { HeroPalette, Stem } from './hero.ts'
import { brassFrame, feet, pedestal } from './joinery.ts'
import { Halo } from './pieces.ts'
import { nearest, sculptureScene } from './sculpture.ts'

const SPAN = 7
const UNIT = 0.62
const POST = 0.55
const RADIUS = 0.42

/** 沿著街道走：先橫再縱，長度正好是曼哈頓距離。 */
export function street(p: HeroPalette, a: Vector3, b: Vector3, material: Craft, thick: number, seed: number): { group: Group; grow(t: number): void } {
  const group = new Group()
  const way = new CurvePath<Vector3>()
  const corner = new Vector3(b.x, a.y, a.z)
  if (a.distanceTo(corner) > 0.01) way.add(new LineCurve3(a, corner))
  if (corner.distanceTo(b) > 0.01) way.add(new LineCurve3(corner, b))
  if (way.curves.length === 0) return { group, grow() {} }
  const line = new Stem(way, thick, material, 36, 8, seed)
  group.add(line)
  if (way.curves.length > 1) {
    const joint = p.carve(facet(new SphereGeometry(thick * 1.5, 8, 6), seed, 0, 0.2), p.brass())
    joint.position.copy(corner)
    group.add(joint)
  }
  return {
    group,
    grow(t) {
      group.visible = t > 0
      line.grow(t)
    },
  }
}

/** 8×8 街區：每個點一根石座，走過的亮起來，路沿著街道鋪過去。 */
const createMapScene: SceneFactory<PropSceneProps<'map'>> = (context) => {
  const p = new HeroPalette()
  let theme: StageTheme
  const tones = { home: stained(p, 'current', 'paper', 0.15), walked: stained(p, 'chosen', 'paper', 0.15), waiting: p.pale(), next: stained(p, 'source', 'paper', 0.15) }
  const roads = { walked: stained(p, 'chosen'), better: stained(p, 'current'), worse: p.shade('stone') }
  const group = new Group()
  const wide = (SPAN + 1.6) * UNIT
  const legs = feet(p, wide - 0.4, wide - 0.4, 0.36)
  legs.position.y = -0.36
  group.add(p.carve(facet(tileGeometry(wide, 0.24, wide, 0.04), 7, 0, 0.18), p.soft('stone')), brassFrame(p, wide, wide, 0.3), legs)
  // 街道是刻在石板上的淺銅線。
  const brass = p.brass()
  for (let i = 0; i <= SPAN; i++) for (const across of [true, false]) {
    const mark = carve(facet(tileGeometry(across ? SPAN * UNIT : 0.035, 0.03, across ? 0.035 : SPAN * UNIT, 0.004), i), brass)
    mark.position.set(across ? 0 : (i - SPAN / 2) * UNIT, 0.125, across ? (i - SPAN / 2) * UNIT : 0)
    group.add(mark)
  }
  const stands = new Group()
  const lanes = new Group()
  const labels = new LabelField(8, undefined, 12)
  void labels.atlas.settleFonts().then(context.invalidate)
  const halo = new Halo(RADIUS + 0.1, false)
  group.add(stands, lanes, labels, halo)

  let props: PropSceneProps<'map'> | null = null
  let shape = ''
  let faces: { face: Group; at: Vector3 }[] = []
  let active: { grow(t: number): void } | null = null
  let u = 1
  let wiring = ''

  const spot = (i: number, y = 0.18) => {
    const { points } = props!.prop
    // 兩個點疊在一起時往旁邊讓。
    const twin = points.slice(0, i).filter(({ x, y: high }) => x === points[i].x && high === points[i].y).length
    return new Vector3((points[i].x - SPAN / 2) * UNIT + twin * 0.3, y, (SPAN / 2 - points[i].y) * UNIT - twin * 0.2)
  }

  function sync(): void {
    if (!props) return
    const { points, route, next } = props.prop
    const plan = JSON.stringify(points)
    if (plan !== shape) {
      shape = plan
      wiring = ''
      disposeTree(stands)
      stands.clear()
      faces = points.map((_, i) => {
        const base = pedestal(p, p.soft('stone'), POST, 0.26, i + 3)
        base.position.copy(spot(i, 0.12))
        const face = medal(p, RADIUS, tones.waiting)
        face.position.copy(spot(i, 0.12 + POST + RADIUS * 0.9))
        stands.add(base, face)
        return { face, at: face.position }
      })
    }
    faces.forEach(({ face }, i) => {
      (face.children[0] as Mesh).material = i === route.at(-1) ? tones.home : route.includes(i) ? tones.walked : next?.to === i ? tones.next : tones.waiting
    })
    const path = JSON.stringify([route, next])
    if (path === wiring) return
    wiring = path
    disposeTree(lanes)
    lanes.clear()
    route.slice(1).forEach((to, k) => {
      const lane = street(p, spot(route[k], 0.19), spot(to, 0.19), roads.walked, 0.07, k + 2)
      lane.grow(1)
      lanes.add(lane.group)
    })
    active = null
    if (next) {
      const lane = street(p, spot(route.at(-1)!, 0.23), spot(next.to, 0.23), next.better ? roads.better : roads.worse, 0.075, 9)
      lanes.add(lane.group)
      active = lane
      u = context.reduced() ? 1 : 0
      lane.grow(u)
    }
  }

  const half = wide / 2
  return sculptureScene(context, {
    group,
    frame: () => ({ width: 1, height: 1, y: 0 }),
    bounds: () => [-half, half].flatMap((x) => [new Vector3(x, -0.6, half), new Vector3(x, -0.3, -half), new Vector3(x, 1.4, -half + 0.4)]),
    update(next: PropSceneProps<'map'>) {
      props = next
      sync()
    },
    pose(delta) {
      if (!props) return false
      let moving = false
      if (active && u < 1) {
        u = Math.min(1, u + (delta * 1000) / Math.max(200, props.stepMs * 0.7))
        active.grow(u)
        moving = true
      }
      labels.begin()
      faces.forEach(({ face, at }, i) => {
        face.scale.setScalar(props!.prop.next?.to === i ? 1 + bump(u) * 0.12 : 1)
        labels.put(labels.atlas.slot(String(i)), LIFT.set(at.x, at.y, at.z + RADIUS * 0.26), RIGHT, UP, theme.text)
      })
      labels.end()
      const held = props.selected !== null && props.selected < faces.length ? props.selected : null
      halo.ring(held === null ? null : LIFT.set(faces[held].at.x, faces[held].at.y, faces[held].at.z + 0.05))
      return moving
    },
    pick: (x, y, camera) => nearest(faces.map(({ at }, id) => ({ id, at })), 0.5, group, camera, x, y),
    paint(next) {
      theme = next
      halo.material.color.copy(next.text)
      p.apply(next)
    },
  }, { pitch: 0.72, yaw: -0.2, turnLimit: 0.8, floor: -0.62, room: [10, 12, 12, 12] })
}

const LIFT = new Vector3()
const RIGHT = new Vector3(0.36, 0, 0)
const UP = new Vector3(0, 0.26, 0)

export default createMapScene
