import { solveScoreTree } from '../../../../algorithms/score-tree/index.ts'
import { from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  scores: [5, 7, 1, 2, 10],
  /** 圖說的那段區間（0-based）和它的根。 */
  part: { lo: 1, hi: 3, root: 2 },
}
export const run = () => solveScoreTree(DATA.scores)

export interface Branch { id: number; lo: number; hi: number; parent: number; left: number | null; right: number | null }
/** 最優二叉樹：下標就是中序位置。 */
export function shape(): Branch[] {
  const { root, n } = run()
  const out: Branch[] = []
  const walk = (lo: number, hi: number, parent: number): number | null => {
    if (lo > hi) return null
    const id = root[lo][hi]
    out[id] = { id, lo, hi, parent, left: walk(lo, id - 1, id), right: walk(id + 1, hi, id) }
    return id
  }
  walk(0, n - 1, -1)
  return out
}
const named = (id: number) => `节点 ${id + 1}`
const span = (lo: number, hi: number) => `[${lo + 1}, ${hi + 1}]`

function top(): StageNode[] {
  const { dp } = run()
  const n = DATA.scores.length
  return [
    ...shape().map(({ id, lo, hi, left, right }) => {
      const [a, b] = [left === null ? 1 : dp[lo][id - 1], right === null ? 1 : dp[id + 1][hi]]
      return node(`${named(id)}的子树`, dp[lo][hi], lo === hi ? '叶子，子树的加分就是它自己的分数。' : `它盖住中序区间 ${span(lo, hi)}。`, lo === hi ? [`dp${span(lo, hi)} = ${dp[lo][hi]}`] : ['左 × 右 + 自己的分数', `${a} × ${b} + ${DATA.scores[id]} = ${dp[lo][hi]}`], [
        ...(left === null ? [] : [from(left, `左子树 ${a}`)]),
        ...(right === null ? [] : [from(right, `右子树 ${b}`)]),
        from(n + id, `分数 ${DATA.scores[id]}`),
      ])
    }),
    ...DATA.scores.map((score, i) => node(`${named(i)}的分数`, score, '中序位置固定不动，树长在它们上面。')),
  ]
}

function root(): StageNode[] {
  const { id } = shape().find(({ parent }) => parent < 0)!
  const n = DATA.scores.length
  return [
    ...DATA.scores.map((score, i) => tagged(node(named(i), score, i === id ? '选它当根，序列就在这里分成两半。' : i < id ? '在根的左边，只能进左子树。' : '在根的右边，只能进右子树。'), i === id ? `选 ${i + 1} 当根` : String(i + 1), i === id ? 'up' : 'on', i === id ? 'accent' : undefined)),
    tagged(node('左子树', undefined, `根左边的 1 到 ${id}，全在左子树里。`, [], Array.from({ length: id }, (_, i) => from(i, named(i)))), '左子树', 'on', 'chosen'),
    tagged(node('右子树', undefined, `根右边的 ${id + 2} 到 ${n}，全在右子树里。`, [], Array.from({ length: n - id - 1 }, (_, i) => from(id + 1 + i, named(id + 1 + i)))), '右子树', 'on', 'chosen'),
  ]
}

function interval(): StageNode[] {
  const { lo, hi, root: middle } = DATA.part
  const n = DATA.scores.length
  const inside = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
  return [
    ...DATA.scores.map((_, i) => tagged(node(`中序第 ${i + 1} 个`, i + 1, i >= lo && i <= hi ? '在这段区间里。' : '不在这段区间里。'), String(i + 1), 'on', i >= lo && i <= hi ? 'chosen' : undefined)),
    tagged(node(`区间 ${span(lo, hi)}`, undefined, '连续的一段，正好建成一棵子树。', [], inside.map((i) => from(i, `第 ${i + 1} 个`))), `区间 ${span(lo, hi)}`, 'down', 'accent'),
    ...inside.map((i) => tagged(node(i === middle ? `根 ${i + 1}` : `节点 ${i + 1}`, undefined, i === middle ? '左边的归左子树，右边的归右子树。' : i < middle ? '在根的左边，是左子树。' : '在根的右边，是右子树。', [], [from(i, `中序第 ${i + 1} 个`), ...(i === middle ? [from(n + 1, '左子树'), from(n + 1 + hi - lo, '右子树')] : [])]), i === middle ? `根 ${i + 1}` : String(i + 1), i === middle ? 'up' : 'on', i === middle ? 'accent' : undefined)),
  ]
}

/** 整段 [1, n] 的轉移：左 × 右 + 根。 */
export function joint() {
  const { dp, root: roots, n } = run()
  const id = roots[0][n - 1]
  return { id, left: dp[0][id - 1], right: dp[id + 1][n - 1], score: DATA.scores[id], total: dp[0][n - 1], n }
}
function transition(): StageNode[] {
  const { id, left, right, score, total, n } = joint()
  return [
    tagged(node(`左子树 ${span(0, id - 1)}`, left, '根左边那段的最大加分。空的话记 1。'), `左子树 ${left}`, 'up', 'chosen'),
    tagged(node(`右子树 ${span(id + 1, n - 1)}`, right, '根右边那段的最大加分。空的话记 1。'), `右子树 ${right}`, 'up', 'chosen'),
    tagged(node(`根 ${id + 1} 的分数`, score, '根自己的分数，最后加上去。'), `根 ${score}`, 'up'),
    tagged(node(`dp${span(0, n - 1)}`, total, '每个节点都试着当根，留下最大的。', ['左子树 × 右子树 + 根的分数', `${left} × ${right} + ${score} = ${total}`], [from(0, `左子树 ${left}`), from(1, `右子树 ${right}`), from(2, `根 ${score}`)]), `${left} × ${right} + ${score} = ${total}`, 'up', 'accent'),
  ]
}

export const NODES = { top, root, interval, transition }
