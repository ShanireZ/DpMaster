import type { LoadHero } from '../heroScenes.ts'
import { lessonFigures } from '../lessons/index.ts'
import type { LessonFigureId } from '../lessons/index.ts'
import type { DiagramId as SampleId } from './diagramNodes.ts'

export type DiagramId = SampleId | LessonFigureId

type Module = { SCENES: Partial<Record<SampleId, Awaited<ReturnType<LoadHero>>['default']>> }

const diagram = (id: SampleId, load: () => Promise<Module>): LoadHero => async () => {
  const [{ SCENES }, { DIAGRAM_NODES }] = await Promise.all([load(), import('./diagramNodes.ts')])
  return { default: SCENES[id]!, nodes: DIAGRAM_NODES[id]() }
}

const family = <Id extends SampleId>(ids: readonly Id[], load: () => Promise<Module>) =>
  Object.fromEntries(ids.map((id) => [id, diagram(id, load)])) as Record<Id, LoadHero>

/** 載入函式必須是穩定的參考；一課的圖共用一個模組。 */
export const DIAGRAMS: Record<DiagramId, LoadHero> = {
  ...lessonFigures,
  ...family(['a/setup', 'a/decision', 'a/bug'], () => import('./scenesA.ts')),
  ...family(['b/setup', 'b/decision', 'b/backtrack', 'b/lis'], () => import('./scenesB.ts')),
  ...family(['c/setup', 'c/split', 'c/length'], () => import('./scenesC.ts')),
  ...family(['d/setup', 'd/square', 'd/paths'], () => import('./scenesD.ts')),
  ...family(['e/brute', 'e/passes', 'e/move'], () => import('./scenesE.ts')),
  ...family(['f/postorder', 'f/decision', 'f/contrast'], () => import('./scenesF.ts')),
  ...family(['g/mask', 'g/check', 'g/legal', 'g/cannon'], () => import('./scenesG.ts')),
}
