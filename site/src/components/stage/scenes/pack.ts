import { Group, Mesh, MeshBasicMaterial, TorusGeometry, Vector3 } from 'three'
import type { Color } from 'three'
import { clamp, disposeTree, easeInOut, facet, LabelField, lerp, tileGeometry } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import type { PropSceneProps } from '../stageTypes.ts'
import { brassFrame, feet } from './joinery.ts'
import { Halo, itemPiece, Palette } from './pieces.ts'
import { satchel } from './satchel.ts'
import { nearest, sculptureScene } from './sculpture.ts'

interface Token {
  id: string
  item: number
  mesh: Group
  /** 0＝在托盤，1＝在包裡。 */
  u: number
  goal: 0 | 1
  slot: number
}

const MAX_TOKENS = 14

/** 物品掉進背包，或留在托盤上；重複裝入時同一件會冒出分身。 */
const createPackScene: SceneFactory<PropSceneProps<'pack'>> = (context) => {
  const palette = new Palette()
  let theme: StageTheme
  const body = palette.paper((c) => c.copy(theme.accent).lerp(theme.text, theme.dark ? 0.42 : 0.1))
  const trim = palette.paper((c) => c.copy(theme.accentDeep))
  const inside = palette.paper((c) => c.copy(theme.canvas).lerp(theme.accentDeep, theme.dark ? 0.25 : 0.55))
  const roll = palette.paper((c) => c.copy(theme.accent).lerp(theme.accentDeep, 0.35))
  const wood = palette.paper((c) => c.copy(theme.surface).lerp(theme.accentDeep, 0.4), 'stone')
  const side = palette.paper((c) => c.copy(theme.accent).lerp(theme.accentDeep, 0.15))
  const brass = palette.brass()
  const goodsTone = (c: Color) => c.copy(theme.accent).lerp(theme.text, theme.dark ? 0.18 : 0)
  const goods = Object.fromEntries((['bark', 'crystal', 'stone'] as const).map((finish) => [finish, palette.paper(goodsTone, finish)]))
  const twins = Object.fromEntries((['bark', 'crystal', 'stone'] as const).map((finish) => [finish, palette.paper((c) => c.copy(theme.invalid), finish)]))

  const group = new Group()
  const { bag: pack, open } = satchel(palette, { cloth: body, side, leather: trim, dark: inside, roll })
  open(1)
  pack.scale.set(0.62, 0.74, 0.62)
  pack.rotation.y = -0.2
  const bag = new Group()
  bag.add(pack)
  // 物品台：銅框石板，四腳撐起。
  const plate = new Group()
  let shape = ''
  const lay = (wide: number, deep: number) => {
    if (shape === `${wide}x${deep}`) return
    shape = `${wide}x${deep}`
    disposeTree(plate)
    plate.clear()
    const top = palette.carve(facet(tileGeometry(wide, 0.14, deep, 0.03), 5, 0, 0.18), wood)
    const frame = brassFrame(palette, wide, deep, 0.18)
    const legs = feet(palette, wide - 0.3, deep - 0.3, 0.2)
    legs.scale.set(1, 0.9, 1)
    top.position.y = frame.position.y = 0.2
    plate.add(top, frame, legs)
  }
  const ringTrack = new Mesh(new TorusGeometry(1.34, 0.03, 5, 64), new MeshBasicMaterial({ transparent: true, opacity: 0.25, toneMapped: false }))
  const ringFill = new Mesh(new TorusGeometry(1.34, 0.065, 6, 64), new MeshBasicMaterial({ toneMapped: false }))
  for (const ring of [ringTrack, ringFill]) ring.rotation.set(-Math.PI / 2, 0, 0)
  const labels = new LabelField(12)
  void labels.atlas.settleFonts().then(context.invalidate)
  const halo = new Halo(0.36, true)
  group.add(bag, plate, ringTrack, ringFill, labels, halo)

  let prop: PropSceneProps<'pack'>['prop'] | null = null
  let selected: number | null = null
  let signature = ''
  const tokens: Token[] = []
  let fill = 0
  let portrait = false
  let stepMs = 500
  const from = new Vector3()
  const to = new Vector3()

  const trayAt = (item: number, out: Vector3) => {
    const count = prop?.items.length ?? 1
    const perRow = Math.min(4, count)
    const row = Math.floor(item / 4)
    const inRow = Math.min(perRow, count - row * 4)
    return out.set(((item % 4) - (inRow - 1) / 2) * 0.62, 0.5, (row - (count > 4 ? 0.5 : 0)) * 0.62).add(plate.position)
  }
  const bagAt = (slot: number, out: Vector3) => {
    const angle = slot * 2.4
    const radius = slot === 0 ? 0 : 0.34
    return out.set(Math.cos(angle) * radius * 1.3, 2.16 + Math.floor(slot / 5) * 0.34, Math.sin(angle) * radius * 0.7).add(bag.position)
  }

  function sync(): void {
    if (!prop) return
    const seen = new Map<number, number>()
    const wanted = new Map<string, { item: number; slot: number }>()
    prop.items.forEach((_, item) => wanted.set(`${item}:0`, { item, slot: -1 }))
    prop.taken.slice(0, MAX_TOKENS).forEach((item, slot) => {
      const copy = seen.get(item) ?? 0
      seen.set(item, copy + 1)
      wanted.set(`${item}:${copy}`, { item, slot })
    })
    for (const [id, { item, slot }] of wanted) {
      let token = tokens.find((candidate) => candidate.id === id)
      if (!token) {
        const copy = !id.endsWith(':0')
        token = { id, item, mesh: itemPiece(palette, item, 0.25, (finish) => (copy && prop!.wrong ? twins : goods)[finish], brass), u: 0, goal: 0, slot: 0 }
        tokens.push(token)
        group.add(token.mesh)
      }
      token.goal = slot >= 0 ? 1 : 0
      if (slot >= 0) token.slot = slot
    }
    for (const token of tokens) if (!wanted.has(token.id)) token.goal = 0
  }

  return sculptureScene(context, {
    group,
    frame(aspect) {
      portrait = aspect < 1.15
      if (portrait) {
        bag.position.set(0, 1.95, 0)
        plate.position.set(0, -0.5, 0.4)
      } else {
        bag.position.set(1.55, 0, 0)
        plate.position.set(-1.35, 0, 0.1)
      }
      lay(2.76, (prop?.items.length ?? 1) > 4 ? 1.7 : 1.15)
      ringTrack.position.copy(bag.position).add(from.set(0, 0.04, 0))
      ringFill.position.copy(ringTrack.position)
      return portrait ? { width: 3.5, height: 5.9, y: 1.95 } : { width: 6.4, height: 4.9, y: 0.95 }
    },
    update(next: PropSceneProps<'pack'>) {
      const nextSignature = JSON.stringify(next.prop.items)
      if (nextSignature !== signature) {
        signature = nextSignature
        for (const token of tokens.splice(0)) {
          group.remove(token.mesh)
          disposeTree(token.mesh)
        }
      }
      prop = next.prop
      selected = next.selected
      stepMs = next.stepMs
      sync()
    },
    pose(delta) {
      if (!prop) return false
      let moving = false
      const pace = (delta * 1000) / (stepMs * 0.8)
      labels.begin()
      for (const token of tokens) {
        const next = token.goal > token.u ? Math.min(1, token.u + pace) : Math.max(0, token.u - pace)
        if (next !== token.u) moving = true
        token.u = next
        trayAt(token.item, from)
        bagAt(token.slot, to)
        const eased = easeInOut(token.u)
        token.mesh.position.lerpVectors(from, to, eased)
        token.mesh.position.y += Math.sin(Math.PI * eased) * 0.95
        const considered = prop.considering === token.item && token.u === 0 && token.id.endsWith(':0')
        if (considered) token.mesh.position.y += 0.22
        token.mesh.rotation.y = eased * Math.PI
        const copy = !token.id.endsWith(':0')
        token.mesh.visible = !copy || token.u > 0.02
        token.mesh.scale.setScalar(considered ? 1.14 : lerp(1, 0.92, eased))
        if (!copy) {
          trayAt(token.item, from)
          from.add(to.set(0, -0.12, 0.66))
          labels.put(labels.atlas.slot(`${token.item + 1}`), from, RIGHT, UP, considered ? theme.current : theme.accent)
        }
      }
      const held = tokens.find((token) => token.item === selected && token.id.endsWith(':0'))
      halo.ring(held ? from.copy(held.mesh.position).add(to.set(0, held.u > 0.5 ? 0 : -0.16, 0)) : null)
      const used = prop.taken.reduce((sum, item) => sum + prop!.items[item].w, 0)
      const ratio = prop.capacity === 0 ? 0 : clamp(used / prop.capacity)
      const nextFill = Math.abs(ratio - fill) < 0.004 ? ratio : lerp(fill, ratio, 1 - Math.exp(-8 * delta))
      if (nextFill !== fill) moving = true
      fill = nextFill
      ringFill.geometry.setDrawRange(0, Math.round(fill * 64) * 6 * 6)
      ringFill.visible = fill > 0.01
      from.copy(bag.position).add(to.set(0, -0.34, 1.5))
      labels.put(labels.atlas.slot(`${used}/${prop.capacity}`), from, WIDE, TALL, theme.text)
      labels.end()
      return moving
    },
    pick(x, y, camera) {
      const spots = tokens.filter((token) => token.id.endsWith(':0')).map((token) => ({ id: token.item, at: token.mesh.position }))
      return nearest(spots, 0.38, group, camera, x, y)
    },
    paint(next) {
      theme = next
      halo.material.color.copy(next.text)
      palette.repaint(next)
      ringTrack.material.color.copy(next.muted)
      ringFill.material.color.copy(next.accent)
    },
  }, { pitch: 0.42, yaw: -0.12, turnLimit: 0.7 })
}

const RIGHT = new Vector3(0.24, 0, 0)
const UP = new Vector3(0, 0.15, -0.05)
const WIDE = new Vector3(0.42, 0, 0)
const TALL = new Vector3(0, 0.27, -0.08)

export default createPackScene
