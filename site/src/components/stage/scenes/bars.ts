import { Group, Mesh, Vector3 } from 'three'
import type { Craft } from '../craft.ts'
import { bench, block, Duct, over, stained } from '../diagrams/parts.ts'
import { approach, disposeTree, facet, LabelField, tileGeometry } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { columnGeometry } from '../lessons/props.ts'
import type { BarTone, PropSceneProps } from '../stageTypes.ts'
import { HeroPalette } from './hero.ts'
import { feet } from './joinery.ts'
import { Halo } from './pieces.ts'
import { nearest, sculptureScene } from './sculpture.ts'

const UNIT = 1
const DEEP = 1.02
const HIGH = 1.7
const STEP = 0.24
const TOP = 0.13
/** 全是字、沒有柱子時，每格是一塊立起來的字磚。 */
const CUBE = 0.78

interface Bar {
  tile: Group
  /** 高度為 0 的一格沒有晶柱，字直接刻在磚面上。 */
  gem: Mesh | null
  base: number
  tall: number
  now: number
}

/** 一根石樑上的一排數：正數往上立，負數往下掛，0 只剩磚面。弧線指出誰接在誰後面。 */
const createBarsScene: SceneFactory<PropSceneProps<'bars'>> = (context) => {
  const p = new HeroPalette()
  let theme: StageTheme
  const paint: Record<BarTone, [tile: Craft, gem: Craft]> = {
    current: [stained(p, 'current', 'stone', 0.3), stained(p, 'current', 'crystal', 0.05)],
    chosen: [stained(p, 'chosen', 'stone', 0.3), stained(p, 'chosen', 'crystal', 0.05)],
    source: [stained(p, 'source', 'stone', 0.34), stained(p, 'source', 'crystal', 0.1)],
    bad: [stained(p, 'invalid', 'stone', 0.34), stained(p, 'invalid', 'crystal', 0.1)],
    ghost: [p.deep('stone'), p.deep('crystal')],
  }
  const plain: [Craft, Craft] = [p.pale('stone'), p.pale('crystal')]
  const wires = { chosen: stained(p, 'chosen'), source: stained(p, 'source') }
  const group = new Group()
  const stand = new Group()
  const ducts = new Group()
  const labels = new LabelField(40, undefined, 90)
  void labels.atlas.settleFonts().then(context.invalidate)
  const halo = new Halo(0.56, true)
  group.add(stand, ducts, labels, halo)

  let props: PropSceneProps<'bars'> | null = null
  let shape = ''
  let wiring = ''
  let bars: Bar[] = []
  let lines: { duct: Duct; u: number }[] = []
  const at = new Vector3()

  /** 格子越多整體縮得越小，字就相對放大。 */
  const size = () => Math.min(1.5, Math.max(1, bars.length / 7))
  const x = (i: number) => (i - (bars.length - 1) / 2) * UNIT
  const flat = () => props!.prop.items.every(({ high }) => high === 0)
  const lowest = () => (props?.prop.items.some(({ high }) => high < 0) ? -HIGH * 0.72 : -0.1)
  /** 柱頂（負數是柱底）；reach 是超出多少。 */
  const tip = (i: number, reach: number, out: Vector3) => {
    const { base, tall } = bars[i]
    if (flat()) return out.set(x(i), base + CUBE, -0.1)
    return out.set(x(i), tall < 0 ? base - 0.3 + tall - reach : base + TOP + tall + reach, 0)
  }

  /** 數值或排法變了才重做；只換顏色時零件留著。 */
  function lay(): void {
    const { items, stairs } = props!.prop
    const next = `${stairs}|${items.map(({ high }) => high).join()}`
    if (next === shape) return
    const grown = shape !== '' && items.length === bars.length && !context.reduced()
    const before = bars.map(({ now }) => now)
    shape = next
    wiring = ''
    disposeTree(stand)
    stand.clear()
    const most = Math.max(1, ...items.map(({ high }) => Math.abs(high)))
    const below = lowest() < -0.2
    const wide = items.length * UNIT + 0.26
    if (!stairs) {
      stand.add(bench(p, wide, DEEP + 0.26, p.shade('stone'), below ? 0 : 0.36))
      if (below) {
        const legs = feet(p, wide - 0.1, DEEP, -lowest() + 0.3)
        legs.position.y = lowest() - 0.25
        stand.add(legs)
      }
    }
    bars = items.map(({ high }, i) => {
      const base = stairs ? i * STEP : 0
      const cube = flat()
      const tile = block(p, UNIT - 0.1, cube ? CUBE : 0.2, DEEP - 0.1, plain[0], i + 5)
      tile.position.set((i - (items.length - 1) / 2) * UNIT, base + (cube ? CUBE / 2 - 0.06 : 0.01), 0)
      stand.add(tile)
      if (stairs) {
        const tread = p.carve(facet(tileGeometry(UNIT, base + 0.42, DEEP + 0.14, 0.04), i + 3, 0, 0.2), i % 2 ? p.shade('stone') : p.deep('stone'))
        tread.position.set(tile.position.x, (base - 0.42) / 2 - 0.08, 0)
        const nose = p.carve(facet(tileGeometry(UNIT, 0.09, DEEP + 0.24, 0.02), 4, 0, 0.1), p.brass())
        nose.position.set(tile.position.x, base - 0.1, 0)
        stand.add(tread, nose)
      }
      const share = stairs ? Math.sqrt(Math.abs(high) / most) : Math.abs(high) / most
      const tall = high === 0 ? 0 : Math.sign(high) * ((high < 0 ? 0.42 : 0.16) + share * HIGH * (below ? 0.72 : 1))
      const gem = high === 0 ? null : p.carve(columnGeometry(0.28, i + 3), plain[1])
      if (gem) {
        gem.position.set(tile.position.x, high < 0 ? base - 0.27 : base + TOP, 0)
        if (high < 0) gem.rotation.x = Math.PI
        stand.add(gem)
      }
      return { tile, gem, base, tall, now: grown ? before[i] : tall }
    })
  }

  function sync(): void {
    if (!props) return
    lay()
    const { items, links = [] } = props.prop
    items.forEach(({ tone }, i) => {
      const [stone, crystal] = tone ? paint[tone] : plain
      for (const part of bars[i].tile.children) (part as Mesh).material = stone
      if (bars[i].gem) bars[i].gem!.material = crystal
    })
    const next = JSON.stringify(links)
    if (next === wiring) return
    const known = new Set(lines.length ? (JSON.parse(wiring || '[]') as unknown[]).map((link) => JSON.stringify(link)) : [])
    wiring = next
    disposeTree(ducts)
    ducts.clear()
    lines = links.map((link) => {
      const [a, b] = [tip(link.from, 0.5 * size(), new Vector3()), tip(link.to, 0.52 * size(), new Vector3())]
      const duct = new Duct(p, over(a, b, 0.34 + Math.abs(link.to - link.from) * 0.1, 0.14), wires[link.tone], link.tone === 'chosen' ? 0.07 : 0.045, link.from + 3)
      ducts.add(duct)
      return { duct, u: context.reduced() || known.has(JSON.stringify(link)) ? 1 : 0 }
    })
  }

  return sculptureScene(context, {
    group,
    frame: () => ({ width: 1, height: 1, y: 0 }),
    bounds() {
      const { items = [], stairs } = props?.prop ?? {}
      const half = (items.length * UNIT) / 2 + 0.25
      const reach = props && flat() ? (props.prop.links ? 2 : 1) : items.some(({ high }) => high > 0) ? HIGH * (lowest() < -0.2 ? 0.72 : 1) + 0.6 + (props?.prop.links ? 0.6 * size() : 0.2) : 0.6
      const rise = stairs ? (items.length - 1) * STEP : 0
      const low = lowest() - (lowest() < -0.2 ? 0.75 : 0.5)
      return [new Vector3(-half, low, 0.8), new Vector3(half, low, 0.8), new Vector3(-half, reach * (stairs ? 0.5 : 1), 0), new Vector3(half, reach + rise, 0), new Vector3(-half, 0.2, -0.7), new Vector3(half, 0.2, -0.7)]
    },
    update(next: PropSceneProps<'bars'>) {
      props = next
      sync()
    },
    pose(delta) {
      if (!props) return false
      let moving = false
      const { items } = props.prop
      labels.begin()
      const s = size()
      bars.forEach((bar, i) => {
        const goal = approach(bar.now, bar.tall, delta, 11)
        if (goal !== bar.now) moving = true
        bar.now = goal
        if (bar.gem) bar.gem.scale.y = Math.max(0.04, Math.abs(bar.now))
        const { text, note, tone } = items[i]
        if (bar.gem) {
          tip(i, 0.26 * s, at)
          at.y += bar.now - bar.tall
          labels.put(labels.atlas.slot(text), at, RIGHT.set(0.36 * s, 0, 0), UP.set(0, 0.225 * s, 0), theme.text)
        } else if (text) {
          const upright = flat()
          if (upright) at.set(x(i), bar.base + CUBE / 2 - 0.04, DEEP / 2)
          else at.set(x(i), bar.base + TOP + 0.02, 0.02)
          UP.set(0, upright ? 0.34 : 0, upright ? 0 : -0.27)
          labels.put(labels.atlas.slot(text), at, RIGHT.set(upright ? 0.5 : 0.4, 0, 0), UP, (tone === 'ghost') === theme.dark ? theme.text : theme.canvas)
        }
        if (note) labels.put(labels.atlas.slot(note), at.set(x(i), bar.base - 0.08, DEEP / 2 + 0.3), RIGHT.set(0.36, 0, 0), UP.set(0, 0.2, -0.08), theme.dark ? theme.text : theme.canvas)
      })
      labels.end()
      for (const line of lines) {
        if (line.u < 1) {
          line.u = Math.min(1, line.u + (delta * 1000) / Math.max(200, props.stepMs * 0.6))
          moving = true
        }
        line.duct.grow(line.u)
      }
      const held = props.selected !== null && props.selected < bars.length ? props.selected : null
      halo.ring(held === null ? null : at.set(x(held), bars[held].base + (flat() ? CUBE : TOP) + 0.03, 0))
      return moving
    },
    pick: (px, py, camera) => nearest(bars.map(({ base, now }, id) => ({ id, at: new Vector3(x(id), base + now * 0.45, 0) })), 0.6, group, camera, px, py),
    paint(next) {
      theme = next
      halo.material.color.copy(next.text)
      p.apply(next)
    },
  }, { pitch: 0.3, yaw: -0.06, turnLimit: 0.6, floor: null, room: [10, 12, 10, 12] })
}

const RIGHT = new Vector3()
const UP = new Vector3()

export default createBarsScene
