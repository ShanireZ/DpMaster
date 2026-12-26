import { buildRootedTree, solveTreeDominatingSet } from '../../../../algorithms/tree-dp/index.ts'
import { from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  parent: [-1, 0, 0, 0, 1],
  cost: [5, 3, 4, 6, 2],
  /** 三色樹裡父親塗第幾種顏色來示範。 */
  pick: 0,
}
export const COLOURS = ['红', '绿', '蓝']
const LEFT = ['左孩子涂红', '左孩子涂绿', '左孩子涂蓝']
const RIGHT = ['右孩子涂红', '右孩子涂绿', '右孩子涂蓝']
const PARENT = ['父亲涂红', '父亲涂绿', '父亲涂蓝']

export function solve() {
  return solveTreeDominatingSet(buildRootedTree(DATA.parent, DATA.cost))
}
/** 子樹塗成各色時最多幾個綠點：左孩子帶兩片葉子，右孩子是葉子；父子不同色、兄弟不同色。 */
export function greens(): { rows: [number[], number[], number[]]; pairs: [number, number][] } {
  const own = (colour: number) => (colour === 1 ? 1 : 0)
  const leaf = COLOURS.map((_, colour) => own(colour))
  const join = (left: readonly number[], right: readonly number[]) => COLOURS.map((_, colour) => {
    let best = { value: -1, pair: [0, 0] as [number, number] }
    for (const a of [0, 1, 2]) for (const b of [0, 1, 2]) {
      if (a === colour || b === colour || a === b) continue
      if (left[a] + right[b] > best.value) best = { value: left[a] + right[b], pair: [a, b] }
    }
    return { value: own(colour) + best.value, pair: best.pair }
  })
  const left = join(leaf, leaf).map(({ value }) => value)
  const top = join(left, leaf)
  return { rows: [left, leaf, top.map(({ value }) => value)], pairs: top.map(({ pair }) => pair) }
}

const near = (id: number) => DATA.parent.flatMap((up, other) => (up === id || DATA.parent[id] === other ? [other] : []))

function top(): StageNode[] {
  const { cost } = DATA
  const { guards, ans } = solve()
  return [
    ...cost.map((price, id) => {
      const by = near(id).filter((other) => guards.has(other))
      return node(`路口 ${id + 1}`, guards.has(id) ? `警卫，造价 ${price}` : '看住了', guards.has(id) ? '站在这里，自己和相邻的路口都看得见。' : '自己没有警卫，靠相邻的警卫看住。', [], guards.has(id) ? [] : by.map((other) => from(other, `路口 ${other + 1} 的警卫`)))
    }),
    node('最省造价', ans, '每个路口要么有警卫，要么挨着警卫。', [`${[...guards].map((id) => cost[id]).join(' + ')} = ${ans}`], [...guards].map((id) => from(id, `路口 ${id + 1}：${cost[id]}`))),
  ]
}

function states(): StageNode[] {
  return [
    tagged(node('dp[u][0]', undefined, 'u 自己放警卫，孩子三种状态随便挑最省的。', ['dp[u][0] = c[u] + Σ min(dp[c][0], dp[c][1], dp[c][2])']), '① 自己放警卫', 'down', 'chosen'),
    tagged(node('dp[u][1]', undefined, 'u 没有警卫，至少一个孩子放了。', ['dp[u][1] = dp[u][2] + min(dp[c][0] − min(dp[c][0], dp[c][1]))']), '② 孩子看住它', 'down', 'source'),
    tagged(node('dp[u][2]', undefined, 'u 没有警卫，也不要求它已被看住，留给父亲负责。', ['dp[u][2] = Σ min(dp[c][0], dp[c][1])']), '③ 等父亲来看', 'down', 'invalid'),
  ]
}

function ledger(): StageNode[] {
  return [
    tagged(node('独立集：不选', undefined, 'f[u][0]。自己的事自己就能定。'), '不选', 'down'),
    tagged(node('独立集：选', undefined, 'f[u][1]。孩子都不能选。'), '选', 'down'),
    tagged(node('支配集：放警卫', undefined, 'dp[u][0]。'), '放', 'down'),
    tagged(node('支配集：孩子看住', undefined, 'dp[u][1]。'), '孩子', 'down'),
    tagged(node('支配集：等父亲', undefined, 'dp[u][2]。这一格先记着，等算到父亲再结清。', [], [from(5, '父亲放警卫才算数')]), '等', 'down', 'invalid'),
    tagged(node('父亲', undefined, '只有它放了警卫，第三格才能用；根没有父亲，所以答案不看第三格。'), '父亲来结清', 'up', 'chosen'),
    tagged(node('独立集两态', '2 格', '选或不选就够了。'), '独立集：两态', 'up'),
    tagged(node('支配集三态', '3 格', '多一格，记住还没人看住。'), '支配集：三态', 'up'),
  ]
}

function colour(): StageNode[] {
  const { pick } = DATA
  const { rows, pairs } = greens()
  const [a, b] = pairs[pick]
  return [
    ...[0, 1].flatMap((side) => rows[side].map((value, c) => tagged(node([LEFT, RIGHT][side][c], value, '它的子树里最多几个绿点，先备好。'), `${COLOURS[c]} ${value}`, 'down', c === [a, b][side] ? 'source' : undefined))),
    ...rows[2].map((value, c) => {
      const [x, y] = pairs[c]
      return tagged(node(PARENT[c], value, '孩子的颜色要避开父亲，两个孩子也要不同色。', [`${c === 1 ? 1 : 0} + ${rows[0][x]} + ${rows[1][y]} = ${value}`], [from(x, `${LEFT[x]}：${rows[0][x]}`), from(3 + y, `${RIGHT[y]}：${rows[1][y]}`)]), `${COLOURS[c]} ${value}`, 'up', c === pick ? 'chosen' : undefined)
    }),
  ]
}

export const NODES = { top, states, ledger, colour }
