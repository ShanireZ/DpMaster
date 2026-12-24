import { Color, Group, Vector3 } from 'three'
import { carve, facet, LabelField, loft, tileGeometry } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import type { PropSceneProps } from '../stageTypes.ts'
import { Palette } from './pieces.ts'
import { sculptureScene, Swarm } from './sculpture.ts'

const MAX = 36

/** 原始網格：0 是凹下去的洞；當前正方形整塊升起；兩位行者站在同一條反對角線上。 */
const createFieldScene: SceneFactory<PropSceneProps<'field'>> = (context) => {
  const palette = new Palette()
  let theme: StageTheme
  const slate = palette.paper((c) => c.copy(theme.surface).lerp(theme.accentDeep, 0.3))
  const group = new Group()
  const tiles = new Swarm(facet(tileGeometry(0.92, 0.34, 0.92, 0.07), 6, 0, 0.08), MAX, 9)
  const pawns = new Swarm(
    facet(loft([[0, 0.25, 0.25], [0.08, 0.27, 0.27], [0.16, 0.17, 0.17], [0.5, 0.1, 0.1], [0.56, 0.2, 0.2], [0.72, 0.23, 0.23], [0.88, 0.12, 0.12]], 7), 8, 0.01),
    2,
    8,
  )
  const base = carve(facet(tileGeometry(1, 0.16, 1, 0.02), 7, 0, 0.05), slate)
  base.position.y = -0.3
  const labels = new LabelField(MAX + 4, undefined, 40)
  void labels.atlas.settleFonts().then(context.invalidate)
  group.add(tiles, pawns, base, labels)

  let prop: PropSceneProps<'field'>['prop'] | null = null
  const tint = new Color()
  const spot = new Vector3()

  function sync(): void {
    if (!prop) return
    const { cells, holes, square, walkers } = prop
    const rows = cells.length
    const cols = cells[0].length
    const x = (c: number) => c - (cols - 1) / 2
    const z = (r: number) => r - (rows - 1) / 2
    for (let i = 0; i < MAX; i++) {
      const r = Math.floor(i / cols)
      const c = i % cols
      if (r >= rows) {
        tiles.set(i, 0, 0, 0, 0)
        continue
      }
      const hole = holes && cells[r][c] === 0
      const raised = square !== null && r <= square.bottom && r > square.bottom - square.side && c <= square.right && c > square.right - square.side
      const stood = walkers?.some(([row, col]) => row === r && col === c) ?? false
      tiles.set(i, x(c), hole ? -0.32 : raised ? 0.24 : stood ? 0.08 : 0, z(r), 1, raised ? (square!.bottom - r + square!.right - c) * 0.03 : 0)
      tint.copy(theme.cellSettled).lerp(theme.accent, theme.dark ? 0.34 : 0.4)
      if (hole) tint.copy(theme.cell).lerp(theme.canvas, 0.5)
      if (raised || stood) tint.copy(theme.cellSettled).lerp(theme.current, 0.62)
      tiles.tint(i, tint)
    }
    for (let id = 0; id < 2; id++) {
      const at = walkers?.[id]
      if (!at) {
        pawns.set(id, 0, 0, 0, 0)
        continue
      }
      const shared = walkers[0][0] === walkers[1][0] && walkers[0][1] === walkers[1][1]
      const aside = shared ? (id === 0 ? -0.23 : 0.23) : 0
      pawns.set(id, x(at[1]) + aside, 0.26, z(at[0]) - (shared ? 0.12 : 0.08), 1)
      pawns.tint(id, id === 0 ? theme.accent : theme.text)
    }
    base.scale.set(cols + 0.25, 1, rows + 0.25)
  }

  return sculptureScene(context, {
    group,
    frame() {
      const rows = prop?.cells.length ?? 3
      const cols = prop?.cells[0].length ?? 3
      return { width: Math.hypot(rows, cols) + 0.5, height: rows * 0.75 + 1.5, y: 0.1 }
    },
    update(next: PropSceneProps<'field'>) {
      prop = next.prop
      sync()
    },
    pose(delta) {
      if (!prop) return false
      const tilesMove = tiles.step(delta)
      const pawnsMove = pawns.step(delta)
      labels.begin()
      if (!prop.holes) {
        prop.cells.flat().forEach((value, i) => {
          const at = tiles.where(i)
          labels.put(labels.atlas.slot(`${value}`), spot.set(at.x, at.y + 0.19, at.z + 0.26), WIDE, TALL, theme.text)
        })
      }
      labels.end()
      return tilesMove || pawnsMove
    },
    paint(next) {
      theme = next
      palette.repaint()
      sync()
    },
  }, { pitch: 0.78, yaw: -0.3, turnLimit: 0.9, floor: -0.38 })
}

const WIDE = new Vector3(0.27, 0, 0)
const TALL = new Vector3(0, 0, -0.18)

export default createFieldScene
