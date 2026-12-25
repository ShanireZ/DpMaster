import { Color, Group, Vector3 } from 'three'
import { carve, disposeTree, facet, LabelField, loft, pebble, tileGeometry } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import type { PropSceneProps } from '../stageTypes.ts'
import { brassFrame } from './joinery.ts'
import { Halo, Palette } from './pieces.ts'
import { nearest, sculptureScene, Swarm } from './sculpture.ts'

const MAX_STONES = 160
const MAX_PILES = 10
const D = 0.34
const SPACING = 1.5

/** 由下往上一層層收小的石堆；同樣顆數永遠堆出同樣形狀。 */
const heapCache = new Map<number, Vector3[]>()
function heap(count: number): Vector3[] {
  const known = heapCache.get(count)
  if (known) return known
  let layers = 0
  for (let room = 0; room < count; layers++) room += 3 * layers * (layers + 1) + 1
  const spots: Vector3[] = []
  for (let level = 0; level < layers && spots.length < count; level++) {
    const reach = layers - 1 - level
    const disc: Vector3[] = []
    for (let q = -reach; q <= reach; q++) {
      for (let r = -reach; r <= reach; r++) {
        if (Math.abs(q + r) > reach) continue
        disc.push(new Vector3((q + r / 2) * D, D * 0.5 + level * D * 0.74, r * D * 0.866))
      }
    }
    disc.sort((m, n) => m.x ** 2 + m.z ** 2 - n.x ** 2 - n.z ** 2)
    spots.push(...disc.slice(0, count - spots.length))
  }
  heapCache.set(count, spots)
  return spots
}

/** 一排石堆：左右兩段各自已是一堆，再合成一堆；上方的數字是這一次合并的代价。 */
const createPilesScene: SceneFactory<PropSceneProps<'piles'>> = (context) => {
  const palette = new Palette()
  let theme: StageTheme
  const slate = palette.paper((c) => c.copy(theme.surface).lerp(theme.accentDeep, 0.35), 'stone')
  const dish = palette.paper((c) => c.copy(theme.cellSettled).lerp(theme.accent, 0.3), 'stone')
  const brass = palette.brass()
  const group = new Group()
  const stones = new Swarm(pebble(D * 0.56, 2), MAX_STONES, 7, 'stone')
  const labels = new LabelField(8, undefined, 160)
  void labels.atlas.settleFonts().then(context.invalidate)
  // 石板鑲銅框；每堆石子各有一只銅邊淺盤。
  const board = new Group()
  board.position.y = -0.13
  const dishes = Array.from({ length: MAX_PILES }, (_, i) => {
    const plate = new Group()
    plate.add(
      carve(facet(loft([[-0.04, 0.6, 0.6], [0.02, 0.68, 0.68], [0.05, 0.66, 0.66], [0.0, 0.58, 0.58]], 20), i + 2, 0, 0.14), dish),
      carve(facet(loft([[0.0, 0.68, 0.68], [0.06, 0.71, 0.71], [0.08, 0.68, 0.68], [0.05, 0.65, 0.65]], 20), i, 0, 0.06), brass),
    )
    group.add(plate)
    return plate
  })
  let laid = 0
  const lay = (count: number) => {
    if (count === laid) return
    laid = count
    disposeTree(board)
    board.clear()
    const wide = count * SPACING + 0.5
    board.add(carve(facet(tileGeometry(wide, 0.2, 2.6, 0.04), 3, 0, 0.16), slate), brassFrame(palette, wide, 2.6, 0.24))
    dishes.forEach((plate, i) => {
      plate.visible = i < count
      if (plate.visible) plate.position.x = pileX(i)
    })
  }
  const halo = new Halo(0.62, true)
  group.add(stones, labels, board, halo)

  let prop: PropSceneProps<'piles'>['prop'] | null = null
  let selected: number | null = null
  let step = -1
  let clock = 1
  const tint = new Color()
  const spot = new Vector3()
  const pileX = (index: number) => (index - (prop!.piles.length - 1) / 2) * SPACING
  const mid = (left: number, right: number) => (pileX(left) + pileX(right)) / 2
  const sum = (left: number, right: number) => prop!.piles.slice(left, right + 1).reduce((total, size) => total + size, 0)

  /** together=false：左右两段；true：合成一堆。 */
  function arrange(together: boolean, animate: boolean): void {
    if (!prop) return
    const { piles, merge } = prop
    const groups: [number, number, boolean][] = []
    for (let i = 0; i < piles.length; i++) {
      if (!merge || i < merge.left || i > merge.right) groups.push([i, i, false])
      else if (i === merge.left) {
        if (together) groups.push([merge.left, merge.right, true])
        else groups.push([merge.left, merge.split, true], [merge.split + 1, merge.right, true])
      }
    }
    let index = 0
    for (const [left, right, live] of groups) {
      const centre = mid(left, right)
      for (const place of heap(sum(left, right))) {
        if (index >= MAX_STONES) break
        stones.set(index, centre + place.x, place.y, place.z, 1, animate ? (index % 9) * 0.012 : 0)
        tint.copy(theme.accent).lerp(theme.surface, theme.dark ? 0.35 : 0.05)
        if (live) tint.lerp(theme.chosen, 0.62)
        stones.tint(index, tint)
        if (!animate) stones.jump(index)
        index++
      }
    }
    for (; index < MAX_STONES; index++) {
      stones.set(index, 0, 0, 0, 0)
      stones.jump(index)
    }
  }

  return sculptureScene(context, {
    group,
    frame() {
      const count = prop?.piles.length ?? 4
      lay(count)
      return { width: count * SPACING + 1.3, height: 3.4, y: 0.92 }
    },
    update(next: PropSceneProps<'piles'>) {
      const forward = next.step === step + 1 && JSON.stringify(next.prop.piles) === JSON.stringify(prop?.piles)
      const same = next.step === step && JSON.stringify(next.prop) === JSON.stringify(prop)
      prop = next.prop
      step = next.step
      selected = next.selected
      halo.ring(selected !== null && selected < prop.piles.length ? spot.set(pileX(selected), 0.03, 0) : null)
      if (same) return
      if (prop.merge && forward && !context.reduced()) {
        clock = 0
        arrange(false, false)
      } else {
        clock = 1
        arrange(true, false)
      }
    },
    pose(delta) {
      if (!prop) return false
      let moving = false
      if (clock < 1) {
        const before = clock
        clock = Math.min(1, clock + delta * 2.6)
        if (before < 0.55 && clock >= 0.55) arrange(true, true)
        moving = true
      }
      if (stones.step(delta)) moving = true
      labels.begin()
      const { piles, merge } = prop
      // 堆數多時鏡頭退得遠，字跟著放大。
      const s = Math.min(1.7, Math.max(1, piles.length / 4.7))
      piles.forEach((size, i) => {
        if (merge && i >= merge.left && i <= merge.right) return
        labels.put(labels.atlas.slot(`${size}`), spot.set(pileX(i), 0.12, 1.12), RIGHT.copy(WIDE).multiplyScalar(s), UP.copy(TALL).multiplyScalar(s), theme.accent)
      })
      if (merge) {
        const total = sum(merge.left, merge.right)
        const layers = Math.max(...heap(total).map((place) => place.y))
        labels.put(labels.atlas.slot(`+${total}`), spot.set(mid(merge.left, merge.right), layers + 0.78 * s, 0), RIGHT.copy(BIG).multiplyScalar(s), UP.copy(HIGH).multiplyScalar(s), theme.current)
      }
      labels.end()
      return moving
    },
    pick: (x, y, camera) =>
      nearest(prop?.piles.map((_, id) => ({ id, at: new Vector3(pileX(id), 0.35, 0) })) ?? [], 0.72, group, camera, x, y),
    paint(next) {
      theme = next
      halo.material.color.copy(next.text)
      palette.repaint(next)
      arrange(clock >= 0.55, false)
    },
  }, { pitch: 0.5, turnLimit: 0.8 })
}

const RIGHT = new Vector3()
const UP = new Vector3()
const WIDE = new Vector3(0.4, 0, 0)
const TALL = new Vector3(0, 0.25, -0.1)
const BIG = new Vector3(0.56, 0, 0)
const HIGH = new Vector3(0, 0.36, -0.13)

export default createPilesScene
