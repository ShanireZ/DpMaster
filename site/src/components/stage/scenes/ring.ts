import { CatmullRomCurve3, Group, Vector3 } from 'three'
import type { Craft } from '../craft.ts'
import { block, stack, stained, strip, v } from '../diagrams/parts.ts'
import { approach, disposeTree, LabelField } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { columnGeometry, itemTone, rostrum } from '../lessons/props.ts'
import { HeroPalette, Stem } from './hero.ts'
import { brassFrame, pedestal } from './joinery.ts'
import { nearest, sculptureScene } from './sculpture.ts'

export interface RingSceneProps {
  stones: number[]
  cut: number
}

const RADIUS = 1.35
const UNIT = 1.16
const PLATE = v(0, 1.75, -2.7)
const TAU = Math.PI * 2

/** 石環在後，抄了兩遍的長鏈在前：刀落在哪裡，罩住一整圈的銅框就從哪裡開始。 */
const createRingScene: SceneFactory<RingSceneProps> = (context) => {
  const p = new HeroPalette()
  let theme: StageTheme
  const group = new Group()
  const stand = new Group()
  const knife = new Group()
  knife.add(block(p, 0.13, 0.8, 0.8, stained(p, 'chosen'), 3))
  const labels = new LabelField(16, undefined, 120)
  void labels.atlas.settleFonts().then(context.invalidate)
  group.add(stand, knife, labels)

  let props: RingSceneProps | null = null
  let shape = ''
  let cage: Group | null = null
  let tops: number[] = []
  let caps: number[] = []
  /** 刀與銅框正在往哪個起點走。 */
  let now = 0
  const at = new Vector3()

  const n = () => props!.stones.length
  const x = (i: number) => (i - (2 * n() - 1) / 2) * UNIT
  const angle = (i: number) => TAU / 8 + (i / n()) * TAU
  const spot = (i: number, radius: number, out: Vector3) => out.set(Math.sin(angle(i)) * radius, 0, Math.cos(angle(i)) * radius).add(PLATE)

  function lay(): void {
    const { stones } = props!
    if (stones.join() === shape) return
    shape = stones.join()
    disposeTree(stand)
    stand.clear()
    const tone = (i: number): Craft => itemTone(p, i % n())('stone')
    const plate = rostrum(p, RADIUS + 0.72, 0.42, 3)
    plate.position.copy(PLATE)
    const foot = pedestal(p, p.soft('stone'), PLATE.y, 1.2, 5)
    foot.position.set(0, -0.42, PLATE.z)
    // 盤面嵌一圈銅軌，刀沿著它走。
    const track = new Stem(new CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => spot((i / 24) * n(), RADIUS, v(0, 0)).add(v(0, 0.02))), true), 0.035, p.brass(), 48, 6, 2)
    stand.add(plate, foot, track)
    caps = stones.map((count, i) => {
      const pile = stack(p, count, 0.44, tone(i), i + 2, 0.075)
      pile.group.position.copy(spot(i, RADIUS, at))
      pile.rise(1)
      stand.add(pile.group)
      return pile.top
    })
    const chain = strip(p, 2 * n(), UNIT, (i) => (i < n() ? p.pale('stone') : p.soft('stone')), { deep: 1.05, seed: 7 })
    chain.group.position.z = 0.8
    stand.add(chain.group)
    const most = Math.max(...stones)
    tops = Array.from({ length: 2 * n() }, (_, i) => {
      const column = p.carve(columnGeometry(0.31, (i % n()) + 3), itemTone(p, i % n())('crystal'))
      column.position.set(x(i), 0.12, 0.8)
      column.scale.y = 0.22 + (stones[i % n()] / most) * 0.95
      stand.add(column)
      return 0.12 + column.scale.y
    })
    if (cage) {
      group.remove(cage)
      disposeTree(cage)
    }
    cage = brassFrame(p, n() * UNIT, 1.24, 0.36)
    group.add(cage)
  }

  return sculptureScene(context, {
    group,
    frame: () => ({ width: 1, height: 1, y: 0 }),
    bounds() {
      const half = (props ? n() : 4) * UNIT + 0.2
      return [v(-half, -0.45, 1.4), v(half, -0.45, 1.4), v(-half, 1.5, 0.8), v(half, 1.5, 0.8), v(-2, PLATE.y + 1.4, -2.7), v(2, PLATE.y + 1.4, -2.7)]
    },
    update(next: RingSceneProps) {
      const first = props === null
      props = next
      lay()
      if (first || context.reduced()) now = next.cut
    },
    pose(delta) {
      if (!props || !cage) return false
      const goal = approach(now, props.cut, delta, 7)
      const moving = goal !== now
      now = goal
      cage.position.set((x(now) + x(now + n() - 1)) / 2, 0.03, 0.8)
      knife.position.copy(spot(now - 0.5, RADIUS + 0.05, at)).y += 0.4
      knife.rotation.y = angle(now - 0.5)
      labels.begin()
      props.stones.forEach((count, i) => {
        // 靠近讀者的石堆，數字躺在它前面的銅盤上；遠處的浮在堆頂。
        const near = Math.cos(angle(i)) > 0
        spot(i, RADIUS, at)
        if (near) at.add(FRONT)
        else at.y += Math.max(caps[i], 0.3) + 0.36
        labels.put(labels.atlas.slot(String(count)), at, WIDE, near ? LYING : TALL, near && !theme.dark ? theme.canvas : theme.text)
      })
      tops.forEach((_, i) => {
        labels.put(labels.atlas.slot(String(props!.stones[i % n()])), at.set(x(i), -0.14, 1.78), WIDE, TALL, theme.dark ? theme.text : theme.canvas)
      })
      labels.end()
      return moving
    },
    pick(px, py, camera) {
      if (!props) return null
      const targets = [
        ...props.stones.map((_, id) => ({ id, at: spot(id, RADIUS, new Vector3()).add(v(0, caps[id] / 2)) })),
        ...tops.map((top, i) => ({ id: i % n(), at: v(x(i), top / 2, 0.8) })),
      ]
      return nearest(targets, 0.6, group, camera, px, py)
    },
    paint(next) {
      theme = next
      p.apply(next)
    },
  }, { pitch: 0.36, yaw: -0.08, turnLimit: 0.6, floor: null, room: [22, 14, 14, 14] })
}

const WIDE = new Vector3(0.6, 0, 0)
const TALL = new Vector3(0, 0.35, -0.08)
const LYING = new Vector3(0, 0.2, -0.24)
const FRONT = v(0, 0.2, 0.62)

export default createRingScene
