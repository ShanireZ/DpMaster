import { BoxGeometry, Color, Group, Vector3 } from 'three'
import { carve, disposeTree, facet, fuse, LabelField, MARKS, stateColor, tileGeometry } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { collarGeometry } from './flora.ts'
import { brassFrame, feet, pieceProfile } from './joinery.ts'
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
  const slate = palette.paper((c) => c.copy(theme.surface).lerp(theme.accentDeep, 0.35), 'stone')
  const group = new Group()
  const tiles = new Swarm(facet(tileGeometry(0.96, 0.3, 0.96, 0.05), 3, 0, 0.1), MAX * MAX, 9, 'stone')
  const kings = new Swarm(facet(pieceProfile(1.05), 6, 0, 0.26), MAX * MAX, 8, 'stone')
  // 王冠的十字與兩道箍是銅的；與棋身同位置、同大小地移動。
  const crowns = new Swarm(
    facet(
      fuse([
        collarGeometry(0.27, 0.06).translate(0, 0.16, 0),
        collarGeometry(0.15, 0.06).translate(0, 0.6, 0),
        new BoxGeometry(0.08, 0.32, 0.08).translate(0, 1.16, 0),
        new BoxGeometry(0.24, 0.08, 0.08).translate(0, 1.19, 0),
      ]),
      4,
      0,
      0.08,
    ),
    MAX * MAX,
    8,
    'brass',
  )
  const base = new Group()
  base.position.y = -0.27
  let plan = ''
  /** 石板、銅框與四隻銅腳；棋盤尺寸變了才重做。 */
  const lay = (wide: number, deep: number) => {
    if (plan === `${wide}x${deep}`) return
    plan = `${wide}x${deep}`
    disposeTree(base)
    base.clear()
    const legs = feet(palette, wide - 0.5, deep - 0.5, 0.36)
    legs.position.y = -0.44
    base.add(carve(facet(tileGeometry(wide, 0.26, deep, 0.03), 7, 0, 0.18), slate), brassFrame(palette, wide, deep, 0.3), legs)
  }
  const labels = new LabelField(MAX * 5, undefined, 12)
  group.add(tiles, kings, crowns, base, labels)

  let props: BoardSceneProps | null = null
  let size = 0
  const tint = new Color()
  const spot = new Vector3()
  const place = (index: number) => index - (size - 1) / 2

  function sync(): void {
    if (!props) return
    const fresh = size !== props.size
    size = props.size
    lay(size + 0.35, size + 0.35)
    for (let i = 0; i < MAX * MAX; i++) {
      const r = Math.floor(i / size)
      const c = i % size
      if (r >= size) {
        tiles.set(i, 0, 0, 0, 0)
        for (const part of [kings, crowns]) {
          part.set(i, 0, 0, 0, 0)
          part.jump(i)
        }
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
      for (const part of [kings, crowns]) part.set(i, place(c), king ? (active ? 0.28 : 0.15) : 1.7, place(r), king ? 1 : 0)
      crowns.tint(i, tint.copy(theme.gold).lerp(theme.text, theme.dark ? 0.22 : 0.06))
      kings.tint(i, active ? theme.current : theme.accent)
      if (fresh && !king) for (const part of [kings, crowns]) part.jump(i)
    }
  }

  return sculptureScene(context, {
    group,
    frame: () => ({ width: size * 1.28 + 1, height: size * 0.98 + 1.5, y: -0.16 }),
    update(next: BoardSceneProps) {
      props = next
      sync()
    },
    pose(delta) {
      if (!props) return false
      const tilesMove = tiles.step(delta)
      const kingsMove = kings.step(delta)
      crowns.step(delta)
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
      palette.repaint(next)
      sync()
    },
  }, { pitch: 0.82, yaw: -0.32, turnLimit: 1, floor: -0.7 })
}

const WIDE = new Vector3(0.36, 0, 0)
const TALL = new Vector3(0, 0, -0.36)

export default createBoardScene
