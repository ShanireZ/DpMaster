import type { StageNode } from '../nodeKit.ts'
import { hero } from '../scenes/hero.ts'
import type { Hero, HeroPalette } from '../scenes/hero.ts'
import type { SculptureOptions } from '../scenes/sculpture.ts'
import type { SceneFactory } from '../kit.ts'
import type { HeroProps } from '../stageTypes.ts'

export type Build = (p: HeroPalette) => Hero
export type Nodes<K extends string> = Record<K, () => StageNode[]>
export interface LessonScene {
  scene: SceneFactory<HeroProps>
  nodes: () => StageNode[]
}

/** 頁首慢慢擺動、四邊留一點呼吸；文章裡的圖不動，邊距留給貼在零件上的字。 */
const TOP: SculptureOptions = { sway: 0.12, floor: null, room: [26, 18, 26, 18] }
const FIGURE: SculptureOptions = { sway: 0, turnLimit: 0.6, floor: -0.68, room: [34, 14, 26, 14] }

/** 一課的頁首與插圖：場景和它的節點說明成對，少一邊就編譯不過。 */
export function lesson<K extends string>(nodes: Nodes<K>, builds: Record<K, readonly [Build, SculptureOptions]>): Record<K, LessonScene> {
  return Object.fromEntries((Object.keys(builds) as K[]).map((name) => {
    const [build, options] = builds[name]
    return [name, { nodes: nodes[name], scene: hero(nodes[name], build, { ...(name === 'top' ? TOP : FIGURE), ...options }) }]
  })) as Record<K, LessonScene>
}
