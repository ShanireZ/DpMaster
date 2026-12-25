import { Color } from 'three'
import { describe, expect, it } from 'vitest'
import type { StageContext, StageTheme } from '../kit.ts'
import type { StageNode } from '../nodeKit.ts'
import { lessonFigures, lessonTops, loadLessonTop } from './index.ts'

const NODE_FILES = import.meta.glob<Record<string, () => StageNode[]>>('./*/*.nodes.ts', { eager: true, import: 'NODES' })
const idOf = (path: string) => path.slice(2, -'.nodes.ts'.length)

it('every lesson with nodes is registered, with the same figures and a spoken page top', () => {
  expect(Object.keys(NODE_FILES).map(idOf).toSorted()).toEqual(Object.keys(lessonTops).toSorted())
  for (const [path, nodes] of Object.entries(NODE_FILES)) {
    const id = idOf(path)
    expect(lessonTops[id].length).toBeGreaterThan(10)
    const registered = Object.keys(lessonFigures).filter((figure) => figure.startsWith(`${id}/`)).map((figure) => figure.slice(id.length + 1))
    expect(['top', ...registered].toSorted()).toEqual(Object.keys(nodes).toSorted())
  }
})

describe('lesson scenes', () => {
  const context = { reduced: () => true, idle: () => false } as StageContext
  const theme = new Proxy({ dark: false } as StageTheme, { get: (own, key) => (key === 'dark' ? own.dark : new Color(0x888888)) })
  const scenes = [
    ...Object.entries(loadLessonTop).map(([id, load]) => ({ id: `${id}/top`, load, sizes: [[640, 480], [342, 256]] })),
    ...Object.entries(lessonFigures).map(([id, load]) => ({ id, load, sizes: [[752, 376], [334, 222]] })),
  ]

  it.each(scenes)('$id: every card has its own piece, inside the picture', async ({ load, sizes }) => {
    const { default: create, nodes } = await load()
    const scene = create(context)
    scene.paint(theme)
    for (const [width, height] of sizes) {
      scene.resize(width, height)
      scene.update({ selected: null, replay: 0 })
      scene.tick(0.016)
      nodes.forEach((node, piece) => {
        const at = scene.spot!(piece)
        expect(at.seen, `${node.name} 看得見`).toBe(true)
        expect(Math.abs(at.x), node.name).toBeLessThan(1)
        expect(Math.abs(at.y), node.name).toBeLessThan(1)
      })
      expect(() => scene.spot!(nodes.length)).toThrow()
    }
    scene.dispose()
  })
})
