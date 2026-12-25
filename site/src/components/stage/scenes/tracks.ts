import { BoxGeometry, Group, Mesh, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import type { Craft } from '../craft.ts'
import { stained } from '../diagrams/parts.ts'
import { approach, clamp, easeInOut, facet, fuse, LabelField, tileGeometry } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { itemTone } from '../lessons/props.ts'
import type { PropSceneProps, TrackPiece } from '../stageTypes.ts'
import { HeroPalette } from './hero.ts'
import { brassFrame, feet } from './joinery.ts'
import { Halo } from './pieces.ts'
import { nearest, sculptureScene } from './sculpture.ts'

const UNIT = 0.62
const DEEP = 0.78
const HIGH = 0.44
/** 每往後一排，就高一階、退一步，前排不會擋住後排。 */
const RISE = 0.42
const BACK = 1.16

interface Bar {
  key: string
  piece: TrackPiece
  mesh: Group
  row: number
  x: number
  /** 還有多久才開始落下。 */
  wait: number
  u: number
}

/** 幾道刻著容量的量槽，前後成階；每一槽裡的長條有多長，就佔多少容量。 */
const createTracksScene: SceneFactory<PropSceneProps<'tracks'>> = (context) => {
  const p = new HeroPalette()
  let theme: StageTheme
  const tones = Array.from({ length: 4 }, (_, i) => itemTone(p, i)('stone'))
  const materials: Record<Exclude<TrackPiece['tone'], undefined>, Craft> = {
    current: stained(p, 'current'),
    chosen: stained(p, 'chosen'),
    bad: stained(p, 'invalid'),
    ghost: p.shade('stone'),
    plain: p.pale('stone'),
  }
  const brass = p.brass()
  const slate = p.shade('stone')
  const wall = p.soft('stone')
  const group = new Group()
  const frames = new Group()
  const bars = new Group()
  const labels = new LabelField(120, undefined, 100)
  void labels.atlas.settleFonts().then(context.invalidate)
  const halo = new Halo(0.5, true)
  group.add(frames, bars, labels, halo)

  const shapes = new Map<string, BufferGeometry>()
  const shape = (id: string, make: () => BufferGeometry) => {
    const known = shapes.get(id)
    if (known) return known
    const made = make()
    shapes.set(id, made)
    return made
  }
  const body = (w: number, tall: number) => shape(`body${w}/${tall}`, () => {
    const wide = w * UNIT - 0.06
    const cells = Math.max(1, Math.round(w))
    return facet(fuse(Array.from({ length: cells }, (_, k) =>
      tileGeometry(wide / cells - 0.02, tall, DEEP - 0.16, 0.06).translate(((k + 0.5) / cells - 0.5) * wide, tall / 2, 0))), w + 3, 0, 0.24)
  })
  const straps = (w: number) => shape(`straps${w}`, () => {
    const edge = (w * UNIT - 0.06) / 2 - 0.1
    return facet(fuse([-1, 1].map((side) => tileGeometry(0.08, HIGH + 0.06, DEEP - 0.1, 0.02).translate(side * edge, HIGH / 2, 0))), 3, 0, 0.08)
  })

  let props: PropSceneProps<'tracks'> | null = null
  let layout = ''
  let longest = 1
  let live: Bar[] = []
  const at = new Vector3()

  const left = () => (-longest * UNIT) / 2
  const base = (row: number, out: Vector3) => out.set(0, (props!.prop.rows.length - 1 - row) * RISE, (row - (props!.prop.rows.length - 1) / 2) * BACK)

  /** 量槽只在排數或長度改變時重做。 */
  function lay(): void {
    const { rows } = props!.prop
    const next = rows.map((row) => row.length).join()
    if (next === layout) return
    layout = next
    longest = Math.max(1, ...rows.map((row) => row.length))
    // 共用的幾何留著，只清掉這一批零件自己的。
    frames.traverse((child) => { if (child instanceof Mesh) child.geometry.dispose() })
    frames.clear()
    rows.forEach(({ length }, r) => {
      const wide = length * UNIT
      const tray = new Group()
      base(r, tray.position)
      tray.position.x = left() + wide / 2
      const top = p.carve(facet(tileGeometry(wide + 0.22, 0.14, DEEP + 0.28, 0.03), 5 + r, 0, 0.18), slate)
      top.position.y = -0.08
      const frame = brassFrame(p, wide + 0.22, DEEP + 0.28, 0.17)
      frame.position.y = -0.08
      const lips = p.carve(facet(fuse([-1, 1].map((side) => tileGeometry(wide + 0.14, 0.16, 0.1, 0.03).translate(0, 0.07, side * (DEEP / 2 + 0.04)))), 4 + r, 0, 0.2), wall)
      const marks = p.carve(facet(fuse(Array.from({ length: length + 1 }, (_, k) =>
        new BoxGeometry(0.03, 0.03, k % 5 === 0 ? DEEP : DEEP * 0.5).translate((k - length / 2) * UNIT, 0.005, 0))), 3), brass)
      tray.add(top, frame, lips, marks)
      // 後排架高：四根柱腳一直落到地面。
      const legs = feet(p, wide - 0.1, DEEP, tray.position.y + 0.34)
      legs.position.y = -tray.position.y - 0.42
      tray.add(legs)
      frames.add(tray)
    })
  }

  function sync(): void {
    if (!props) return
    lay()
    const old = new Map(live.map((bar) => [bar.key, bar]))
    let fresh = 0
    live = props.prop.rows.flatMap((row, r) => {
      let used = 0
      const seen = new Map<string, number>()
      return row.pieces.map((piece): Bar => {
        const x = left() + (used + piece.w / 2) * UNIT
        used += piece.w
        const ghost = piece.tone === 'ghost'
        // 薄片與實心塊外形不同，換了就是另一塊。
        const id = `${piece.id}/${piece.w}/${ghost}`
        const copy = seen.get(id) ?? 0
        seen.set(id, copy + 1)
        const key = `${row.key ?? r}:${id}:${copy}`
        const kept = old.get(key)
        const material = piece.tone ? materials[piece.tone] : tones[(piece.id ?? 0) % 4]
        if (kept) {
          old.delete(key)
          ;(kept.mesh.children[0] as Mesh).material = material
          return Object.assign(kept, { piece, x, row: r })
        }
        const mesh = new Group()
        mesh.add(p.carve(body(piece.w, ghost ? 0.08 : HIGH), material))
        if (!ghost) mesh.add(p.carve(straps(piece.w), brass))
        base(r, mesh.position)
        mesh.position.x = x
        bars.add(mesh)
        return { key, piece, mesh, row: r, x, wait: context.reduced() ? 0 : fresh++ * 0.05, u: context.reduced() ? 1 : 0 }
      })
    })
    for (const bar of old.values()) bars.remove(bar.mesh)
  }

  return sculptureScene(context, {
    group,
    frame: () => ({ width: 1, height: 1, y: 0 }),
    bounds() {
      const rows = props?.prop.rows.length ?? 1
      const half = (longest * UNIT) / 2 + 0.2
      const deep = (rows * BACK) / 2
      const top = (rows - 1) * RISE
      return [-half - 0.75, half].flatMap((x) => [new Vector3(x, -0.35, deep), new Vector3(x, 0.6, deep), new Vector3(x, top - 0.3, -deep), new Vector3(x, top + 0.75, -deep)])
    },
    update(next: PropSceneProps<'tracks'>) {
      props = next
      sync()
    },
    pose(delta) {
      if (!props) return false
      let moving = false
      labels.begin()
      for (const bar of live) {
        const { mesh, piece } = bar
        if (bar.wait > 0) {
          bar.wait -= delta
          moving = true
        } else if (bar.u < 1) {
          bar.u = Math.min(1, bar.u + (delta * 1000) / Math.max(240, props.stepMs * 0.7))
          moving = true
        }
        base(bar.row, at)
        const x = approach(mesh.position.x, bar.x, delta, 12)
        const z = approach(mesh.position.z, at.z, delta, 12)
        if (x !== mesh.position.x || z !== mesh.position.z) moving = true
        mesh.visible = bar.u > 0
        mesh.position.set(x, at.y + 0.03 + (1 - easeInOut(bar.u)) * 0.8, z)
        const held = props.selected !== null && piece.id === props.selected && piece.tone !== 'ghost'
        if (held) mesh.position.y += 0.12
        if (!mesh.visible || !piece.text) continue
        const tall = piece.tone === 'ghost' ? 0.08 : HIGH
        const reach = Math.min(0.42 * clamp(longest / 9, 1, 1.8), (piece.w * UNIT - 0.16) / 2 * (piece.text.length < 2 ? 1.7 : 1))
        // 深色的石材配淺字，其餘配深字；深色主題裡剛好相反。
        const dim = piece.tone === 'ghost' || (!piece.tone && (piece.id ?? 0) % 4 === 3)
        labels.put(labels.atlas.slot(piece.text), at.copy(mesh.position).add(TOP.set(0, tall + 0.02, 0.02)), WIDE.set(reach, 0, 0), UP.set(0, 0, -reach * 0.62), dim === theme.dark ? theme.text : theme.canvas)
      }
      props.prop.rows.forEach((row, r) => {
        if (!row.label) return
        base(r, at)
        labels.put(labels.atlas.slot(row.label), at.add(TOP.set(left() - 0.62, 0.12, 0.1)), WIDE.set(0.42 * clamp(longest / 9, 1, 1.4), 0, 0), UP.set(0, 0.25 * clamp(longest / 9, 1, 1.4), -0.12), theme.muted)
      })
      labels.end()
      const chosen = props.selected === null ? undefined : live.find((bar) => bar.piece.id === props!.selected && bar.piece.tone !== 'ghost')
      halo.ring(chosen ? at.copy(chosen.mesh.position).add(TOP.set(0, HIGH + 0.05, 0)) : null)
      return moving
    },
    pick(x, y, camera) {
      const spots = live.flatMap(({ piece, mesh }) => (piece.id === null ? [] : [{ id: piece.id, at: mesh.position.clone().add(TOP.set(0, 0.2, 0)) }]))
      return nearest(spots, 0.6, group, camera, x, y)
    },
    paint(next) {
      theme = next
      halo.material.color.copy(next.text)
      p.apply(next)
    },
    dispose: () => shapes.forEach((geometry) => geometry.dispose()),
  }, { pitch: 0.72, yaw: -0.08, turnLimit: 0.6, floor: -0.42, room: [10, 12, 10, 12] })
}

const TOP = new Vector3()
const WIDE = new Vector3()
const UP = new Vector3()

export default createTracksScene
