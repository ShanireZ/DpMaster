import { solveZeroOneKnapsack } from '../../../algorithms/knapsack/index.ts'
import { solveLcs } from '../../../algorithms/lcs/index.ts'
import { solveLis } from '../../../algorithms/lis/index.ts'
import { solveMaxSquare } from '../../../algorithms/max-square/index.ts'
import { solveStoneMerge } from '../../../algorithms/stone-merge/index.ts'
import { add, from, node } from '../heroNodes.ts'
import type { StageNode } from '../heroNodes.ts'

/**
 * 文章裡每張圖的零件：卡片內容與貼在零件上的字同一份。數值由演算法算出，
 * 輸入與圖說寫的完全相同；編號就是場景裡零件的編號。
 */
export const DATA = {
  setup: { items: [{ w: 2, v: 3 }, { w: 3, v: 4 }, { w: 4, v: 5 }], capacity: 8 },
  bug: { w: 2, v: 3, columns: [0, 2, 4, 6] },
  pair: { first: 'ABCBDAB', second: 'BDCAB' },
  back: { first: 'ABCB', second: 'BDCB' },
  permutation: [2, 4, 1, 5, 3],
  piles: { values: [7, 6, 5, 4], merge: 1 },
  square: [[1, 0, 1, 1, 0], [1, 1, 1, 1, 0], [0, 1, 1, 1, 1], [1, 1, 1, 1, 1]],
  /** 示範短板的一格：三個來源不一樣長（0 起算）。 */
  corner: { r: 2, c: 3 },
  walk: {
    size: 4,
    step: 3,
    routes: [
      [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [3, 2], [3, 3]],
      [[0, 0], [0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [3, 3]],
    ],
  },
  passes: { parent: [-1, 0, 0, 1, 1, 2, 2] },
  move: { n: 8, size: 3 },
  order: { parent: [-1, 0, 0, 1, 1], turn: [3, 4, 1, 2, 0] as readonly number[] },
  contrast: { parent: [-1, 0, 0, 2], independent: [1, 3], cover: [0, 2] },
  row: 0b00101,
  check: { above: 0b01010, row: 0b10010 },
  legal: [1, 0, 1],
  cannon: [[1, 0, 0, 0, 1, 0], [0, 0, 1, 0, 0, 0], [0, 1, 0, 0, 0, 1]],
} as const

type Tag = NonNullable<StageNode['tag']>
const tagged = (base: StageNode, text: string, side: Tag['side'] = 'on', tone?: Tag['tone']): StageNode =>
  ({ ...base, tag: { text, side, ...(tone ? { tone } : {}) } })
const n = node
const has = (mask: number, c: number) => ((mask >> c) & 1) === 1

/* ---------- 01 背包 ---------- */

function setup(): StageNode[] {
  const { items, capacity } = DATA.setup
  return [
    ...items.map(({ w, v }, i) => tagged(n(`物品 ${i + 1}`, `v/w = ${Number((v / w).toFixed(2))}`, `脚下的石片有几层就有多重：${w} 层。`, [`w = ${w}`, `v = ${v}`]), `w=${w} v=${v}`, 'up')),
    tagged(n('背包', `容量 ${capacity}`, `最多装 ${capacity} 份重量。三件一共重 ${items.reduce((sum, item) => sum + item.w, 0)}，不能全带。`, [`Σ w ≤ ${capacity}`]), `容量 m=${capacity}`, 'up', 'accent'),
  ]
}

function decision(): StageNode[] {
  return [
    tagged(n('f[i−1][j−w]', undefined, '取第 i 件之前，得先腾出 w 的容量，所以从更小的容量接过来。'), 'f[i−1][j−w]', 'up'),
    tagged(n('f[i−1][j]', undefined, '不取第 i 件：前 i 件的最优就是前 i−1 件的最优，容量不变。'), 'f[i−1][j]', 'up'),
    tagged(n('第 i 件', '+v', '取它，价值增加 v。前提是容量够：j ≥ w。', [], [from(0, '腾出 w 之后的旧值')]), '取 +v', 'left', 'source'),
    tagged(n('f[i][j]', 'max(两者)', '两条路都算出来，留下较大的那个。', ['f[i][j] = max(f[i−1][j], f[i−1][j−w] + v)'], [
      from(1, '不取：f[i−1][j]'), from(2, '取：f[i−1][j−w] + v'),
    ]), 'f[i][j] = max', 'down', 'accent'),
    tagged(n('不取第 i 件', undefined, '容量和价值都不变，旧值原样落下来。', [], [from(1, '原样照搬')]), '不取', 'right'),
  ]
}

/** 同一件物品一輪更新之後的一行：逆推只讀舊值，正推會讀到本輪剛寫的值。 */
export function bugRows(): { reverse: number[]; forward: number[] } {
  const { w, v, columns } = DATA.bug
  const last = columns.at(-1)!
  const forward = Array.from({ length: last + 1 }, () => 0)
  for (let j = w; j <= last; j++) forward[j] = Math.max(forward[j], forward[j - w] + v)
  return {
    reverse: columns.map((j) => solveZeroOneKnapsack([{ w, v }], j).value),
    forward: columns.map((j) => forward[j]),
  }
}

function forwardBug(): StageNode[] {
  const { v, columns } = DATA.bug
  const { reverse, forward } = bugRows()
  return [
    ...columns.map((j, i) => tagged(n(`逆推 f[${j}]`, reverse[i], i === 0 ? '容量 0，什么都装不下。' : `从大容量往小推，读到的 f[${columns[i - 1]}] 还是装它之前的旧值 0。`, i === 0 ? [] : [`f[${j}] = 0 + ${v} = ${reverse[i]}`]), String(reverse[i]))),
    ...columns.map((j, i) => tagged(n(`正推 f[${j}]`, forward[i], i === 0 ? '容量 0，什么都装不下。' : `读到的 f[${columns[i - 1]}] 这一轮刚更新过，同一件物品又装了一次，共 ${i} 次。`, i === 0 ? [] : [`f[${j}] = f[${columns[i - 1]}] + ${v} = ${forward[i]}`], i === 0 ? [] : [from(4 + i - 1, `f[${columns[i - 1]}] = ${forward[i - 1]}，本轮新值`)]), String(forward[i]), 'on', i > 1 ? 'invalid' : undefined)),
    tagged(n('逆推', '正确', '每一格只装这件物品一次。'), '逆推 ✓', 'up', 'chosen'),
    tagged(n('正推', '错误', `一路 +${v}，同一件被装了 ${columns.length - 1} 次。`), '正推 ✗', 'up', 'invalid'),
  ]
}

/* ---------- LCS ---------- */

export const matches = ({ first, second }: { first: string; second: string }) =>
  solveLcs(first, second).path.filter((cell) => cell.matched).map((cell) => ({ a: cell.row - 1, b: cell.column - 1 })).toSorted((one, other) => one.a - other.a)

function lcsSetup(): StageNode[] {
  const { first, second } = DATA.pair
  const kept = matches(DATA.pair)
  const letter = (name: string, i: number, text: string, k: number) => tagged(
    n(`${name}[${i + 1}]`, text, k < 0 ? '这条公共子序列没有用到它。' : `和另一串的 ${text} 配成第 ${k + 1} 对。`, [], k < 0 ? [] : [from(k, `第 ${k + 1} 对`)]),
    text, 'on', k < 0 ? undefined : 'accent',
  )
  return [
    ...kept.map(({ a, b }, k) => n(`第 ${k + 1} 对`, first[a], `A 的第 ${a + 1} 个配 B 的第 ${b + 1} 个。两边的位置都比前一对更靠后，所以连线不交叉。`, [], k === 0 ? [] : [from(k - 1, `第 ${k} 对：A[${kept[k - 1].a + 1}]、B[${kept[k - 1].b + 1}]`)])),
    ...Array.from(first, (text, i) => letter('A', i, text, kept.findIndex((pair) => pair.a === i))),
    ...Array.from(second, (text, i) => letter('B', i, text, kept.findIndex((pair) => pair.b === i))),
  ]
}

function lcsDecision(): StageNode[] {
  return [
    tagged(n('dp[i−1][j−1]', undefined, '两串各退一格之后的答案。'), 'dp[i−1][j−1]', 'up', 'chosen'),
    tagged(n('dp[i][j]', 'A[i] = B[j]', '末位相等：把这一对配上，长度加 1。', ['dp[i][j] = dp[i−1][j−1] + 1'], [from(0, '左上：两串各退一格')]), '相等：左上 + 1', 'down', 'chosen'),
    tagged(n('dp[i−1][j]', undefined, '丢掉 A 的末位。'), 'dp[i−1][j]', 'up', 'source'),
    tagged(n('dp[i][j−1]', undefined, '丢掉 B 的末位。'), 'dp[i][j−1]', 'down', 'source'),
    tagged(n('dp[i][j]', 'A[i] ≠ B[j]', '末位不等：至少有一个用不上，两种丢法取较大者。', ['dp[i][j] = max(dp[i−1][j], dp[i][j−1])'], [from(2, '上：丢 A 末位'), from(3, '左：丢 B 末位')]), '不等：max(上, 左)', 'down', 'source'),
  ]
}

/** 回溯經過的格子，由右下走到邊界。 */
export const backPath = () => solveLcs(DATA.back.first, DATA.back.second).path

function backtrack(): StageNode[] {
  const { first, second } = DATA.back
  const { table, path } = solveLcs(first, second)
  const wide = second.length + 1
  return table.flatMap((row, r) => row.map((value, c) => {
    const at = path.findIndex((cell) => cell.row === r && cell.column === c)
    const name = `dp[${r}][${c}]`
    if (r === 0 || c === 0) return tagged(n(name, value, '空串和任何串的公共子序列长度都是 0。'), String(value))
    const equal = first[r - 1] === second[c - 1]
    const up = table[r - 1][c]
    const left = table[r][c - 1]
    const base = n(
      name, value,
      at < 0 ? '回溯没有经过这一格。' : path[at].matched ? `末位都是 ${first[r - 1]}：斜着退一格，摘下这个字符。` : '末位不等：直着退一格，不摘字符。',
      equal ? [`= dp[${r - 1}][${c - 1}] + 1 = ${value}`] : [`= max(${up}, ${left}) = ${value}`],
      equal ? [from((r - 1) * wide + c - 1, `左上 ${table[r - 1][c - 1]}`)] : [from((r - 1) * wide + c, `上 ${up}`, up >= left), from(r * wide + c - 1, `左 ${left}`, left > up)],
    )
    return tagged(base, String(value), 'on', at >= 0 && path[at].matched ? 'chosen' : undefined)
  })).concat([
    ...Array.from(first, (text, i) => tagged(n(`A[${i + 1}]`, text, '这一行看到 A 的这个字符为止。'), text, 'on', 'accent')),
    ...Array.from(second, (text, i) => tagged(n(`B[${i + 1}]`, text, '这一列看到 B 的这个字符为止。'), text, 'on', 'accent')),
  ])
}

export const rising = () => solveLis(DATA.permutation)

function permToLis(): StageNode[] {
  const { indices, lengths, previous } = rising()
  return DATA.permutation.map((value, i) => {
    const k = indices.indexOf(i)
    return tagged(n(`B[${i + 1}] = ${value}`, `位置 ${value}`, `${value} 在 A 里排第 ${value} 个，柱子就有 ${value} 层。${k < 0 ? '' : '它在这条最长上升子序列里。'}`, [
      `以它结尾的最长上升长度 = ${lengths[i]}`,
    ], previous[i] < 0 ? [] : [from(previous[i], `前一根更矮的柱子：${DATA.permutation[previous[i]]}`)]), String(value), 'up', k < 0 ? undefined : 'chosen')
  })
}

/* ---------- 石子合并 ---------- */

function mergeSetup(): StageNode[] {
  const { values, merge } = DATA.piles
  const pair = [values[merge], values[merge + 1]]
  return [
    ...values.map((value, i) => tagged(n(`第 ${i} 堆`, value, i === merge || i === merge + 1 ? '这一步要和旁边那堆合并。' : '这一步不动。只有相邻的两堆才能合并。'), String(value), 'down')),
    tagged(n('合并后', add(pair), `第 ${merge}、${merge + 1} 堆并成一堆，代价是两堆之和。`, [`${add(pair)} = ${pair[0] + pair[1]}`], pair.map((value, k) => from(merge + k, `第 ${merge + k} 堆：${value}`))), `${pair.join('+')}=${pair[0] + pair[1]}`, 'up', 'accent'),
  ]
}

function intervalSplit(): StageNode[] {
  const { values } = DATA.piles
  const { costs, splits } = solveStoneMerge(values)
  const last = values.length - 1
  const k = splits[0][last]
  const parts = [costs[0][k]!, costs[k + 1][last]!, add(values)]
  return [
    tagged(n('dp[l][k]', parts[0], '左半已经并成一堆，这是它花掉的代价。'), 'dp[l][k]', 'left', 'chosen'),
    tagged(n('dp[k+1][r]', parts[1], '右半已经并成一堆，这是它花掉的代价。'), 'dp[k+1][r]', 'right', 'chosen'),
    tagged(n('sum(l..r)', values.reduce((sum, value) => sum + value, 0), '最后一并的代价是整段的石子总和，和 k 断在哪里无关。', [`${parts[2]} = ${values.reduce((sum, value) => sum + value, 0)}`]), 'sum(l..r)', 'down'),
    tagged(n('dp[l][r]', costs[0][last]!, '三部分加起来；把每个 k 都试一遍，取最小。', ['dp[l][k] + dp[k+1][r] + sum(l..r)', `= ${parts[0]} + ${parts[1]} + ${values.reduce((sum, value) => sum + value, 0)} = ${costs[0][last]}`], [
      from(0, `左半 ${parts[0]}`), from(1, `右半 ${parts[1]}`), from(2, '整段总和'),
    ]), 'dp[l][r]', 'right', 'accent'),
  ]
}

/** 三角表的格子，按長度分層。 */
export const triangle = () => DATA.piles.values.flatMap((_, long) => DATA.piles.values.slice(long).map((__, l) => ({ l, r: l + long, long: long + 1 })))

function lengthOrder(): StageNode[] {
  const cells = triangle()
  const id = (l: number, r: number) => cells.findIndex((cell) => cell.l === l && cell.r === r)
  return [
    ...cells.map(({ l, r, long }) => tagged(n(`dp[${l + 1}][${r + 1}]`, `长度 ${long}`, long === 1 ? '只有一堆，代价已知是 0。' : '来源全是更短的区间，轮到它时都已经算好。', [], Array.from({ length: long - 1 }, (_, k) => [
      from(id(l, l + k), `dp[${l + 1}][${l + k + 1}]`), from(id(l + k + 1, r), `dp[${l + k + 2}][${r + 1}]`),
    ]).flat()), `${l + 1},${r + 1}`, 'on', long === DATA.piles.values.length ? 'accent' : undefined)),
    ...DATA.piles.values.map((_, i) => tagged(n(`长度 ${i + 1}`, `${DATA.piles.values.length - i} 个区间`, i === 0 ? '从对角线出发。' : `第 ${i + 1} 层只用到前 ${i} 层。`), `长度 ${i + 1}`, 'right')),
  ]
}

/* ---------- 网格 ---------- */

export const squareTable = () => solveMaxSquare(DATA.square)

function gridSetup(): StageNode[] {
  const { side, area, bottomRight } = squareTable()
  const inside = (r: number, c: number) => bottomRight !== null && r <= bottomRight.row && r > bottomRight.row - side && c <= bottomRight.column && c > bottomRight.column - side
  return [
    ...DATA.square.flatMap((row, r) => row.map((free, c) => tagged(
      n(`第 ${r + 1} 行第 ${c + 1} 列`, free, free ? (inside(r, c) ? '可用，属于最大的那个正方形。' : '可用，但不在最大的正方形里。') : '空洞，正方形不能盖住它。'),
      String(free), 'on', inside(r, c) ? 'accent' : undefined,
    ))),
    tagged(n('最大正方形', `${side}×${side}`, `边长 ${side}，面积 ${area}，里面全是 1。`), `边长 ${side} · 面积 ${area}`, 'down', 'accent'),
  ]
}

/** 左上、上、左、目前格。 */
export function cornerValues(): number[] {
  const { table } = squareTable()
  const { r, c } = DATA.corner
  return [table[r - 1][c - 1], table[r - 1][c], table[r][c - 1], table[r][c]]
}

function squareTransition(): StageNode[] {
  const [diagonal, up, left, own] = cornerValues()
  const least = Math.min(diagonal, up, left)
  return [
    tagged(n('dp[i−1][j−1]', diagonal, '左上方向能撑到的边长。'), '左上', 'up', diagonal === least ? 'chosen' : 'source'),
    tagged(n('dp[i−1][j]', up, '上方能撑到的边长。'), '上', 'up', up === least ? 'chosen' : 'source'),
    tagged(n('dp[i][j−1]', left, '左方能撑到的边长。'), '左', 'down', left === least ? 'chosen' : 'source'),
    tagged(n('dp[i][j]', own, '三个方向里最短的决定能撑多大，再加上自己这一格。', ['min(上, 左, 左上) + 1', `= min(${up}, ${left}, ${diagonal}) + 1 = ${own}`], [
      from(0, `左上 ${diagonal}`, diagonal === least), from(1, `上 ${up}`, up === least), from(2, `左 ${left}`, left === least),
    ]), 'min(·) + 1', 'right', 'accent'),
  ]
}

function twoPath(): StageNode[] {
  const { routes, step, size } = DATA.walk
  const line = Array.from({ length: size }, (_, x) => ({ x, y: step - x }))
  const here = routes.map((route) => route[step])
  return [
    ...here.map(([x, y], i) => tagged(n(`路径 ${i + 1}`, `x${i + 1} = ${x}`, `走了 ${step} 步停在这里。只记行号，列号由步数定出。`, [`y${i + 1} = k − x${i + 1} = ${step} − ${x} = ${y}`]), `路径 ${i + 1}`, i === 0 ? 'down' : 'right', i === 0 ? 'accent' : 'source')),
    ...line.map(({ x, y }) => n(`(${x}, ${y})`, `x + y = ${step}`, `走 ${step} 步能到的格子之一。`)),
    tagged(n('反对角线', `x + y = ${step}`, '走了 k 步，行号与列号之和一定是 k，两条路都落在这条线上。', ['dp[k][x1][x2]']), 'x+y=k', 'left', 'chosen'),
  ]
}

/* ---------- 换根 ---------- */

function brute(): StageNode[] {
  return [
    ...[1, 2, 3].map((root) => tagged(n(`以 ${root} 为根`, 'O(n)', '把整棵树从头遍历一遍，只得到一个点的答案。'), `根 ${root}`, 'down')),
    tagged(n('共 n 遍', 'O(n²)', '同样的树被走了 n 遍，绝大部分是重复的。', ['n × O(n) = O(n²)'], [from(0, '第 1 遍'), from(1, '第 2 遍'), from(2, '第 3 遍')]), 'n 遍 · O(n²)', 'up', 'invalid'),
    ...[1, 2, 3].flatMap((root) => [1, 2, 3].map((id) => tagged(n(`节点 ${id}`, id === root ? '根' : undefined, `以 ${root} 为根的这一遍里，它${id === root ? '挂在最上面' : '又被走了一次'}。`), String(id), 'on', id === root ? 'accent' : undefined))),
  ]
}

export function sizes(parent: readonly number[]): number[] {
  const size = parent.map(() => 1)
  for (let id = parent.length - 1; id > 0; id--) size[parent[id]] += size[id]
  return size
}

const kids = (parent: readonly number[], id: number) => parent.flatMap((up, child) => (up === id ? [child] : []))

function twoPass(): StageNode[] {
  const { parent } = DATA.passes
  const size = sizes(parent)
  return [
    ...parent.map((up, id) => tagged(n(`节点 ${id + 1}`, `sz = ${size[id]}`, up < 0 ? '根：第一遍收齐全树，第二遍从这里往下换。' : kids(parent, id).length === 0 ? '叶子：子树里只有自己。' : '等孩子都算完，再把它们加起来。', kids(parent, id).length === 0 ? [`sz[${id + 1}] = 1`] : [
      `sz[${id + 1}] = 1 + ${kids(parent, id).map((child) => size[child]).join(' + ')} = ${size[id]}`,
    ], kids(parent, id).map((child) => from(child, `sz[${child + 1}] = ${size[child]}`))), `sz=${size[id]}`)),
    tagged(n('第一遍', '后序', '从叶子往根走：孩子先算好，父亲再合并。每条边走一次。'), '第一遍 ↑ 求 sz', 'left', 'source'),
    tagged(n('第二遍', '前序', '从根往叶子走：父亲的答案推出孩子的答案。每条边再走一次，合计 O(n)。'), '第二遍 ↓ 换根', 'right', 'accent'),
  ]
}

function coefficient(): StageNode[] {
  const { n: total, size } = DATA.move
  return [
    tagged(n('v 的子树', `sz[v] = ${size}`, '根走到 v，这些点各近 1 步。', [`−sz[v] = −${size}`]), 'sz[v] 个点 −1', 'down', 'source'),
    tagged(n('其余的点', `n − sz[v] = ${total - size}`, '根离开 u，这些点各远 1 步。', [`+(n − sz[v]) = +${total - size}`]), 'n−sz[v] 个点 +1', 'down', 'accent'),
    tagged(n('根 u → v', `+${total - 2 * size}`, '两边合起来就是答案的变化量。', ['ans[v] − ans[u] = n − 2·sz[v]', `= ${total} − 2 × ${size} = ${total - 2 * size}`], [
      from(0, `近了 ${size} 步`), from(1, `远了 ${total - size} 步`),
    ]), '根 u→v', 'up', 'chosen'),
  ]
}

/* ---------- 树形 ---------- */

function postorder(): StageNode[] {
  const { parent, turn } = DATA.order
  const when = (id: number) => turn.indexOf(id) + 1
  return [
    ...parent.map((up, id) => tagged(n(`节点 ${id + 1}`, `第 ${when(id)} 个处理`, kids(parent, id).length === 0 ? '叶子没有孩子，可以直接算。' : up < 0 ? '根最后收口：所有子树都已经算好。' : '两个孩子都算好了，才轮到它合并。', [], kids(parent, id).map((child) => from(child, `节点 ${child + 1}：第 ${when(child)} 个`))), String(id + 1))),
    ...parent.map((_, id) => tagged(n(`第 ${when(id)} 步`, `节点 ${id + 1}`, '数字越小，越早算好。', [], when(id) === 1 ? [] : [from(parent.length + turn[when(id) - 2], `第 ${when(id) - 1} 步`)]), `第 ${when(id)} 步`, 'up', 'accent')),
  ]
}

function indepDecision(): StageNode[] {
  const kid = (name: string, state: string, meaning: string, tone?: Tag['tone']) => tagged(n(name, state, meaning), state, 'down', tone)
  return [
    tagged(n('dp[u][0]', 'u 不选', 'u 没占位，每个孩子选不选都行，各取较大的。', ['dp[u][0] = Σ max(dp[c][0], dp[c][1])'], [from(1, '孩子自由'), from(2, '孩子自由')]), 'u 不选', 'up'),
    kid('孩子 c₁', 'max', '选和不选都算过，取较大的。', 'source'),
    kid('孩子 c₂', 'max', '选和不选都算过，取较大的。', 'source'),
    tagged(n('dp[u][1]', 'u 选', 'u 占了位，相邻的孩子一个都不能选。', ['dp[u][1] = w + Σ dp[c][0]'], [from(4, '只能不选'), from(5, '只能不选')]), 'u 选 +w', 'up', 'chosen'),
    kid('孩子 c₁', 'dp[c][0]', 'u 已经选了，它只能不选。', 'invalid'),
    kid('孩子 c₂', 'dp[c][0]', 'u 已经选了，它只能不选。', 'invalid'),
  ]
}

function coverContrast(): StageNode[] {
  const { parent, independent, cover } = DATA.contrast
  const side = (picked: readonly number[], tone: 'chosen' | 'source', on: string, off: string) =>
    parent.map((_, id) => tagged(n(`节点 ${id + 1}`, picked.includes(id) ? '选中' : '不选', picked.includes(id) ? on : off), String(id + 1), 'on', picked.includes(id) ? tone : undefined))
  return [
    ...side(independent, 'chosen', '它的邻居一个都没选。', '有邻居被选中，它就不能选。'),
    ...side(cover, 'source', '它守住了自己连着的每条边。', '它的每条边都由另一端守住。'),
    tagged(n('最大独立集', `${independent.length} 个`, '选中的点两两不相邻，尽量多。'), `独立集 {${independent.map((id) => id + 1).join(',')}}`, 'down', 'chosen'),
    tagged(n('最小点覆盖', `${cover.length} 个`, '每条边至少一端被选，尽量少。正好是独立集剩下的点。', [`${parent.length} − ${independent.length} = ${cover.length}`]), `点覆盖 {${cover.map((id) => id + 1).join(',')}}`, 'down', 'source'),
  ]
}

/* ---------- 棋盘 ---------- */

/** 棋盤格在前（第 1 列在左），接著是位元（最高位在左），最後是整數。 */
function rowToMask(): StageNode[] {
  const size = 5
  return [
    ...Array.from({ length: size }, (_, c) => tagged(n(`第 ${c + 1} 列`, has(DATA.row, c) ? '放了王' : '空', `对应二进制的第 ${c + 1} 位。`), `列${c + 1}`, 'up', has(DATA.row, c) ? 'accent' : undefined)),
    ...Array.from({ length: size }, (_, k) => {
      const c = size - 1 - k
      return tagged(n(`第 ${c + 1} 位`, has(DATA.row, c) ? 1 : 0, `最低位写在最右边，所以次序和棋盘左右相反。这一位值 ${1 << c}。`, [], [from(c, `第 ${c + 1} 列${has(DATA.row, c) ? '放了王' : '空着'}`, has(DATA.row, c))]), has(DATA.row, c) ? '1' : '0', 'on', has(DATA.row, c) ? 'accent' : undefined)
    }),
    tagged(n('mask', DATA.row, '一整行的摆法压成一个整数。', [`${DATA.row.toString(2).padStart(size, '0')}₂ = ${Array.from({ length: size }, (_, c) => size - 1 - c).filter((c) => has(DATA.row, c)).map((c) => 1 << c).join(' + ')} = ${DATA.row}`], Array.from({ length: size }, (_, c) => c).filter((c) => has(DATA.row, c)).map((c) => from(size + size - 1 - c, `第 ${c + 1} 位 = 1`))), `mask = ${DATA.row}`, 'right', 'chosen'),
  ]
}

function boardCheck(): StageNode[] {
  const { above, row } = DATA.check
  const size = 5
  const near = (c: number) => [c - 1, c, c + 1].filter((k) => k >= 0 && k < size && has(above, k))
  return [
    ...Array.from({ length: size }, (_, c) => n(`y 第 ${c + 1} 列`, has(above, c) ? '王' : '空', has(above, c) ? '同一行里左右都没有王，这一行自己合法。' : '空格。')),
    ...Array.from({ length: size }, (_, c) => n(`x 第 ${c + 1} 列`, has(row, c) ? '王' : '空', !has(row, c) ? '空格。' : near(c).includes(c) ? '正上方就有王，冲突。' : '斜上方有王，冲突。', !has(row, c) ? [] : [near(c).includes(c) ? 'x & y ≠ 0' : 'x & (y << 1) ≠ 0'], has(row, c) ? near(c).map((k) => from(k, `y 第 ${k + 1} 列的王`)) : [])),
    tagged(n('行内', '合法', '和自己左移一位相与为 0，就没有左右相邻的王。', ['y & (y << 1) = 0']), '行内 y&(y<<1)=0 ✓', 'up', 'chosen'),
    tagged(n('行间', '冲突', '上下同列或斜角都不行，三个式子都要是 0。', ['x & y', 'x & (y << 1)', 'x & (y >> 1)']), '行间 x&y≠0 ✗', 'down', 'invalid'),
  ]
}

function lattice(): StageNode[] {
  return DATA.legal.map((bit, i) => tagged(n(`第 ${i + 1} 列`, bit ? '放王' : '空着', bit ? '左右两边都空着，合法。' : '夹在两个王中间，必须空着。'), String(bit), 'up', bit ? 'accent' : undefined))
}

/** 新的一行裡，被前兩行同列炮兵打到的列。 */
export const underFire = (c: number) => DATA.cannon[0][c] === 1 || DATA.cannon[1][c] === 1

function cannon(): StageNode[] {
  const wide = DATA.cannon[0].length
  return [
    ...DATA.cannon.flatMap((row, r) => row.map((bit, c) => {
      const hits = [0, 1].filter((up) => r === 2 && DATA.cannon[up][c] === 1)
      return n(`${['i−2', 'i−1', 'i'][r]} 行第 ${c + 1} 列`, bit ? '炮兵' : '空', r < 2 ? (bit ? '往下能打到两行，新行的这一列不能放。' : '空格。') : hits.length > 0 ? '在前两行炮兵的射程里，不能放。' : bit ? '前两行这一列都空着，可以放。' : '这一列安全，但和旁边的炮兵隔不到三列。', [], hits.map((up) => from(up * wide + c, `${['i−2', 'i−1'][up]} 行的炮兵`)))
    })),
    ...['i−2', 'i−1', 'i'].map((text, r) => tagged(n(`${text} 行`, undefined, r < 2 ? '这一行的 mask 必须留在状态里。' : '要同时避开前两行。', r < 2 ? [] : ['dp[i][前一行][本行]']), text, 'left', r < 2 ? undefined : 'accent')),
  ]
}

export const DIAGRAM_NODES = {
  'a/setup': setup, 'a/decision': decision, 'a/bug': forwardBug,
  'b/setup': lcsSetup, 'b/decision': lcsDecision, 'b/backtrack': backtrack, 'b/lis': permToLis,
  'c/setup': mergeSetup, 'c/split': intervalSplit, 'c/length': lengthOrder,
  'd/setup': gridSetup, 'd/square': squareTransition, 'd/paths': twoPath,
  'e/brute': brute, 'e/passes': twoPass, 'e/move': coefficient,
  'f/postorder': postorder, 'f/decision': indepDecision, 'f/contrast': coverContrast,
  'g/mask': rowToMask, 'g/check': boardCheck, 'g/legal': lattice, 'g/cannon': cannon,
} satisfies Record<string, () => StageNode[]>

export type DiagramId = keyof typeof DIAGRAM_NODES
