import { BoxGeometry, Color, Group, Vector3 } from 'three'
import { carve, facet, fuse, LabelField, loft, MARKS, stateColor, tileGeometry } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { Palette } from './pieces.ts'
import { sculptureScene, Swarm } from './sculpture.ts'

export interface BoardSceneProps {
  size: number
  rows: number[]
  activeRow: number
  /** 當前行裡被上一行的王攻擊到的列。 */
  blocked: number[]
}

const MAX = 6

/** 棋盤：逐行落子；上一行的王攻擊到的格子沉下並打叉。 */
const createBoardScene: SceneFactory<BoardSceneProps> = (context) => {
  const palette = new Palette()
  let theme: StageTheme
  const slate = palette.paper((c) => c.copy(theme.surface).lerp(theme.accentDeep, 0.35))
  const group = new Group()
  const tiles = new Swarm(facet(tileGeometry(0.96, 0.3, 0.96, 0.05), 3, 0, 0.05), MAX * MAX, 9)
  const kings = new Swarm(
    facet(
      fuse([
        loft([[0, 0.31, 0.31], [0.1, 0.33, 0.33], [0.17, 0.22, 0.22], [0.52, 0.14, 0.14], [0.6, 0.23, 0.23], [0.82, 0.28, 0.28], [0.9, 0.16, 0.16]], 8),
        new BoxGeometry(0.09, 0.32, 0.09).translate(0, 1.03, 0),
        new BoxGeometry(0.25, 0.09, 0.09).translate(0, 1.06, 0),
      ]),
      6,
      0,
      0.14,
    ),
    MAX * MAX,
    8,
  )
  const base = carve(facet(tileGeometry(1, 0.22, 1, 0.03), 9, 0, 0.05), slate)
  base.position.y = -0.27
  const labels = new LabelField(MAX * 5, undefined, 12)
  group.add(tiles, kings, base, labels)

  let props: BoardSceneProps | null = null
  let size = 0
  const tint = new Color()
  const spot = new Vector3()
  const place = (index: number) => index - (size - 1) / 2

  function sync(): void {
    if (!props) return
    const fresh = size !== props.size
    size = props.size
    base.scale.set(size + 0.35, 1, size + 0.35)
    for (let i = 0; i < MAX * MAX; i++) {
      const r = Math.floor(i / size)
      const c = i % size
      if (r >= size) {
        tiles.set(i, 0, 0, 0, 0)
        kings.set(i, 0, 0, 0, 0)
        kings.jump(i)
        continue
      }
      const active = r === props.activeRow
      const blocked = active && props.blocked.includes(c)
      const king = r < props.rows.length && ((props.rows[r] >> c) & 1) === 1
      tiles.set(i, place(c), blocked ? -0.09 : active ? 0.13 : 0, place(r), 1)
      if (blocked) stateColor(theme, 'invalid', tint)
      else if (active) stateColor(theme, 'current', tint)
      else tint.copy((r + c) % 2 === 1 ? theme.cell : theme.cellSettled).lerp(theme.accent, (r + c) % 2 === 1 ? 0.12 : 0.3)
      tiles.tint(i, tint)
      if (fresh) tiles.jump(i)
      // 未落子的王停在格子正上方、縮到零；落子時自然從上方降下。
      kings.set(i, place(c), king ? (active ? 0.28 : 0.15) : 1.7, place(r), king ? 1 : 0)
      kings.tint(i, active ? theme.current : theme.accent)
      if (fresh && !king) kings.jump(i)
    }
  }

  return sculptureScene(context, {
    group,
    frame: () => ({ width: size * 1.28 + 1, height: size * 0.98 + 1.2, y: -0.12 }),
    update(next: BoardSceneProps) {
      props = next
      sync()
    },
    pose(delta) {
      if (!props) return false
      const tilesMove = tiles.step(delta)
      const kingsMove = kings.step(delta)
      labels.begin()
      for (const c of props.blocked) {
        if (props.activeRow < 0) break
        const at = tiles.where(props.activeRow * size + c)
        labels.put(labels.atlas.slot('#invalid', MARKS.invalid), spot.set(at.x, at.y + 0.17, at.z), WIDE, TALL, theme.invalid)
      }
      labels.end()
      return tilesMove || kingsMove
    },
    paint(next) {
      theme = next
      palette.repaint()
      sync()
    },
  }, { pitch: 0.82, yaw: -0.32, turnLimit: 1, floor: -0.4 })
}

const WIDE = new Vector3(0.36, 0, 0)
const TALL = new Vector3(0, 0, -0.36)

export default createBoardScene
