import type { VizModel, Frame, CellState, Arrow } from '../../dp-engine/types.ts'
import { waysProp } from './ways.ts'
import { key } from '../../dp-engine/types.ts'
import { recordCountKnapsack } from '../../../algorithms/knapsack-variant/internal.ts'
import type { CountKnapsackItem } from '../../../algorithms/knapsack-variant/index.ts'

// 撤銷演示只關心重量；對應洛谷 P4141「消失之物」。
export type UndoItem = CountKnapsackItem

// 把非 null 的單元全部標成 settled（從 variantSolver 複製的樣板）。
function settled(vals: (number | null)[][]): Record<string, CellState> {
  const s: Record<string, CellState> = {}
  for (let r = 0; r < vals.length; r++)
    for (let c = 0; c < vals[r].length; c++) if (vals[r][c] !== null) s[key(r, c)] = 'settled'
  return s
}

/**
 * 撤銷視覺化 · 洛谷 P4141「消失之物」。
 * 分兩幕：
 *   第一幕，先把全部物品都放進去，倒序 f[j] += f[j-w] 建好全集方案數 f[j]（多影格展示）。
 *   第二幕，從全集拷一份 g=f，對選定的第 k 件做逆操作 g[j] -= g[j-w]，
 *            方向與加時相反（正序 j:w→m），逐影格把這件「退」出去。
 * 末影格對比：全集 f[j]（含第 k 件）vs 缺第 k 件 g[j]。
 * 網格兩行：第 0 行 f（全集，第二幕保持不動作參照），第 1 行 g（正在被退掉第 k 件）。
 */
export function undoKnapsack(items: UndoItem[], W: number, victim: number): VizModel {
  const n = items.length
  const run = recordCountKnapsack(items, W, victim)
  const k = run.result.victimIndex ?? 0
  const wk = n > 0 ? items[k].w : 0

  const f = run.result.counts

  // 兩行網格：第 0 行 = 全集 f，第 1 行 = 撤銷中的 g。
  // 第一幕裡 g 行整行留空（null），只演 f 行的累加。
  const fRow: (number | null)[] = Array<number | null>(W + 1).fill(0)
  fRow[0] = 1
  let gRow: (number | null)[] = Array<number | null>(W + 1).fill(null)
  const snap = (): (number | null)[][] => [fRow.slice(), gRow.slice()]

  // ways[j]：湊出 j 的每一種方案各用了哪些物品，供舞台上的量槽使用。
  const weights = items.map((item) => item.w)
  const ways: number[][][] = Array.from({ length: W + 1 }, (_, j) => (j === 0 ? [[]] : []))
  /** 用到第 k 件的方案：退掉時標成錯誤色。 */
  const leaving = (way: readonly number[]) => (way.includes(k) ? 'bad' as const : undefined)

  const frames: Frame[] = []

  // ---------- 第一幕：建全集 f[j]（倒序 += ）----------
  frames.push({
    values: snap(),
    states: settled(snap()),
    caption:
      `<b>第一步：考虑全部 ${n} 件物品。</b>初值 <b>f[0]=1</b>，其余 f[j]=0，下面逐件逆推累加，得到方案数 f[j]。`,
    formula: 'f[0]=1,\\ f[j]=0\\ (j>0)',
    prop: waysProp(ways[W], weights, W),
  })

  for (const event of run.events) {
      if (event.type !== 'count-cell') continue
      const { itemIndex: i, weight: w, capacity: j, before: old, add, after: now } = event
      const grew = add > 0
      fRow[j] = now
      ways[j] = [...ways[j], ...ways[j - w].map((way) => [...way, i])]

      const states: Record<string, CellState> = settled(snap())
      const arrows: Arrow[] = [
        { from: { r: 0, c: j - w }, to: { r: 0, c: j }, kind: grew ? 'chosen' : 'source' },
      ]
      states[key(0, j - w)] = grew ? 'chosen' : 'source'
      states[key(0, j)] = 'current'

      const caption = grew
        ? `加入物品 <b>${i + 1}</b>（w=${w}），<b>逆推</b>到 j=${j}。加上 f[${j - w}]=<b>${add}</b>，f[${j}] 从 <b>${old}</b> 变为 <b>${now}</b>。`
        : `加入物品 <b>${i + 1}</b>（w=${w}），<b>逆推</b>到 j=${j}。来源 f[${j - w}]=0，f[${j}] 保持 <b>${now}</b>。`
      // ★formula 內禁中文，純符號
      const formula = `f[${j}]\\gets f[${j}]+f[${j - w}]=${old}+${add}=${now}`
      frames.push({ values: snap(), states, active: { r: 0, c: j }, arrows, caption, formula, prop: waysProp(ways[j], weights, j, (_, item) => (item === i ? 'current' : undefined)) })
  }

  // 全集建成，作一影格收束（f 行全高亮）。
  {
    const st = settled(snap())
    for (let j = 0; j <= W; j++) st[key(0, j)] = 'chosen'
    frames.push({
      values: snap(),
      states: st,
      caption:
        `<b>全部 ${n} 件都考虑完了</b>，<b>f[${W}]=${f[W]}</b>。接下来求没有第 <b>${k + 1}</b> 件（w=${wk}）时的方案数，不必重算，只要减去用到它的方案。`,
      formula: `f[${W}]=${f[W]}`,
      prop: waysProp(ways[W], weights, W),
    })
  }

  if (n === 0 || wk > W) {
    // 極端備援：沒有物品或該件比容量還大（退不動），直接給末影格。
    gRow = (run.result.withoutVictim ?? f).slice()
    const st = settled(snap())
    for (let j = 0; j <= W; j++) {
      st[key(0, j)] = 'settled'
      st[key(1, j)] = 'chosen'
    }
    frames.push({
      values: snap(),
      states: st,
      caption:
        `第 ${k + 1} 件的重量 ${wk} 超过容量 ${W}，没有方案用到它，所以 g[j] 与 f[j] 完全相同。`,
      formula: `g[j]=f[j]`,
      prop: waysProp(ways[W], weights, W),
    })
    return pack(frames, W, k)
  }

  // ---------- 第二幕：拷 g=f，逆操作 g[j] -= g[j-w] 退掉第 k 件（正序）----------
  gRow = fRow.slice() // 從全集出發：g ← f
  {
    const st = settled(snap())
    for (let j = 0; j <= W; j++) {
      st[key(1, j)] = 'current'
    }
    frames.push({
      values: snap(),
      states: st,
      caption:
        `<b>第二步：把 f 复制到 g</b>，只在 g 上修改。要去掉第 <b>${k + 1}</b> 件（w=${wk}），就从小到大做 g[j] −= g[j−w]。<strong>j 从 ${wk} 正推到 ${W}</strong>，因为减去的 g[j−w] 必须已经不含这一件。`,
      formula: `g[j]\\gets f[j]`,
      prop: waysProp(ways[W], weights, W, leaving),
    })
  }

  // 正序事件由領域 Implementation 產生，Adapter 只負責重放。
  for (const event of run.events) {
    if (event.type !== 'undo-cell') continue
    const { capacity: j, before: old, subtract: sub, after: now } = event
    const changed = sub > 0
    gRow[j] = now

    const states: Record<string, CellState> = settled(snap())
    const arrows: Arrow[] = [
      { from: { r: 1, c: j - wk }, to: { r: 1, c: j }, kind: changed ? 'chosen' : 'source' },
    ]
    states[key(1, j - wk)] = changed ? 'chosen' : 'source'
    states[key(1, j)] = 'current'
    // 頂上對照：同列全集 f 標為 source，直觀看到「退掉後比全集少了多少」。
    states[key(0, j)] = 'source'

    const caption = changed
      ? `去掉第 <b>${k + 1}</b> 件（w=${wk}），<b>正推</b>到 j=${j}。用到它的方案有 g[${j - wk}]=<b>${sub}</b> 种，g[${j}] 从 <b>${old}</b> 减为 <b>${now}</b>。`
      : `去掉第 <b>${k + 1}</b> 件（w=${wk}），<b>正推</b>到 j=${j}。g[${j - wk}]=0，没有方案用到它，g[${j}] 保持 <b>${now}</b>。`
    // ★formula 內禁中文，純符號；用 w_k 標明退的是第 k 件
    const formula = `g[${j}]\\gets g[${j}]-g[${j - wk}]=${old}-${sub}=${now}`
    frames.push({ values: snap(), states, active: { r: 1, c: j }, arrows, caption, formula, prop: waysProp(ways[j], weights, j, leaving) })
  }

  // ---------- 末影格：全集 f[j] vs 缺第 k 件 g[j] 逐格對比 ----------
  {
    const st = settled(snap())
    for (let j = 0; j <= W; j++) {
      st[key(0, j)] = 'source' // 全集作參照
      st[key(1, j)] = 'chosen' // 缺件結果高亮
    }
    // 找一處「方案數被退掉」的容量，點名教學點。
    let demoJ = W
    for (let j = W; j >= 1; j--) {
      if ((gRow[j] as number) !== f[j]) {
        demoJ = j
        break
      }
    }
    const drop =
      f[demoJ] !== (gRow[demoJ] as number)
        ? `例如容量 ${demoJ}：f[${demoJ}]=<b>${f[demoJ]}</b>，g[${demoJ}]=<b>${gRow[demoJ]}</b>，少掉的是<strong>用到第 ${k + 1} 件</strong>的那些方案。`
        : `这里每个容量的方案数都没有改变。`
    frames.push({
      values: snap(),
      states: st,
      caption:
        `<b>完成。</b>上行 f[j] 是全部物品的方案数，下行 g[j] 是<strong>没有第 ${k + 1} 件</strong>的方案数。 ${drop} 去掉一件只要 <b>O(m)</b> 时间。`,
      formula: `g[${demoJ}]=${gRow[demoJ]},\\quad f[${demoJ}]=${f[demoJ]}`,
      prop: waysProp(ways[demoJ].filter((way) => !way.includes(k)), weights, demoJ),
    })
  }

  return pack(frames, W, k)
}

// 組裝 VizModel：兩行 f / g，列頭為容量 0..W。
function pack(frames: Frame[], W: number, k: number): VizModel {
  return {
    rows: 2,
    cols: W + 1,
    rowHeaderLabels: ['f 全部', `g 缺 ${k + 1}`],
    colHeaderLabels: Array.from({ length: W + 1 }, (_, j) => `${j}`),
    frames,
  }
}
