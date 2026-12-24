import type { PartId } from '../../data/catalog.ts'
import type { StageNode } from './heroNodes.ts'
import type { SceneFactory } from './kit.ts'
import type { HeroProps } from './stageTypes.ts'

/** 立體畫面與它每個節點的來歷一起下載。 */
export type LoadHero = () => Promise<{ default: SceneFactory<HeroProps>; nodes: StageNode[] }>

/** 載入函式必須是穩定的參考：StageCanvas 以它判斷要不要換場景。 */
export const loadHomeScene: LoadHero = async () => {
  const [scene, { homeNodes }] = await Promise.all([import('./scenes/home.ts'), import('./heroNodes.ts')])
  return { default: scene.default, nodes: homeNodes() }
}

const family = (id: PartId): LoadHero => async () => {
  const [{ FAMILY_SCENES }, { FAMILY_NODES }] = await Promise.all([import('./scenes/family.ts'), import('./heroNodes.ts')])
  return { default: FAMILY_SCENES[id], nodes: FAMILY_NODES[id]() }
}

export const loadFamilyScene: Record<PartId, LoadHero> = {
  a: family('a'), b: family('b'), c: family('c'), d: family('d'), e: family('e'), f: family('f'), g: family('g'),
}

const LESSONS = ['a/01', 'b/lcs', 'c/stone', 'd/grid', 'e/basic', 'f/select', 'g/board'] as const

/** 還沒有立體頁首的課不在這張表裡，頁面就沿用原圖。 */
export const loadLessonScene: Partial<Record<string, LoadHero>> = Object.fromEntries(LESSONS.map((id): [string, LoadHero] => [
  id,
  async () => {
    const [{ LESSON_SCENES }, { LESSON_NODES }] = await Promise.all([import('./scenes/lesson.ts'), import('./heroNodes.ts')])
    return { default: LESSON_SCENES[id], nodes: LESSON_NODES[id]() }
  },
]))
