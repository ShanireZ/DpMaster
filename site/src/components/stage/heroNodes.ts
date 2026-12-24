import { areCompatibleKingRows, legalKingRows } from '../../algorithms/bitmask-board/internal.ts'
import { solveZeroOneKnapsack } from '../../algorithms/knapsack/index.ts'
import { solveLcs } from '../../algorithms/lcs/index.ts'
import { solveMaxSquare } from '../../algorithms/max-square/index.ts'
import { buildRerootTree, solveRerootDistance } from '../../algorithms/reroot/index.ts'
import { solveStoneMerge } from '../../algorithms/stone-merge/index.ts'
import { buildRootedTree, solveTreeIndependentSet } from '../../algorithms/tree-dp/index.ts'
import { bestInto, homeGraph, jumpChain, matrixProduct, mergeOrder } from './heroModels.ts'
import type { StagePart } from './stageTypes.ts'

/**
 * 主視覺裡每個可點零件的來歷。數值全部由演算法算出，場景只引用同一份輸入（SPEC），
 * 所以卡片上的算式不可能和畫面各說各話。編號就是場景裡零件的編號。
 */
export interface StageNode {
  name: string
  value?: string
  meaning: string
  /** 先寫關係式，再寫代入數字的一行。 */
  formulas: string[]
  sources: StageSource[]
  link?: { to: string; label: string }
}

export interface StageSource {
  id: number
  note: string
  chosen: boolean
}

const node = (name: string, value: string | number | undefined, meaning: string, formulas: string[] = [], sources: StageSource[] = []): StageNode => ({
  name,
  ...(value === undefined ? {} : { value: String(value) }),
  meaning,
  formulas,
  sources,
})
const from = (id: number, note: string, chosen = true): StageSource => ({ id, note, chosen })
const add = (values: readonly number[]) => values.map((value, i) => (i > 0 && value < 0 ? `(${value})` : String(value))).join(' + ')
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)
const bits = (mask: number, size: number) => Array.from({ length: size }, (_, c) => c).filter((c) => (mask >> c) & 1)
const binary = (mask: number, size: number) => mask.toString(2).padStart(size, '0')

export const SPEC = {
  knapsack: { items: [{ w: 2, v: 3 }, { w: 3, v: 4 }, { w: 4, v: 5 }], capacity: 5 },
  // 有負值，才看得到「跳過中間、從更早的一節接過來」。
  linear: { values: [3, -2, 4, -3, -1, 5, 2], reach: 3 },
  interval: { stones: [7, 6, 5, 4, 8] },
  matrix: { a: [[1, 2, 0], [0, 1, 3], [2, 1, 1]], b: [[2, 1, 0], [1, 0, 2], [0, 3, 1]] },
  reroot: { count: 8, edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [4, 7]].map(([u, v]) => ({ u, v })), roots: [0, 1, 4] },
  tree: { parent: [-1, 0, 0, 0, 1, 1, 2, 2, 3, 3], worth: [2, 1, 2, 1, 5, 3, 2, 4, 3, 6] },
  bitmask: { size: 4, rows: 3 },
  zeroOne: { items: [{ w: 2, v: 3 }, { w: 3, v: 4 }], capacity: 5 },
  lcs: { first: 'ABCBDA', second: 'BDCABA' },
  stone: { values: [4, 2, 5, 3, 6, 2] },
  grid: { cells: [[1, 0, 1, 1, 1], [1, 1, 1, 1, 1], [0, 1, 1, 1, 1], [1, 1, 0, 1, 1], [1, 1, 1, 0, 1]] },
  basic: { parent: [-1, 0, 0, 1, 1, 2, 2, 3, 3, 5] },
  select: { parent: [-1, 0, 0, 0, 1, 1, 2, 3, 3], weight: [6, 2, 3, 2, 4, 3, 5, 3, 4] },
  board: { size: 5, above: 0b10001 },
} as const

/* ---------- 首頁 ---------- */

const FAMILY_NAME: Record<StagePart, string> = {
  a: '背包 DP', b: '线性 DP', c: '区间 DP', d: '矩阵 DP', e: '换根 DP', f: '树形 DP', g: '状压 DP',
}

function homeNodes(): StageNode[] {
  const graph = homeGraph()
  const into = bestInto(graph)
  const seen = new Map<number, number>()
  const names = graph.nodes.map(({ layer }) => {
    const place = (seen.get(layer) ?? 0) + 1
    seen.set(layer, place)
    return `第 ${layer + 1} 层 · 状态 ${place}`
  })
  return graph.nodes.map(({ id, family }) => {
    const { value, sources } = into[id]
    return {
      ...node(
        names[id],
        value,
        sources.length === 0 ? '边界状态：推演从这里出发，值为 0。' : '从起点走到这里的最大权值和。',
        sources.length === 0 ? [] : [
          'f[v] = max(f[u] + w(u, v))',
          `= max(${sources.map((source) => `${into[source.from].value} + ${source.weight}`).join(', ')}) = ${value}`,
        ],
        sources.map((source) => from(source.from, `${names[source.from]}：${into[source.from].value} + ${source.weight}`, source.chosen)),
      ),
      link: { to: `/part/${family}`, label: FAMILY_NAME[family] },
    }
  })
}

/* ---------- 七個家族 ---------- */

/** 物品只有三件：直接枚舉出價值等於最優值的那個子集。 */
export function takenItems(items: readonly { w: number; v: number }[], capacity: number): Set<number> {
  const best = solveZeroOneKnapsack(items, capacity).value
  for (let mask = 0; mask < 1 << items.length; mask++) {
    const picked = bits(mask, items.length)
    if (sum(picked.map((i) => items[i].w)) <= capacity && sum(picked.map((i) => items[i].v)) === best) return new Set(picked)
  }
  return new Set()
}

function knapsackNodes(): StageNode[] {
  const { items, capacity } = SPEC.knapsack
  const taken = takenItems(items, capacity)
  const f = (used: number, j: number) => solveZeroOneKnapsack(items.slice(0, used), j).value
  const inside = items.flatMap((item, i) => (taken.has(i) ? [{ ...item, i }] : []))
  return [
    ...items.map(({ w, v }, i) => node(
      `物品 ${i + 1}`,
      `重 ${w} · 值 ${v}`,
      taken.has(i) ? '在最优方案里，已经放进背包。' : `留在外面：取它只剩容量 ${capacity - w}，总价值反而更低。`,
      [
        `f[${i + 1}][${capacity}] = max(f[${i}][${capacity}], f[${i}][${capacity - w}] + ${v})`,
        `= max(${f(i, capacity)}, ${f(i, capacity - w)} + ${v}) = ${f(i + 1, capacity)}`,
      ],
    )),
    node('背包', f(items.length, capacity), `容量 ${capacity} 时能装下的最大价值。`, [
      `f[${items.length}][${capacity}] = ${add(inside.map((item) => item.v))} = ${f(items.length, capacity)}`,
    ], items.map(({ v }, i) => from(i, taken.has(i) ? `物品 ${i + 1}：取，价值 +${v}` : `物品 ${i + 1}：不取`, taken.has(i)))),
    node('容量环', `${sum(inside.map((item) => item.w))} / ${capacity}`, '已经用掉的容量，绕满一圈就是装满。', [
      `${add(inside.map((item) => item.w))} = ${sum(inside.map((item) => item.w))}`,
    ], inside.map(({ w, i }) => from(i, `物品 ${i + 1}：占用 ${w}`))),
  ]
}

function linearNodes(): StageNode[] {
  const { values, reach } = SPEC.linear
  const chain = jumpChain(values, reach)
  return values.map((own, i) => {
    const earlier = Array.from({ length: Math.min(i, reach) }, (_, k) => i - Math.min(i, reach) + k)
    return node(
      `f[${i + 1}]`,
      chain.value[i],
      i === 0 ? '第一节没有前驱，值就是它自己。' : `走到第 ${i + 1} 节的最大和，只能从前 ${earlier.length} 节接过来。`,
      i === 0 ? [`f[1] = a[1] = ${own}`] : [
        `f[${i + 1}] = a[${i + 1}] + max(${earlier.map((k) => `f[${k + 1}]`).join(', ')})`,
        `= ${own} + max(${earlier.map((k) => chain.value[k]).join(', ')}) = ${chain.value[i]}`,
      ],
      earlier.map((k) => from(k, `f[${k + 1}] = ${chain.value[k]}`, chain.from[i] === k)),
    )
  })
}

/** 石子在前、合併在後；合併的來源是左右兩段各自最後的樣子。 */
function mergeNodes(stones: readonly number[]): StageNode[] {
  const { costs, splits } = solveStoneMerge(stones)
  const merges = mergeOrder((left, right) => splits[left][right], stones.length)
  const holder = (left: number, right: number) =>
    left === right ? left : stones.length + merges.findIndex((step) => step.left === left && step.right === right)
  return [
    ...stones.map((size, i) => node(`第 ${i + 1} 堆`, size, '还没有合并，代价为 0。', [`dp[${i + 1}][${i + 1}] = 0`])),
    ...merges.map(({ left, split, right }) => {
      const [l, k, r] = [left + 1, split + 1, right + 1]
      const parts = [costs[left][split]!, costs[split + 1][right]!, sum(stones.slice(left, right + 1))]
      return node(`dp[${l}][${r}]`, costs[left][right]!, `把第 ${l} 到第 ${r} 堆并成一堆的最小代价，在第 ${k} 堆后面切开。`, [
        `dp[${l}][${r}] = dp[${l}][${k}] + dp[${k + 1}][${r}] + sum(${l}..${r})`,
        `= ${add(parts)} = ${costs[left][right]}`,
      ], [
        from(holder(left, split), `左段 dp[${l}][${k}] = ${parts[0]}`),
        from(holder(split + 1, right), `右段 dp[${k + 1}][${r}] = ${parts[1]}`),
      ])
    }),
  ]
}

function matrixNodes(): StageNode[] {
  const { a, b } = SPEC.matrix
  const product = matrixProduct(a, b)
  const cells = (name: string, grid: readonly (readonly number[])[], meaning: string) => grid.flatMap((row, r) => row.map((value, c) =>
    node(`${name}[${r + 1}][${c + 1}]`, value, meaning)))
  return [
    ...cells('A', a, '左矩阵的一格：先走的那一段转移。'),
    ...cells('B', b, '右矩阵的一格：接着走的那一段转移。'),
    ...product.flatMap((row, r) => row.map((value, c) => node(`C[${r + 1}][${c + 1}]`, value, `A 的第 ${r + 1} 行与 B 的第 ${c + 1} 列逐项相乘再相加：两段转移接成一段。`, [
      `C[${r + 1}][${c + 1}] = Σ A[${r + 1}][k] × B[k][${c + 1}]`,
      `= ${a[r].map((left, k) => `${left} × ${b[k][c]}`).join(' + ')} = ${value}`,
    ], a[r].flatMap((left, k) => [
      from(r * 3 + k, `A[${r + 1}][${k + 1}] = ${left}`),
      from(9 + k * 3 + c, `B[${k + 1}][${c + 1}] = ${b[k][c]}`),
    ])))),
  ]
}

function rerootNodes(count: number, edges: readonly { u: number; v: number }[], lastRoot: number): StageNode[] {
  const tree = buildRerootTree(count, [...edges], 0)
  const { sz, dist } = solveRerootDistance(tree)
  return tree.parent.map((up, id) => {
    const name = `节点 ${id + 1}`
    const where = id === lastRoot ? '根现在挂在这里。' : ''
    if (up < 0) {
      return node(name, dist[id], `${where}它到所有节点的距离和，由第一遍扫描直接得到。`, [
        `ans[1] = Σ dep[v] = ${add(tree.depth.filter((depth) => depth > 0))} = ${dist[id]}`,
      ])
    }
    return node(name, dist[id], `${where}它到所有节点的距离和，从相邻的节点 ${up + 1} 换根得到。`, [
      `ans[${id + 1}] = ans[${up + 1}] + n − 2 × sz[${id + 1}]`,
      `= ${dist[up]} + ${count} − 2 × ${sz[id]} = ${dist[id]}`,
    ], [from(up, `ans[${up + 1}] = ${dist[up]}`)])
  })
}

/** 每個父親只留最好的一枝。 */
export function bestBranch(parent: readonly number[], worth: readonly number[]): { total: number[]; keep: number[]; kids: number[][] } {
  const kids = parent.map((_, id) => parent.flatMap((up, child) => (up === id ? [child] : [])))
  const total = [...worth]
  const keep = parent.map(() => -1)
  for (let id = parent.length - 1; id >= 0; id--) {
    for (const child of kids[id]) if (keep[id] < 0 || total[child] > total[keep[id]]) keep[id] = child
    if (keep[id] >= 0) total[id] += total[keep[id]]
  }
  return { total, keep, kids }
}

function treeNodes(): StageNode[] {
  const { parent, worth } = SPEC.tree
  const { total, keep, kids } = bestBranch(parent, worth)
  return parent.map((_, id) => (kids[id].length === 0
    ? node(`叶子 ${id + 1}`, total[id], '没有孩子，值就是自己的权。', [`f[${id + 1}] = w[${id + 1}] = ${worth[id]}`])
    : node(`节点 ${id + 1}`, total[id], '孩子都算完之后，只接上最好的一枝。', [
        `f[${id + 1}] = w[${id + 1}] + max(${kids[id].map((child) => `f[${child + 1}]`).join(', ')})`,
        `= ${worth[id]} + max(${kids[id].map((child) => total[child]).join(', ')}) = ${total[id]}`,
      ], kids[id].map((child) => from(child, `f[${child + 1}] = ${total[child]}`, keep[id] === child)))))
}

/** 每行依序試合法擺法，直到與上一行相容。 */
export function bitmaskTries(): { mask: number; ok: boolean }[][] {
  const { size, rows } = SPEC.bitmask
  const legal = legalKingRows(size).filter((mask) => mask > 0)
  const tries: { mask: number; ok: boolean }[][] = []
  let above = 0
  for (let row = 0; row < rows; row++) {
    const attempts: { mask: number; ok: boolean }[] = []
    for (const mask of row % 2 === 0 ? legal : legal.toReversed()) {
      const ok = areCompatibleKingRows(mask, above)
      attempts.push({ mask, ok })
      if (ok) break
      if (attempts.length === 2) {
        attempts.push({ mask: legal.find((candidate) => areCompatibleKingRows(candidate, above)) ?? 0, ok: true })
        break
      }
    }
    above = attempts.at(-1)!.mask
    tries.push(attempts)
  }
  return tries
}

function bitmaskNodes(): StageNode[] {
  const { size } = SPEC.bitmask
  const legal = legalKingRows(size)
  const masks = bitmaskTries().map((attempts) => attempts.at(-1)!.mask)
  let ways = new Map([[0, 1]])
  return masks.map((mask, row) => {
    const before = ways
    const fits = legal.filter((other) => before.has(other) && areCompatibleKingRows(mask, other))
    ways = new Map(legal.map((next) => [next, sum(legal.filter((other) => before.has(other) && areCompatibleKingRows(next, other)).map((other) => before.get(other)!))]))
    const name = `第 ${row + 1} 行`
    const value = ways.get(mask)!
    return node(name, `mask ${binary(mask, size)}`, `亮着的格放了子，最左一格对应 mask 的最低位。以这个状态结尾的合法摆法有 ${value} 种。`, [
      row === 0 ? `f[1][${binary(mask, size)}] = 1` : `f[${row + 1}][${binary(mask, size)}] = Σ f[${row}][相容的 mask]`,
      ...(row === 0 ? [] : [`= ${add(fits.map((other) => before.get(other)!))} = ${value}`]),
    ], row === 0 ? [] : [from(row - 1, `第 ${row} 行 mask ${binary(masks[row - 1], size)}，与本行不冲突`)])
  })
}

/* ---------- 七門樣板課 ---------- */

function zeroOneNodes(): StageNode[] {
  const { items, capacity } = SPEC.zeroOne
  const rows = [0, 1, 2].map((used) => Array.from({ length: capacity + 1 }, (_, j) => solveZeroOneKnapsack(items.slice(0, used), j).value))
  const id = (i: number, j: number) => i * (capacity + 1) + j
  return rows.flatMap((row, i) => row.map((value, j) => {
    const name = `f[${i}][${j}]`
    if (i === 0) return node(name, value, '一件物品都不看，价值为 0。', [`${name} = 0`])
    const { w, v } = items[i - 1]
    const skip = rows[i - 1][j]
    if (j < w) {
      return node(name, value, `容量 ${j} 装不下重 ${w} 的物品 ${i}，只能照抄上一行。`, [
        `${name} = f[${i - 1}][${j}] = ${skip}`,
      ], [from(id(i - 1, j), `不取：f[${i - 1}][${j}] = ${skip}`)])
    }
    const take = rows[i - 1][j - w] + v
    return node(name, value, `看过前 ${i} 件、容量 ${j} 时的最大价值。`, [
      `${name} = max(f[${i - 1}][${j}], f[${i - 1}][${j - w}] + ${v})`,
      `= max(${skip}, ${rows[i - 1][j - w]} + ${v}) = ${value}`,
    ], [
      from(id(i - 1, j), `不取：f[${i - 1}][${j}] = ${skip}`, take <= skip),
      from(id(i - 1, j - w), `取物品 ${i}：${rows[i - 1][j - w]} + ${v} = ${take}`, take > skip),
    ])
  }))
}

/** 保留下來的配對，依序。 */
export function lcsPairs(): { a: number; b: number }[] {
  const { first, second } = SPEC.lcs
  return solveLcs(first, second).path.filter((cell) => cell.matched)
    .map((cell) => ({ a: cell.row - 1, b: cell.column - 1 }))
    .toSorted((one, other) => one.a - other.a)
}

/** 編號：配對在前，接著是 A 的每個字母、B 的每個字母。 */
function lcsNodes(): StageNode[] {
  const { first, second } = SPEC.lcs
  const pairs = lcsPairs()
  const letter = (name: string, index: number, text: string, pair: number) => node(
    `${name}[${index + 1}]`,
    text,
    pair < 0 ? '这条公共子序列没有用到它，转移时被丢掉。' : `和对面的 ${text} 配成第 ${pair + 1} 对。`,
    [],
    pair < 0 ? [] : [from(pair, `第 ${pair + 1} 对`)],
  )
  return [
    ...pairs.map(({ a, b }, k) => node(`第 ${k + 1} 对`, first[a], `两串都读到这里时，公共子序列长 ${k + 1}。配对的连线不能交叉，次序才保得住。`, [
      `dp[${a + 1}][${b + 1}] = dp[${a}][${b}] + 1`,
      `= ${k} + 1 = ${k + 1}`,
    ], k === 0 ? [] : [from(k - 1, `前 ${k} 对：长度 ${k}`)])),
    ...Array.from(first, (text, i) => letter('A', i, text, pairs.findIndex((pair) => pair.a === i))),
    ...Array.from(second, (text, i) => letter('B', i, text, pairs.findIndex((pair) => pair.b === i))),
  ]
}

/** 編號：六堆石子、左段、右段、整段。 */
function stoneNodes(): StageNode[] {
  const { values } = SPEC.stone
  const { costs, splits } = solveStoneMerge(values)
  const last = values.length - 1
  const k = splits[0][last]
  const half = (left: number, right: number, side: string) => node(`dp[${left + 1}][${right + 1}]`, costs[left][right]!, `${side}先单独并成一堆的最小代价。`, [], (
    Array.from({ length: right - left + 1 }, (_, i) => from(left + i, `第 ${left + i + 1} 堆：${values[left + i]}`))
  ))
  const parts = [costs[0][k]!, costs[k + 1][last]!, sum(values)]
  return [
    ...values.map((size, i) => node(`第 ${i + 1} 堆`, size, i <= k ? '切开后归左段。' : '切开后归右段。', [`dp[${i + 1}][${i + 1}] = 0`])),
    half(0, k, '左段'),
    half(k + 1, last, '右段'),
    node(`dp[1][${last + 1}]`, costs[0][last]!, `最后一次合并在第 ${k + 1} 堆后面切开最省。`, [
      `dp[1][${last + 1}] = dp[1][${k + 1}] + dp[${k + 2}][${last + 1}] + sum(1..${last + 1})`,
      `= ${add(parts)} = ${costs[0][last]}`,
    ], [
      from(values.length, `左段 dp[1][${k + 1}] = ${parts[0]}`),
      from(values.length + 1, `右段 dp[${k + 2}][${last + 1}] = ${parts[1]}`),
    ]),
  ]
}

/** 以格子座標取 dp 值；邊界外為 0。 */
export function squareValue(cells: readonly (readonly number[])[]): (r: number, c: number) => number {
  const { table } = solveMaxSquare(cells)
  // dp 表比格子多一圈邊界時，換算到格子座標。
  const pad = table.length - cells.length
  return (r, c) => (r < 0 || c < 0 ? 0 : table[r + pad][c + pad])
}

function gridNodes(): StageNode[] {
  const { cells } = SPEC.grid
  const size = cells.length
  const dp = squareValue(cells)
  return cells.flatMap((row, r) => row.map((free, c) => {
    const [i, j] = [r + 1, c + 1]
    const name = `dp[${i}][${j}]`
    if (!free) return node(name, 0, '这一格是空洞，以它为右下角的正方形不存在。', [`${name} = 0`])
    const around = [
      { r: r - 1, c, label: '上' },
      { r, c: c - 1, label: '左' },
      { r: r - 1, c: c - 1, label: '左上' },
    ]
    const least = Math.min(...around.map((cell) => dp(cell.r, cell.c)))
    const winner = around.findIndex((cell) => dp(cell.r, cell.c) === least)
    return node(name, dp(r, c), `以这一格为右下角的最大全 1 正方形边长。${r === 0 || c === 0 ? '它贴着边界，最多是 1。' : '被三个方向里最短的那个限制。'}`, [
      `${name} = min(上, 左, 左上) + 1`,
      `= min(${around.map((cell) => dp(cell.r, cell.c)).join(', ')}) + 1 = ${dp(r, c)}`,
    ], around.flatMap((cell, k) => (cell.r < 0 || cell.c < 0 ? [] : [
      from(cell.r * size + cell.c, `${cell.label} dp[${cell.r + 1}][${cell.c + 1}] = ${dp(cell.r, cell.c)}`, k === winner),
    ])))
  }))
}

function basicNodes(): StageNode[] {
  const { parent } = SPEC.basic
  const count = parent.length
  const tree = buildRerootTree(count, parent.flatMap((up, id) => (up < 0 ? [] : [{ u: up, v: id }])), 0)
  const { sz, dist } = solveRerootDistance(tree)
  return parent.map((up, id) => {
    const kids = tree.children[id]
    return node(`节点 ${id + 1}`, `sz ${sz[id]} · ans ${dist[id]}`, up < 0
      ? '第一遍收齐全部子树大小，根的答案直接得到。'
      : '第一遍自下而上收子树大小，第二遍从父亲换根得到答案。', [
      `sz[${id + 1}] = ${add([1, ...kids.map((child) => sz[child])])}${kids.length > 0 ? ` = ${sz[id]}` : ''}`,
      ...(up < 0 ? [] : [
        `ans[${id + 1}] = ans[${up + 1}] + n − 2 × sz[${id + 1}]`,
        `= ${dist[up]} + ${count} − 2 × ${sz[id]} = ${dist[id]}`,
      ]),
    ], [
      ...(up < 0 ? [] : [from(up, `第二遍：ans[${up + 1}] = ${dist[up]}`)]),
      ...kids.map((child) => from(child, `第一遍：sz[${child + 1}] = ${sz[child]}`, false)),
    ])
  })
}

function selectNodes(): StageNode[] {
  const { parent, weight } = SPEC.select
  const tree = buildRootedTree(parent, weight)
  const { dp0, dp1, chosen } = solveTreeIndependentSet(tree)
  return parent.map((_, id) => {
    const kids = tree.children[id]
    const u = id + 1
    return node(`节点 ${u}`, `不选 ${dp0[id]} · 选 ${dp1[id]}`, kids.length === 0
      ? `${chosen.has(id) ? '选中' : '没有选中'}。叶子没有孩子，选它就得到自己的权。`
      : chosen.has(id) ? '选中。它的孩子都只能取「不选」的值。' : '没有选中。它的孩子选或不选都可以。', kids.length === 0
      ? [`f[${u}][0] = 0`, `f[${u}][1] = w[${u}] = ${weight[id]}`]
      : [
          `f[${u}][0] = ${kids.map((child) => `max(${dp0[child]}, ${dp1[child]})`).join(' + ')} = ${dp0[id]}`,
          `f[${u}][1] = ${add([weight[id], ...kids.map((child) => dp0[child])])} = ${dp1[id]}`,
        ], kids.map((child) => from(child, `节点 ${child + 1}：${chosen.has(child) ? `选 ${dp1[child]}` : `不选 ${dp0[child]}`}`)))
  })
}

/** 這一行會被依序試的擺法；最後一個才相容。 */
export function boardTries(): number[] {
  const { size, above } = SPEC.board
  const legal = legalKingRows(size)
  const wrong = legal.filter((mask) => bits(mask, size).length === 2 && !areCompatibleKingRows(mask, above)).slice(0, 2)
  return [...wrong, legal.find((mask) => mask > 0 && areCompatibleKingRows(mask, above)) ?? 0]
}

/** 編號：上一行的每一格、這一行的每一格。 */
function boardNodes(): StageNode[] {
  const { size, above } = SPEC.board
  const kings = bits(above, size)
  const placed = boardTries().at(-1)!
  return [
    ...Array.from({ length: size }, (_, c) => node(`上一行第 ${c + 1} 列`, (above >> c) & 1, (above >> c) & 1
      ? '这里有王，下一行的正下方和两个斜下方都不能再放。'
      : '这里没有王。', [`mask = ${binary(above, size)}`])),
    ...Array.from({ length: size }, (_, c) => {
      const attackers = kings.filter((k) => Math.abs(k - c) <= 1)
      const here = (placed >> c) & 1
      return node(`这一行第 ${c + 1} 列`, here, attackers.length > 0
        ? '在上一行的王的攻击范围里，不能放。'
        : here ? '上方三格都没有王，可以放。' : '可以放，但这个摆法没有用到。', here
        ? [`mask = ${binary(placed, size)}`, 'mask & above = 0，左右各错一位也都是 0']
        : [], attackers.map((k) => from(k, `上一行第 ${k + 1} 列的王`)))
    }),
  ]
}

/* ---------- 對外 ---------- */

export const FAMILY_NODES: Record<StagePart, () => StageNode[]> = {
  a: knapsackNodes,
  b: linearNodes,
  c: () => mergeNodes(SPEC.interval.stones),
  d: matrixNodes,
  e: () => rerootNodes(SPEC.reroot.count, SPEC.reroot.edges, SPEC.reroot.roots.at(-1)!),
  f: treeNodes,
  g: bitmaskNodes,
}

export const LESSON_NODES = {
  'a/01': zeroOneNodes,
  'b/lcs': lcsNodes,
  'c/stone': stoneNodes,
  'd/grid': gridNodes,
  'e/basic': basicNodes,
  'f/select': selectNodes,
  'g/board': boardNodes,
} satisfies Record<string, () => StageNode[]>

export { homeNodes }

/** 從一個節點沿「被選」的來源一路往回，直到沒有來源為止。 */
export function trail(nodes: readonly StageNode[], start: number): Set<number> {
  const seen = new Set<number>()
  const queue = [start]
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    if (seen.has(id)) continue
    seen.add(id)
    queue.push(...nodes[id].sources.filter((source) => source.chosen).map((source) => source.id))
  }
  return seen
}
