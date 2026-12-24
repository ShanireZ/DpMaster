/** 隨機例子用的整數，兩端都包含。 */
export const between = (low: number, high: number) => low + Math.floor(Math.random() * (high - low + 1))

export const list = <T>(length: number, make: (index: number) => T): T[] => Array.from({ length }, (_, i) => make(i))

export function shuffled<T>(items: readonly T[]): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = between(0, i)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** 改變網格大小：留下原有的格子，新格由 fill 決定。 */
export const resized = (cells: readonly (readonly number[])[], rows: number, cols: number, fill: (r: number, c: number) => number) =>
  list(rows, (r) => list(cols, (c) => cells[r]?.[c] ?? fill(r, c)))
