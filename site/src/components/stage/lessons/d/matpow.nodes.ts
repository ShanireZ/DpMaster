import { companionMatrix, multiplyMatrix, traceMatrixPower } from '../../../../algorithms/matrix-power/index.ts'
import type { Matrix } from '../../../../algorithms/matrix-power/index.ts'
import { from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  fib: [[1, 1], [1, 0]],
  exponent: 13,
  coef: [1, 0, 1],
  /** 逐項遞推圖上寫出來的前幾項。 */
  shown: 6,
}
export const steps = () => traceMatrixPower(DATA.fib, DATA.exponent)
/** 上標字在圖上太小，用 ^ 寫。 */
export const power = (k: number) => (k === 1 ? 'M' : `M^${k}`)
const write = (matrix: Matrix) => `[${matrix.map((row) => `[${row.join(', ')}]`).join(', ')}]`
export function fib(count: number): number[] {
  const out = [1, 1]
  while (out.length < count) out.push(out.at(-1)! + out.at(-2)!)
  return out.slice(0, count)
}

/** 狀態 [F(2), F(1)] 依次穿過被選中的冪。 */
export function states(): { value: number[]; term: number; through: number | null }[] {
  const out: { value: number[]; term: number; through: number | null }[] = [{ value: [1, 1], term: 2, through: null }]
  for (const { bit, used, power: matrix } of steps()) {
    if (!used) continue
    const last = out.at(-1)!
    out.push({ value: multiplyMatrix([last.value], matrix)[0], term: last.term + 2 ** bit, through: bit })
  }
  return out
}

function explain(bit: number, used: boolean): string {
  if (bit === 0) return used ? '走一步的转移矩阵。这一位是 1，要乘进结果。' : '走一步的转移矩阵。这一位是 0，跳过。'
  return used ? '前一个自乘一次，步数翻倍。这一位是 1，要乘进结果。' : '前一个自乘一次，步数翻倍。这一位是 0，跳过。'
}

const powers = (): StageNode[] => steps().map(({ bit, used, power: matrix }) =>
  node(power(2 ** bit), write(matrix), explain(bit, used),
    bit === 0 ? [] : [`${power(2 ** (bit - 1))} × ${power(2 ** (bit - 1))} = ${power(2 ** bit)}`], bit === 0 ? [] : [from(bit - 1, `${power(2 ** (bit - 1))} 自乘`)]))

function top(): StageNode[] {
  const count = steps().length
  return [
    ...powers(),
    ...states().map(({ value, term, through }, i, all) => node(
      `[F(${term}), F(${term - 1})]`, value.join(', '),
      through === null ? '出发时的状态。' : `穿过 ${power(2 ** through)}，一次前进 ${2 ** through} 步。`,
      through === null ? [] : [`${all[i - 1].term} + ${2 ** through} = ${term}`],
      through === null ? [] : [from(count + i - 1, `前一个状态 ${all[i - 1].value.join(', ')}`), from(through, power(2 ** through))],
    )),
  ]
}

function explode(): StageNode[] {
  const terms = fib(DATA.shown)
  return [
    ...terms.map((value, i) => tagged(node(`f[${i + 1}]`, value, i < 2 ? '起点，直接给定。' : '前两项相加，只前进一格。', i < 2 ? [] : [`${terms[i - 1]} + ${terms[i - 2]} = ${value}`], i < 2 ? [] : [from(i - 1, `f[${i}] = ${terms[i - 1]}`), from(i - 2, `f[${i - 1}] = ${terms[i - 2]}`)]), String(value), 'up')),
    tagged(node('f[n]', undefined, 'n 大到 2⁶³ 时，一格一格走要九百多亿亿步。', ['O(n) 步'], [from(DATA.shown - 1, '后面还有几乎走不完的路')]), 'f[n]，n = 2^63', 'up', 'invalid'),
  ]
}

/** 正文用的例子：從 [F(5), F(4)] 走到 [F(6), F(5)]。 */
export function advance() {
  const f = fib(6)
  const old = [f[4], f[3]]
  return { old, next: multiplyMatrix([old], DATA.fib)[0] }
}
function step(): StageNode[] {
  const { old, next } = advance()
  const { fib: m } = DATA
  return [
    tagged(node('旧状态第一格 F(5)', old[0], '最近的一项。'), `F(5) = ${old[0]}`, 'up', 'source'),
    tagged(node('旧状态第二格 F(4)', old[1], '再往前的一项。'), `F(4) = ${old[1]}`, 'down', 'source'),
    ...m.flatMap((row, r) => row.map((value, c) => tagged(node(`M[${r}][${c}]`, value, value ? `让旧状态第 ${r + 1} 格流进新状态第 ${c + 1} 格。` : '0 是关上的，什么都不流过去。', [], [from(r, `F(${5 - r}) = ${old[r]}`, value !== 0)]), String(value), 'on'))),
    ...next.map((value, c) => tagged(node(`新状态第 ${c + 1} 格 F(${6 - c})`, value, c === 0 ? '第一列两个 1，旧的两项都流进来相加。' : '第二列只有一个 1，把 F(5) 原样搬过来。', [`${old[0]} × ${m[0][c]} + ${old[1]} × ${m[1][c]} = ${value}`], m.flatMap((row, r) => (row[c] ? [from(2 + r * 2 + c, `F(${5 - r}) × ${row[c]}`)] : []))), `F(${6 - c}) = ${value}`, 'down', 'accent')),
  ]
}

function square(): StageNode[] {
  const all = steps()
  const used = all.filter((item) => item.used)
  return [
    ...powers().map((item, i) => tagged(item, power(2 ** i), 'up', all[i].used ? 'chosen' : undefined)),
    ...all.map(({ bit, used: on }) => tagged(node(`n 的第 ${bit} 位`, on ? 1 : 0, on ? `值 ${2 ** bit}，要用 ${power(2 ** bit)}。` : `值 0，用不到 ${power(2 ** bit)}。`), on ? '1' : '0', 'on', on ? 'chosen' : undefined)),
    tagged(node(power(DATA.exponent), write(all.at(-1)!.result), '挑出来的幂乘在一起。', [`${used.map(({ bit }) => 2 ** bit).join(' + ')} = ${DATA.exponent}`], used.map(({ bit }) => from(bit, power(2 ** bit)))), `${power(DATA.exponent)} = ${used.map(({ bit }) => power(2 ** bit)).join(' · ')}`, 'down', 'accent'),
  ]
}

function rows(): StageNode[] {
  const m = companionMatrix(DATA.coef)
  const n = m.length
  return [
    ...DATA.coef.map((_, c) => tagged(node(`旧状态 a[x−${c + 1}]`, undefined, '推进之前就知道的一项。'), `a[x−${c + 1}]`, 'up', 'source')),
    ...m.flatMap((row, r) => row.map((value, c) => tagged(node(`第 ${r + 1} 行第 ${c + 1} 列`, value, value === 0 ? '用不到这一项。' : r === 0 ? `递推式里 a[x−${c + 1}] 的系数。` : '位移行唯一的 1：原样搬下来。', [], [from(c, `a[x−${c + 1}]`, value !== 0)]), String(value), 'on', value && r === 0 ? 'chosen' : undefined))),
    ...m.map((row, r) => tagged(node(r === 0 ? '新状态 a[x]' : `新状态 a[x−${r}]`, undefined, r === 0 ? '第一行真正做加法。' : '旧状态里现成的一项，往下移一格。', [r === 0 ? 'a[x] = a[x−1] + a[x−3]' : `a[x−${r}] = a[x−${r}]`], row.flatMap((value, c) => (value ? [from(n + r * n + c, `${value} × a[x−${c + 1}]`)] : []))), r === 0 ? 'a[x]' : `a[x−${r}]`, 'right', r === 0 ? 'accent' : undefined)),
  ]
}

export const NODES = { top, explode, step, square, rows }
