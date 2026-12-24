import { Group, Mesh, MeshBasicMaterial, TorusGeometry, Vector3 } from 'three'
import { clamp, easeInOut, LabelField, lerp } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import type { PropSceneProps } from '../stageTypes.ts'
import { backpack, itemGeometry, Palette, tray } from './pieces.ts'
import { sculptureScene } from './sculpture.ts'

interface Token {
  id: string
  item: number
  mesh: Mesh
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
  const wood = palette.paper((c) => c.copy(theme.surface).lerp(theme.accentDeep, 0.4))
  const goods = palette.paper((c) => c.copy(theme.accent).lerp(theme.text, theme.dark ? 0.18 : 0))
  const twin = palette.paper((c) => c.copy(theme.invalid))

  const group = new Group()
  const bag = backpack(palette, body, trim, inside)
  const plate = tray(palette, wood, 1, 0.62)
  const ringTrack = new Mesh(new TorusGeometry(1.34, 0.03, 5, 64), new MeshBasicMaterial({ transparent: true, opacity: 0.25 }))
  const ringFill = new Mesh(new TorusGeometry(1.34, 0.065, 6, 64), new MeshBasicMaterial())
  for (const ring of [ringTrack, ringFill]) ring.rotation.set(-Math.PI / 2, 0, 0)
  const labels = new LabelField(12)
  void labels.atlas.settleFonts().then(context.invalidate)
  group.add(bag, plate, ringTrack, ringFill, labels)

  let prop: PropSceneProps<'pack'>['prop'] | null = null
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
    return out.set(Math.cos(angle) * radius * 1.3, 1.92 + Math.floor(slot / 5) * 0.34, Math.sin(angle) * radius * 0.7).add(bag.position)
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
        token = { id, item, mesh: palette.carve(itemGeometry(item, 0.25), copy ? twin : goods), u: 0, goal: 0, slot: 0 }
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
      plate.scale.set(1.3, 1, (prop?.items.length ?? 1) > 4 ? 1.35 : 0.9)
      ringTrack.position.copy(bag.position).add(from.set(0, 0.04, 0))
      ringFill.position.copy(ringTrack.position)
      return portrait ? { width: 3.5, height: 5.4, y: 1.78 } : { width: 6.4, height: 4.5, y: 0.55 }
    },
    update(next: PropSceneProps<'pack'>) {
      const nextSignature = JSON.stringify(next.prop.items)
      if (nextSignature !== signature) {
        signature = nextSignature
        for (const token of tokens.splice(0)) {
          group.remove(token.mesh)
          token.mesh.geometry.dispose()
        }
      }
      prop = next.prop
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
          from.add(to.set(0, -0.2, 0.56))
          labels.put(labels.atlas.slot(`${token.item + 1}`), from, RIGHT, UP, considered ? theme.current : theme.accent)
        }
      }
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
    paint(next) {
      theme = next
      palette.repaint()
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
