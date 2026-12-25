import type { LoadHero } from '../heroScenes.ts'
import type { LessonScene } from './kit.ts'

interface Entry {
  /** 頁首畫面在演什麼：給螢幕閱讀器，也進公開的 Markdown 版本。 */
  top: string
  figures: readonly string[]
  load: () => Promise<{ default: Record<string, LessonScene> }>
}

const LESSONS = {
  'a/complete': {
    top: '同一种物品沿容量轨道从小到大反复转移，晶柱一次比一次高',
    figures: ['setup', 'reuse'],
    load: () => import('./a/complete.ts'),
  },
  'a/multiple': {
    top: '十三件原物按一、二、四、余六捆成四包，任选几包就能凑出每一种件数',
    figures: ['setup', 'split', 'naive'],
    load: () => import('./a/multiple.ts'),
  },
  'a/group': {
    top: '三个物品组各有一个铜圈，每组至多圈住一件送进背包',
    figures: ['setup', 'transition', 'order'],
    load: () => import('./a/group.ts'),
  },
  'a/mixed': {
    top: '只有一件、无限件和有限件三种物品，汇入同一条容量轨道',
    figures: ['setup', 'dispatch', 'trace'],
    load: () => import('./a/mixed.ts'),
  },
  'a/cost2d': {
    top: '两层状态平面上下相叠，来源格同时退掉两种费用后到达目标格',
    figures: ['setup', 'dimension', 'decision'],
    load: () => import('./a/cost2d.ts'),
  },
  'a/dep': {
    top: '两件附件用锁链拴在主件上，展开成四种搭配，铜圈只圈住一种',
    figures: ['setup', 'reduce', 'transition'],
    load: () => import('./a/dep.ts'),
  },
  'a/variant': {
    top: '同一份物品分别用取最大、相加和取或回答三个不同的问题',
    figures: ['operators', 'count', 'undo'],
    load: () => import('./a/variant.ts'),
  },
  'a/fractional': {
    top: '物品按单位价值从高到低装进量槽，最后一件被切开填满',
    figures: ['divisible', 'exchange', 'greedy'],
    load: () => import('./a/fractional.ts'),
  },
  'b/path': {
    top: '四层数字塔从塔底往上算，每格接下面两格里较大的一个，最亮的一条路通到塔顶',
    figures: ['setup', 'decision', 'grid'],
    load: () => import('./b/path.ts'),
  },
  'b/maxseg': {
    top: '正负数挂在石梁上，下排的和一路接续，欠债时立界石重新起头',
    figures: ['setup', 'decision', 'ring'],
    load: () => import('./b/maxseg.ts'),
  },
  'b/lis': {
    top: '后排是原来的数，前排石片叠出以它结尾的长度，一条链越接越高',
    figures: ['setup', 'decision', 'patience'],
    load: () => import('./b/lis.ts'),
  },
  'b/edit': {
    top: '距离表像一片起伏的地形，删、插、改三种颜色的步子从左上角走到右下角',
    figures: ['setup', 'transition', 'weighted'],
    load: () => import('./b/edit.ts'),
  },
  'b/fsm': {
    top: '选与不选两条平行轨道，最好的一条路在两轨之间来回换',
    figures: ['setup', 'transition', 'stock'],
    load: () => import('./b/fsm.ts'),
  },
  'b/count': {
    top: '石阶一级比一级高，每一级的走法数由前两级汇合而成',
    figures: ['swap', 'stairs', 'partition'],
    load: () => import('./b/count.ts'),
  },
  'c/ring': {
    top: '石轮沿着长轨滚两圈，把一圈石堆接成首尾相连的两份',
    figures: ['setup', 'unroll', 'windows'],
    load: () => import('./c/ring.ts'),
  },
  'c/palindrome': {
    top: '台阶向中间升高，两侧对称的棋形一对对由拱连起来',
    figures: ['setup', 'collapse', 'insert'],
    load: () => import('./c/palindrome.ts'),
  },
  'c/tree': {
    top: '二叉树悬在中序长桌上方，每个节点垂下一根铜索，落在自己的位置',
    figures: ['root', 'interval', 'transition'],
    load: () => import('./c/tree.ts'),
  },
  'c/merge': {
    top: '相等的两块并成上面更大的一块，一层层垒成塔',
    figures: ['ends', 'shrink', 'pair'],
    load: () => import('./c/merge.ts'),
  },
  'd/matpow': {
    top: '矩阵每自乘一次就折厚一倍，状态依次穿过选中的几叠，跳过用不到的那一叠',
    figures: ['explode', 'step', 'square', 'rows'],
    load: () => import('./d/matpow.ts'),
  },
  'e/distsum': {
    top: '六个村各住着一些人，集合点沿着路挪向总路程最短的那个村',
    figures: ['setup', 'brute', 'coef'],
    load: () => import('./e/distsum.ts'),
  },
  'e/inout': {
    top: '子树从树里抽出来，里面一段、外面一段，叠起来就是到所有点的距离和',
    figures: ['split', 'passes'],
    load: () => import('./e/inout.ts'),
  },
  'e/center': {
    top: '把树从中心拎起来，垂下来的层数最少',
    figures: ['ecc', 'arms'],
    load: () => import('./e/center.ts'),
  },
  'f/knapsack': {
    top: '苹果树只留三条枝，剪掉苹果少的一枝，留下的枝一路连到根',
    figures: ['tables', 'bridge', 'forest'],
    load: () => import('./f/knapsack.ts'),
  },
  'f/diameter': {
    top: '两条最深的孩子链在根拐弯接成直径，沿路的点权平铺在量槽里',
    figures: ['ridge', 'best', 'centroid'],
    load: () => import('./f/diameter.ts'),
  },
  'f/cover': {
    top: '五个路口只立两座哨塔，光从塔顶照到相邻的路口，没有一个漏掉',
    figures: ['states', 'ledger', 'colour'],
    load: () => import('./f/cover.ts'),
  },
  'f/count': {
    top: '两个中间点的邻居两两搭起拱，每道拱是一对距离为二的点',
    figures: ['pairs', 'around', 'bracket'],
    load: () => import('./f/count.ts'),
  },
  'g/tsp': {
    top: '沿着街道走遍四个点，走到哪个点，前排对应的那一位就亮起来',
    figures: ['state', 'move', 'mask', 'loop'],
    load: () => import('./g/tsp.ts'),
  },
  'g/cover': {
    top: '两块盖板拼满四格，全包的那一块更贵，搁在后面没用上',
    figures: ['masks', 'full', 'choice'],
    load: () => import('./g/cover.ts'),
  },
  'g/subset': {
    top: '七级石阶，每级是一个子集；不在母集里的那一位被链子封住，始终空着',
    figures: ['hops', 'mother', 'remainder'],
    load: () => import('./g/subset.ts'),
  },
  'g/plug': {
    top: '网格上铺到一半的回路，铜色折线是轮廓线，线头写成左右括号',
    figures: ['contour', 'brackets'],
    load: () => import('./g/plug.ts'),
  },
} as const satisfies Record<string, Entry>

type Lessons = typeof LESSONS
export type LessonFigureId = { [L in keyof Lessons]: `${L}/${Lessons[L]['figures'][number]}` }[keyof Lessons]

const scene = (load: Entry['load'], name: string): LoadHero => async () => {
  const { scene: factory, nodes } = (await load()).default[name]
  return { default: factory, nodes: nodes() }
}

const entries = Object.entries(LESSONS) as [string, Entry][]
export const lessonTops: Record<string, string> = Object.fromEntries(entries.map(([id, { top }]) => [id, top]))
/** 載入函式必須是穩定的參考：StageCanvas 以它判斷要不要換場景。 */
export const loadLessonTop: Record<string, LoadHero> = Object.fromEntries(entries.map(([id, { load }]) => [id, scene(load, 'top')]))
export const lessonFigures = Object.fromEntries(entries.flatMap(([id, { figures, load }]) => (
  figures.map((name) => [`${id}/${name}`, scene(load, name)])
))) as Record<LessonFigureId, LoadHero>
