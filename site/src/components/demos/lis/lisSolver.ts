import type { VizModel, Frame, CellState, Arrow } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import type { BarTone, StageProp } from '../../stage/stageTypes.ts'
import { recordLis } from '../../../algorithms/lis/internal.ts'

/**
 * O(n²) LIS 的教學 Adapter。演算法 Module 產生長度、前驅與領域事件；
 * 本函式只把事件投影為逐格表格、箭頭、公式和講解文案。
 */
export function lisNaive(a: number[]): VizModel {
  const n = a.length
  const run = recordLis(a)
  const dp: (number | null)[] = Array<number | null>(n).fill(null)
  const snap = (): (number | null)[][] => [a.slice(), dp.slice()]

  const settled = (): Record<string, CellState> => {
    const states: Record<string, CellState> = {}
    for (let column = 0; column < n; column++) states[key(0, column)] = 'settled'
    for (let column = 0; column < n; column++) {
      if (dp[column] !== null) states[key(1, column)] = 'settled'
    }
    return states
  }

  /** 石樑上的原數列；chain 裡相鄰的兩個用弧線接起來。 */
  const beam = (tones: Partial<Record<number, BarTone>>, chain: readonly number[] = [], tone: 'chosen' | 'source' = 'chosen'): StageProp => ({
    kind: 'bars',
    items: a.map((value, i) => ({ text: `${value}`, high: value, note: `${i + 1}`, ...(tones[i] && { tone: tones[i] }) })),
    links: chain.slice(1).map((to, k) => ({ from: chain[k], to, tone })),
  })
  const chainTo = (end: number) => {
    const chain: number[] = []
    for (let i = end; i >= 0; i = run.result.previous[i]) chain.unshift(i)
    return chain
  }
  const lit = (chain: readonly number[], tone: BarTone) => Object.fromEntries(chain.map((i) => [i, tone]))

  const frames: Frame[] = [
    {
      values: snap(),
      states: settled(),
      prop: beam({}),
      caption:
        `上排是原数组 <b>a[]</b>（只读参照），下排 <b>dp[i]</b> 表示「以 a[i] 结尾的最长上升子序列长度」。下标从 1 数起。每个 dp[i] 至少是 <b>1</b>（这个数单独成一条），再看左边有没有更小的数能接在它前面。`,
      formula: 'dp[i]=1+\\max_{j<i,\\ a_j<a_i}dp[j]',
    },
  ]

  for (const event of run.events) {
    if (event.type === 'initialized') {
      const i = event.index
      dp[i] = 1
      const states = settled()
      states[key(0, i)] = 'current'
      states[key(1, i)] = 'current'
      frames.push({
        values: snap(),
        states,
        active: { r: 1, c: i },
        prop: beam({ [i]: 'current' }),
        caption:
          `轮到 <b>i=${i + 1}</b>（a[${i + 1}]=<b>${a[i]}</b>）。它单独成一条，所以先令 <b>dp[${i + 1}]=1</b>。接着从左往右看每个 j&lt;${i + 1}，找能接在它前面的更小的数。`,
        formula: `dp[${i + 1}]=1`,
      })
      continue
    }

    if (event.type === 'compared') {
      const { index: i, previousIndex: j, canExtend, candidate, before, after, chosen } = event
      dp[i] = after
      const states = settled()
      states[key(0, j)] = canExtend ? 'source' : 'invalid'
      states[key(1, j)] = canExtend ? 'source' : 'invalid'
      states[key(0, i)] = 'current'
      states[key(1, i)] = 'current'
      const arrows: Arrow[] = canExtend
        ? [{ from: { r: 1, c: j }, to: { r: 1, c: i }, kind: chosen ? 'chosen' : 'source' }]
        : []
      if (chosen) {
        states[key(1, j)] = 'chosen'
        states[key(0, j)] = 'chosen'
      }

      const [at, from] = [i + 1, j + 1]
      const caption = !canExtend
        ? `看 <b>j=${from}</b>：a[${from}]=<b>${a[j]}</b> ≥ a[${at}]=<b>${a[i]}</b>，接上去就不是「上升」了，<b>跳过</b>。`
        : chosen
          ? `看 <b>j=${from}</b>：a[${from}]=<b>${a[j]}</b> &lt; a[${at}]=<b>${a[i]}</b>，可以接。候选长度 dp[${from}]+1 = ${dp[j]}+1 = <b>${candidate}</b>，比原来的 ${before} 更长，更新 dp[${at}]=<b>${after}</b>。`
          : `看 <b>j=${from}</b>：a[${from}]=<b>${a[j]}</b> &lt; a[${at}]=<b>${a[i]}</b>，可以接。候选长度 dp[${from}]+1 = ${dp[j]}+1 = <b>${candidate}</b>，不超过当前的 dp[${at}]=<b>${after}</b>，保持不变。`
      const formula = canExtend
        ? `dp[${at}]=\\max(${before},\\ dp[${from}]{+}1)=\\max(${before},\\ ${candidate})=${after}`
        : `a[${from}]\\ge a[${at}]\\ \\Rightarrow\\ \\text{跳过}`
      frames.push({ values: snap(), states, active: { r: 1, c: i }, arrows, caption, formula, prop: beam({ [j]: canExtend ? chosen ? 'chosen' : 'source' : 'bad', [i]: 'current' }, canExtend ? [j, i] : [], chosen ? 'chosen' : 'source') })
      continue
    }

    const { index: i, predecessor } = event
    const best = dp[i] as number
    const states = settled()
    states[key(1, i)] = 'settled'
    if (predecessor >= 0) states[key(1, predecessor)] = 'source'
    const arrows: Arrow[] = predecessor >= 0
      ? [{ from: { r: 1, c: predecessor }, to: { r: 1, c: i }, kind: 'chosen' }]
      : []
    frames.push({
      values: snap(),
      states,
      arrows,
      prop: beam(lit(chainTo(i), 'chosen'), chainTo(i)),
      caption: predecessor >= 0
        ? `<b>dp[${i + 1}]=${best}</b> 定了：接在 a[${predecessor + 1}]=${a[predecessor]}（dp=${dp[predecessor]}）后面最长。`
        : `<b>dp[${i + 1}]=${best}</b> 定了：左边没有更小的数，只能单独成一条。`,
      formula: `dp[${i + 1}]=${best}`,
    })
  }

  const finalStates = settled()
  const end = run.result.endIndex
  if (end !== null) finalStates[key(1, end)] = 'chosen'
  frames.push({
    values: snap(),
    states: finalStates,
    caption: end === null
      ? '空数组没有上升子序列，LIS 长度为 <b>0</b>。'
      : `扫完。答案是 dp[] 里的<b>最大值</b>：<b>${run.result.length}</b>（在 i=${end + 1} 处取得，a[${end + 1}]=${a[end]}）。注意 LIS 可以在<b>任意位置</b>结尾，所以取整行最大，而不是 dp[n]。`,
    formula: `\\text{LIS}=\\max_i dp[i]=${run.result.length}`,
    prop: end === null ? beam({}) : beam(lit(chainTo(end), 'chosen'), chainTo(end)),
  })

  return {
    rows: 2,
    cols: n,
    cell: 46,
    rowHeaderLabels: ['a', 'dp'],
    colHeaderLabels: Array.from({ length: n }, (_, index) => `${index + 1}`),
    frames,
  }
}

/** 一個數落進 tails 的位置；append 表示接在最後，長度加一。 */
interface TailStep { x: number; pos: number; append: boolean; before: number[]; after: number[] }

function tailSteps(a: readonly number[]): TailStep[] {
  const tails: number[] = []
  return a.map((x) => {
    // 第一個 ≥ x 的位置；相等也要替換，tails 才永遠是最小的結尾。
    let [lo, hi] = [0, tails.length]
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (tails[mid] >= x) hi = mid
      else lo = mid + 1
    }
    const before = tails.slice()
    tails[lo] = x
    return { x, pos: lo, append: lo === before.length, before, after: tails.slice() }
  })
}

/** O(n log n)：每個數二分找到自己在 tails 裡的位置，追加或替換。 */
export function lisTails(a: number[]): VizModel {
  const steps = tailSteps(a)
  const width = Math.max(1, ...steps.map(({ after }) => after.length))
  const row = (tails: readonly number[]): (number | null)[][] => [Array.from({ length: width }, (_, k) => tails[k] ?? null)]
  const filled = (tails: readonly number[]): Record<string, CellState> => Object.fromEntries(tails.map((_, k) => [key(0, k), 'settled' as const]))
  const beam = (now: number): StageProp => ({
    kind: 'bars',
    items: a.map((value, i) => ({ text: `${value}`, high: value, note: `${i + 1}`, ...(i === now ? { tone: 'current' as const } : i > now ? { tone: 'ghost' as const } : {}) })),
  })
  const last = steps.at(-1)?.after ?? []
  return {
    rows: 1,
    cols: width,
    rowHeaderLabels: ['tails'],
    colHeaderLabels: Array.from({ length: width }, (_, k) => `${k + 1}`),
    colHeaderTitle: 'k',
    frames: [
      {
        values: row([]),
        states: {},
        prop: beam(-1),
        caption: 'tails 从空开始。<b>tails[k]</b> 记的是长度为 k 的上升子序列里<b>最小的结尾</b>，k 从 1 数起。把 a[] 里的数逐个二分，放到该去的位置。',
        formula: 'p=\\min\\{k\\mid tails[k]\\ge x\\}',
      },
      ...steps.map(({ x, pos, append, before, after }, i): Frame => ({
        values: row(after),
        states: { ...filled(after), [key(0, pos)]: 'current' },
        active: { r: 0, c: pos },
        prop: beam(i),
        caption: append
          ? pos === 0
            ? `a[${i + 1}]=<b>${x}</b> 是第一个数，放进第 <b>1</b> 格，长度是 <b>1</b>。`
            : `a[${i + 1}]=<b>${x}</b> 比 tails 末尾的 ${before[pos - 1]} 还大，<b>追加</b>到第 <b>${pos + 1}</b> 格，长度增长到 <b>${after.length}</b>。`
          : before[pos] === x
            ? `a[${i + 1}]=<b>${x}</b>：第一个 ≥ 它的是第 <b>${pos + 1}</b> 格的 <b>${x}</b>，两者相等，替换后不变。严格上升不能接相等的数，长度仍是 <b>${after.length}</b>。`
            : `a[${i + 1}]=<b>${x}</b>：第一个 ≥ 它的是第 <b>${pos + 1}</b> 格的 <b>${before[pos]}</b>，<b>替换</b>成 ${x}。总长度仍是 <b>${after.length}</b>，但长度为 ${pos + 1} 的结尾更小了，后面更容易接。`,
        formula: append ? `tails[${pos + 1}]=${x}\\ (\\text{追加})` : `tails[${pos + 1}]:\\ ${before[pos]}\\to ${x}`,
      })),
      {
        values: row(last),
        states: Object.fromEntries(last.map((_, k) => [key(0, k), 'chosen' as const])),
        prop: beam(a.length),
        caption: `扫完。tails 的<b>长度</b>就是答案：<b>${last.length}</b>。里面的数不一定是一条真的子序列，长度却一定对。`,
        formula: `\\text{LIS}=|tails|=${last.length}`,
      },
    ],
  }
}
