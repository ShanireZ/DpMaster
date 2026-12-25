/** 0 沒有插頭，1 左括號，2 右括號。 */
export type Plug = 0 | 1 | 2
export type PlugAction = 'blocked' | 'open' | 'extend' | 'merge' | 'close'

export interface PlugStep {
  row: number
  col: number
  action: PlugAction
  left: Plug
  up: Plug
  /** 處理完這一格之後的輪廓線，由左往右 m+1 個位置；第 col 位是下插頭，第 col+1 位是右插頭。 */
  contour: Plug[]
}

export interface PlugResult {
  /** 經過所有空格的單條閉合回路有幾種。 */
  count: number
  /** 其中一種回路逐格的轉移；鋪不成時是空的。 */
  steps: PlugStep[]
  /** 處理完每一格之後，雜湊表裡還有幾個狀態。 */
  live: number[]
}

interface Entry {
  ways: number
  /** 第一個走到這個狀態的來源，用來還原一種鋪法。 */
  from: string
  step: PlugStep
}

const read = (key: string) => Array.from(key, Number) as Plug[]

/** 與位置 at 的括號配對的那一個。 */
function mate(contour: readonly Plug[], at: number): number {
  const way = contour[at] === 1 ? 1 : -1
  let depth = 0
  for (let i = at; i >= 0 && i < contour.length; i += way) {
    if (contour[i] === 0) continue
    depth += contour[i] === contour[at] ? 1 : -1
    if (depth === 0) return i
  }
  throw new RangeError('contour brackets must be balanced')
}

/** 輪廓線插頭 DP：1 是要經過的格子，0 是障礙。 */
export function solvePlugLoops(cells: readonly (readonly number[])[]): PlugResult {
  const rows = cells.length
  const cols = cells[0]?.length ?? 0
  if (rows < 1 || cols < 1 || cells.some((row) => row.length !== cols)) throw new RangeError('plug grid must be a non-empty rectangle')
  const free = (r: number, c: number) => cells[r]?.[c] === 1
  let last = -1
  cells.forEach((row, r) => row.forEach((_, c) => { if (free(r, c)) last = r * cols + c }))

  const layers: Map<string, Entry>[] = []
  const live: number[] = []
  let states = new Map([['0'.repeat(cols + 1), 1]])
  let count = 0
  let finish: Entry | null = null

  for (let index = 0; index < rows * cols; index++) {
    const row = Math.floor(index / cols)
    const col = index % cols
    const next = new Map<string, Entry>()
    for (const [from, ways] of states) {
      const before = read(from)
      const [left, up] = [before[col], before[col + 1]]
      const base = before.slice()
      base[col] = 0
      base[col + 1] = 0
      const put = (action: PlugAction, down: Plug, right: Plug, contour = base.slice()) => {
        contour[col] = down
        contour[col + 1] = right
        const key = contour.join('')
        const known = next.get(key)
        if (known) known.ways += ways
        else next.set(key, { ways, from, step: { row, col, action, left, up, contour } })
      }
      if (!free(row, col)) {
        if (left === 0 && up === 0) put('blocked', 0, 0)
        continue
      }
      if (left === 0 && up === 0) {
        if (free(row + 1, col) && free(row, col + 1)) put('open', 1, 2)
      } else if (left === 0 || up === 0) {
        const plug = (left || up) as Plug
        if (free(row + 1, col)) put('extend', plug, 0)
        if (free(row, col + 1)) put('extend', 0, plug)
      } else if (left === 1 && up === 2) {
        // 一條線自己碰頭：只有在最後一個空格、別處也沒有插頭時才合法。
        if (index !== last || base.some((plug) => plug !== 0)) continue
        count += ways
        finish ??= { ways, from, step: { row, col, action: 'close', left, up, contour: base } }
        put('close', 0, 0)
      } else {
        const joined = base.slice()
        if (left === up) {
          const other = mate(before, left === 1 ? col + 1 : col)
          joined[other] = left
        }
        put('merge', 0, 0, joined)
      }
    }
    layers.push(next)
    live.push(next.size)
    // 換行：整條輪廓線右移一位，最左邊補上空的左邊界。
    states = new Map(Array.from(next, ([key, { ways }]) => [col === cols - 1 ? `0${key.slice(0, cols)}` : key, ways]))
  }
  if (!finish) return { count, steps: [], live }

  const steps: PlugStep[] = []
  const closing = finish.step.row * cols + finish.step.col
  for (let index = rows * cols - 1; index > closing; index--) {
    steps.unshift({ row: Math.floor(index / cols), col: index % cols, action: 'blocked', left: 0, up: 0, contour: Array<Plug>(cols + 1).fill(0) })
  }
  let entry = finish
  for (let index = closing; ; index--) {
    steps.unshift(entry.step)
    if (index === 0) break
    const key = index % cols === 0 ? `${entry.from.slice(1)}0` : entry.from
    entry = layers[index - 1].get(key)!
  }
  return { count, steps, live }
}
