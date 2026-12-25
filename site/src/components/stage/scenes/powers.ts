import { Group, Vector3 } from 'three'
import type { PowerStep } from '../../../algorithms/matrix-power/index.ts'
import { bump, Duct, shine, stained, strip, v } from '../diagrams/parts.ts'
import { disposeTree, easeInOut, easeOut, facet, LabelField, phase, tileGeometry } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { board } from '../lessons/props.ts'
import { HeroPalette } from './hero.ts'
import { nearest, sculptureScene } from './sculpture.ts'

export interface PowersSceneProps {
  steps: readonly PowerStep[]
  step: number
  stepMs: number
}

const UNIT = 1.5
const BIT = 1.24
const LEFT = -2.35
const RIGHT = 2.35
const BACK = -0.9
const FRONT = 2.1
/** 每平方一次片數加倍，16 片時還留得下上面的數字。 */
const SHEET = 0.075

/** 左邊是正在倍增的冪，右邊是結果，前面一排是指數的二進位。位是 1，冪才流進結果。 */
const createPowersScene: SceneFactory<PowersSceneProps> = (context) => {
  const p = new HeroPalette()
  let theme: StageTheme
  const group = new Group()
  const stand = new Group()
  const labels = new LabelField(24, undefined, 180)
  void labels.atlas.settleFonts().then(context.invalidate)
  group.add(stand, labels)

  let props: PowersSceneProps | null = null
  let t = 1
  let ducts: Duct[] = []
  let sheets: Group[] = []
  let tiles: Group[] = []
  let left: ReturnType<typeof board> | null = null
  let right: ReturnType<typeof board> | null = null
  let high = 0
  const at = new Vector3()
  const count = () => props!.steps.length
  // 高位在左，和手寫二進位一樣。
  const x = (bit: number) => ((count() - 1) / 2 - bit) * BIT

  function lay(): void {
    const { steps, step } = props!
    disposeTree(stand)
    stand.clear()
    const now = steps[step]
    const layers = 2 ** now.bit
    high = layers * SHEET
    sheets = Array.from({ length: layers }, (_, k) => {
      const sheet = new Group()
      sheet.add(p.carve(facet(tileGeometry(2 * UNIT + 0.1, SHEET * 0.8, 2 * UNIT + 0.1, 0.02), k + 2, 0, 0.2), k % 2 ? p.pale('stone') : p.bold('stone')))
      sheet.position.set(LEFT, -0.3 + (k + 0.5) * SHEET, BACK)
      stand.add(sheet)
      return sheet
    })
    left = board(p, 2, 2, UNIT, () => (now.used ? stained(p, 'chosen', 'stone', 0.25) : p.pale('stone')), { legs: 0, seed: now.bit + 2 })
    left.group.position.set(LEFT, high, BACK)
    right = board(p, 2, 2, UNIT, () => (now.used ? stained(p, 'current', 'stone', 0.2) : p.soft('stone')), { legs: 0.32, seed: 9 })
    right.group.position.set(RIGHT, 0.1, BACK)
    const row = strip(p, steps.length, BIT, (i) => {
      const bit = steps.length - 1 - i
      if (bit === step) return stained(p, 'current', 'stone')
      return bit < step && steps[bit].used ? stained(p, 'chosen', 'stone', 0.2) : bit < step ? p.deep('stone') : p.pale('stone')
    }, { deep: 1.05, seed: 5 })
    row.group.position.z = FRONT
    tiles = steps.map(({ bit }) => row.tiles[steps.length - 1 - bit])
    stand.add(left.group, right.group, row.group)
    ducts = now.used
      ? [-0.75, 0.75].map((side, i) => {
          const a = v(LEFT + UNIT + 0.1, high + 0.1, BACK + side)
          const b = v(RIGHT - UNIT - 0.1, 0.24, BACK + side)
          const duct = new Duct(p, [a, v(-0.35, high + 0.75, BACK + side), v(0.35, Math.max(high, 0.5) + 0.35, BACK + side), b], stained(p, 'chosen'), 0.09, i + 4)
          stand.add(duct)
          return duct
        })
      : []
  }

  return sculptureScene(context, {
    group,
    frame: () => ({ width: 1, height: 1, y: 0 }),
    bounds: () => [v(-4.1, -0.5, FRONT + 0.6), v(4.1, -0.5, FRONT + 0.6), v(-4.1, 2, BACK - UNIT), v(4.1, 1.6, BACK - UNIT)],
    update(next: PowersSceneProps) {
      const first = props === null
      const changed = first || props!.step !== next.step || props!.steps !== next.steps
      props = next
      if (!changed) return
      lay()
      t = first || context.reduced() ? 1 : 0
    },
    pose(delta) {
      if (!props || !left || !right) return false
      if (t < 1) t = Math.min(1, t + (delta * 1000) / props.stepMs)
      const { steps, step } = props
      const now = steps[step]
      // 後一半的片是把前一半再疊一次。
      const fold = step === 0 ? 1 : easeOut(phase(t, 0, 0.45))
      sheets.forEach((sheet, k) => { sheet.position.y = -0.3 + (k + 0.5) * SHEET + (k >= sheets.length / 2 ? (1 - fold) * 0.7 : 0) })
      left.group.position.y = -0.3 + high + 0.28 + (1 - fold) * 0.7
      ducts.forEach((duct, i) => duct.grow(easeInOut(phase(t, 0.35 + i * 0.06, 0.8 + i * 0.06))))
      const landed = phase(t, 0.7, 1)
      shine([right.group], theme.accent, now.used ? bump(landed) * 0.35 : 0)
      const before = step === 0 ? [[1, 0], [0, 1]] : steps[step - 1].result
      const showing = now.used && t < 0.8 ? before : now.result
      const older = step > 0 && fold < 0.5 ? steps[step - 1].power : now.power
      // 石面在兩種主題下都是淺的，字用深色；沒用到的位是深石，字用淺色。
      const [ink, light] = theme.dark ? [theme.canvas, theme.text] : [theme.text, theme.canvas]
      labels.begin()
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          at.copy(left.at(r, c, 0.34)).add(LOWER).add(left.group.position)
          labels.put(labels.atlas.slot(String(older[r][c])), at, WIDE, LYING, ink)
          at.copy(right.at(r, c, 0.34)).add(LOWER).add(right.group.position)
          labels.put(labels.atlas.slot(String(showing[r][c])), at, WIDE, LYING, ink)
        }
      }
      for (const { bit, used } of steps) {
        labels.put(labels.atlas.slot(used ? '1' : '0'), at.set(x(bit), 0.34, FRONT + 0.12), DIGIT, LYING, bit < step && !used ? light : ink)
        labels.put(labels.atlas.slot(`${2 ** bit}`), at.set(x(bit), -0.14, FRONT + 0.72), DIGIT, STANDING, light)
      }
      labels.end()
      return t < 1
    },
    pick(px, py, camera) {
      if (!props) return null
      return nearest(tiles.map((_, id) => ({ id, at: v(x(id), 0.1, FRONT) })), 0.6, group, camera, px, py)
    },
    paint(next) {
      theme = next
      p.apply(next)
    },
  }, { pitch: 0.66, yaw: 0, turnLimit: 0.6, floor: null, room: [16, 14, 14, 14] })
}

const WIDE = new Vector3(0.62, 0, 0)
const LYING = new Vector3(0, 0.16, -0.31)
const DIGIT = new Vector3(0.55, 0, 0)
const LOWER = v(0, 0, 0.14)
const STANDING = new Vector3(0, 0.27, -0.07)

export default createPowersScene
