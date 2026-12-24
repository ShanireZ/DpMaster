import { PART_IDS } from './stageTypes.ts'
import type { StagePart } from './stageTypes.ts'
import type { SceneFactory } from './kit.ts'

type LoadHero = () => Promise<{ default: SceneFactory<null> }>

/** 載入函式必須是穩定的參考：StageCanvas 以它判斷要不要換場景。 */
export const loadFamilyScene = Object.fromEntries(PART_IDS.map((id) => [
  id,
  async () => ({ default: (await import('./scenes/family.ts')).FAMILY_SCENES[id] }),
])) as Record<StagePart, LoadHero>

const LESSONS = ['a/01', 'b/lcs', 'c/stone', 'd/grid', 'e/basic', 'f/select', 'g/board'] as const

/** 還沒有立體頁首的課不在這張表裡，頁面就沿用原圖。 */
export const loadLessonScene: Partial<Record<string, LoadHero>> = Object.fromEntries(LESSONS.map((id) => [
  id,
  async () => ({ default: (await import('./scenes/lesson.ts')).LESSON_SCENES[id] }),
]))
