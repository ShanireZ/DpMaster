import type { PartId } from '../../data/catalog.ts'
import type { SceneFactory } from './kit.ts'
import { lessonTops, loadLessonTop } from './lessons/index.ts'
import type { StageNode } from './nodeKit.ts'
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

/** 有立體頁首的課，以及畫面的文字說明：給螢幕閱讀器，也進公開的 Markdown 版本。 */
const LESSONS = {
  'a/01': '物品在取与不取之间分叉，较优状态进入容量轨道',
  'b/lcs': '两条序列轨道用保持相对次序的匹配桥连接',
  'c/stone': '区间在分割点拆成左右两段，两侧合并代价共同汇入完整区间',
  'd/grid': '多个合法来源格汇入当前格，同时标出最大正方形与双路径冲突区域',
  'e/basic': '第一次扫描从子树向根汇总，第二次扫描把父侧信息回传给子节点',
  'f/select': '节点的选与不选状态沿父子边形成互斥约束',
  'g/board': '合法行掩码在相邻棋盘行之间转移，并排除互相冲突的状态',
} as const
type HeroLesson = keyof typeof LESSONS

export const lessonSceneLabel: Partial<Record<string, string>> = { ...LESSONS, ...lessonTops }

/** 還沒有立體頁首的課不在這張表裡，頁面就沿用原圖。 */
export const loadLessonScene: Partial<Record<string, LoadHero>> = { ...loadLessonTop, ...Object.fromEntries((Object.keys(LESSONS) as HeroLesson[]).map((id): [string, LoadHero] => [
  id,
  async () => {
    const [{ LESSON_SCENES }, { LESSON_NODES }] = await Promise.all([import('./scenes/lesson.ts'), import('./heroNodes.ts')])
    return { default: LESSON_SCENES[id], nodes: LESSON_NODES[id]() }
  },
])) }
