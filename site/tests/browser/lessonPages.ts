import { existsSync, readdirSync } from 'node:fs'
import { DIAGRAM_NODES } from '../../src/components/stage/diagrams/diagramNodes.ts'
import { LESSON_NODES } from '../../src/components/stage/heroNodes.ts'
import type { StageNode } from '../../src/components/stage/nodeKit.ts'

export interface LessonPage {
  route: string
  top: () => StageNode[]
  /** 插圖的 data-diagram 與節點說明，順序不拘。 */
  figures: Record<string, () => StageNode[]>
}

/** 先做的七課，插圖的編號只帶家族字母。 */
const SAMPLE = { 'a/01': 'a', 'b/lcs': 'b', 'c/stone': 'c', 'd/grid': 'd', 'e/basic': 'e', 'f/select': 'f', 'g/board': 'g' } as const

const root = new URL('../../src/components/stage/lessons/', import.meta.url)
const files = Object.values(SAMPLE).flatMap((family) => {
  const folder = new URL(`${family}/`, root)
  return existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.nodes.ts')).map((name) => `${family}/${name.slice(0, -'.nodes.ts'.length)}`) : []
})
const loaded = await Promise.all(files.map(async (id) => {
  const { NODES } = await import(new URL(`${id}.nodes.ts`, root).href) as { NODES: Record<string, () => StageNode[]> }
  const { top, ...figures } = NODES
  return { route: `/part/${id}`, top, figures: Object.fromEntries(Object.entries(figures).map(([name, nodes]) => [`${id}/${name}`, nodes])) }
}))

export const LESSON_PAGES: LessonPage[] = [
  ...Object.entries(SAMPLE).map(([id, family]) => ({
    route: `/part/${id}`,
    top: LESSON_NODES[id as keyof typeof SAMPLE],
    figures: Object.fromEntries(Object.entries(DIAGRAM_NODES).filter(([name]) => name.startsWith(`${family}/`))),
  })),
  ...loaded,
]

/** 依家族分組，讓每個測試只走一個家族的頁面。 */
export const FAMILIES = Object.values(SAMPLE).map((family) => ({
  family,
  pages: LESSON_PAGES.filter(({ route }) => route.startsWith(`/part/${family}/`)),
}))
