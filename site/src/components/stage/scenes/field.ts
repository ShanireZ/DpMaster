import { Color, Group, Vector3 } from 'three'
import { carve, disposeTree, facet, fuse, LabelField, MARKS, tileGeometry } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import type { PropSceneProps } from '../stageTypes.ts'
import { collarGeometry } from './flora.ts'
import { brassFrame, feet, pieceProfile } from './joinery.ts'
import { Palette } from './pieces.ts'
import { nearest, sculptureScene, Swarm } from './sculpture.ts'

const MAX = 36
const wide = (cells: readonly (readonly number[])[]) => Math.max(...cells.map((row) => row.length))

/** 原始網格：0 是凹下去的洞；當前正方形整塊升起；兩位行者站在同一條反對角線上。 */
const createFieldScene: SceneFactory<PropSceneProps<'field'>> = (context) => {
  const palette = new Palette()
  let theme: StageTheme
  const slate = palette.paper((c) => c.copy(theme.surface).lerp(theme.accentDeep, 0.3), 'stone')
  const group = new Group()
  const tiles = new Swarm(facet(tileGeometry(0.92, 0.34, 0.92, 0.07), 6, 0, 0.12), MAX, 9, 'stone')
  const pawns = new Swarm(facet(pieceProfile(0.92), 8, 0, 0.26), 2, 8, 'stone')
  const collars = new Swarm(facet(fuse([collarGeometry(0.235, 0.05).translate(0, 0.14, 0), collarGeometry(0.13, 0.05).translate(0, 0.52, 0)]), 3, 0, 0.06), 2, 8, 'brass')
  const base = new Group()
  base.position.y = -0.3
  let plan = ''
  /** 石板、銅框與四隻銅腳；棋盤尺寸變了才重做。 */
  const lay = (wide: number, deep: number) => {
    if (plan === `${wide}x${deep}`) return
    plan = `${wide}x${deep}`
    disposeTree(base)
    base.clear()
    const legs = feet(palette, wide - 0.5, deep - 0.5, 0.36)
    legs.position.y = -0.44
    base.add(carve(facet(tileGeometry(wide, 0.20, deep, 0.03), 7, 0, 0.18), slate), brassFrame(palette, wide, deep, 0.3), legs)
  }
  const labels = new LabelField(MAX + 4, undefined, 40)
  void labels.atlas.settleFonts().then(context.invalidate)
  group.add(tiles, pawns, collars, base, labels)

  let prop: PropSceneProps<'field'>['prop'] | null = null
  let selected: number | null = null
  const tint = new Color()
  const spot = new Vector3()

  function sync(): void {
    if (!prop) return
    const { cells, holes, square, walkers, path } = prop
    const rows = cells.length
    const cols = wide(cells)
    const x = (c: number) => c - (cols - 1) / 2
    const z = (r: number) => r - (rows - 1) / 2
    for (let i = 0; i < MAX; i++) {
      const r = Math.floor(i / cols)
      const c = i % cols
      if (cells[r]?.[c] === undefined) {
        tiles.set(i, 0, 0, 0, 0)
        continue
      }
      const hole = holes && cells[r][c] === 0
      const raised = square !== null && r <= square.bottom && r > square.bottom - square.side && c <= square.right && c > square.right - square.side
      const trod = path?.some(([row, col]) => row === r && col === c) ?? false
      const stood = walkers?.some(([row, col]) => row === r && col === c) ?? false
      tiles.set(i, x(c), hole ? -0.32 : raised || trod ? 0.24 : stood ? 0.08 : 0, z(r), 1, raised ? (square!.bottom - r + square!.right - c) * 0.03 : 0)
      tint.copy(theme.cellSettled).lerp(theme.accent, theme.dark ? 0.34 : 0.4)
      if (hole) tint.copy(theme.cell).lerp(theme.canvas, 0.5)
      if (trod) tint.copy(theme.cellSettled).lerp(theme.chosen, 0.62)
      if (raised || stood) tint.copy(theme.cellSettled).lerp(theme.current, 0.62)
      tiles.tint(i, tint)
    }
    for (let id = 0; id < 2; id++) {
      const at = walkers?.[id]
      if (!at) {
        pawns.set(id, 0, 0, 0, 0)
        collars.set(id, 0, 0, 0, 0)
        continue
      }
      const shared = walkers[0][0] === walkers[1][0] && walkers[0][1] === walkers[1][1]
      const aside = shared ? (id === 0 ? -0.23 : 0.23) : 0
      for (const part of [pawns, collars]) part.set(id, x(at[1]) + aside, 0.26, z(at[0]) - (shared ? 0.12 : 0.08), 1)
      collars.tint(id, tint.copy(theme.gold).lerp(theme.text, theme.dark ? 0.22 : 0.06))
      pawns.tint(id, id === 0 ? theme.accent : theme.text)
    }
    lay(cols + 0.25, rows + 0.25)
  }

  return sculptureScene(context, {
    group,
    frame() {
      const rows = prop?.cells.length ?? 3
      const cols = prop ? wide(prop.cells) : 3
      return { width: Math.hypot(rows, cols) + 0.5, height: rows * 0.78 + 2, y: -0.12 }
    },
    update(next: PropSceneProps<'field'>) {
      prop = next.prop
      selected = next.selected
      sync()
    },
    pose(delta) {
      if (!prop) return false
      const tilesMove = tiles.step(delta)
      const pawnsMove = pawns.step(delta)
      collars.step(delta)
      labels.begin()
      if (!prop.holes) {
        const cols = wide(prop.cells)
        prop.cells.forEach((row, r) => row.forEach((value, c) => {
          const at = tiles.where(r * cols + c)
          // 沒有棋子要讓位時，數字放在磚面正中，也大一些。
          if (prop!.walkers) labels.put(labels.atlas.slot(`${value}`), spot.set(at.x, at.y + 0.19, at.z + 0.26), WIDE, TALL, theme.text)
          else labels.put(labels.atlas.slot(`${value}`), spot.set(at.x, at.y + 0.19, at.z), WIDER, TALLER, theme.text)
        }))
      }
      if (selected !== null && prop.cells[Math.floor(selected / wide(prop.cells))]?.[selected % wide(prop.cells)] !== undefined) {
        const at = tiles.where(selected)
        labels.put(labels.atlas.slot('#chosen', MARKS.chosen), spot.set(at.x, at.y + 0.2, at.z), EDGE, RISE, theme.text)
      }
      labels.end()
      return tilesMove || pawnsMove
    },
    pick(x, y, camera) {
      const cells = prop?.cells ?? []
      return nearest(cells.flatMap((row, r) => row.map((_, c) => r * wide(cells) + c)).map((id) => ({ id, at: tiles.where(id) })), 0.6, group, camera, x, y)
    },
    paint(next) {
      theme = next
      palette.repaint(next)
      sync()
    },
  }, { pitch: 0.78, yaw: -0.3, turnLimit: 0.9, floor: -0.72 })
}

const WIDE = new Vector3(0.27, 0, 0)
const TALL = new Vector3(0, 0, -0.18)
const WIDER = new Vector3(0.46, 0, 0)
const TALLER = new Vector3(0, 0, -0.31)
const EDGE = new Vector3(0.46, 0, 0)
const RISE = new Vector3(0, 0, -0.46)

export default createFieldScene
