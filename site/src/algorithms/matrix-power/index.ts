export type Matrix = readonly (readonly number[])[]

const MOD = 1_000_000_007n

/** 逐項取模；中間用 BigInt，乘積才不會掉精度。 */
export function multiplyMatrix(a: Matrix, b: Matrix): number[][] {
  return a.map((row) => b[0].map((_, c) => Number(row.reduce((total, value, k) => (total + BigInt(value) * BigInt(b[k][c])) % MOD, 0n))))
}

export const identityMatrix = (order: number): number[][] =>
  Array.from({ length: order }, (_, r) => Array.from({ length: order }, (_unused, c) => (r === c ? 1 : 0)))

/** 係數 coef[t] 乘 a[x-1-t]：第一列放係數，其餘每列把舊分量原樣搬下來。 */
export const companionMatrix = (coef: readonly number[]): number[][] =>
  coef.map((_, r) => (r === 0 ? [...coef] : coef.map((_unused, c) => (c === r - 1 ? 1 : 0))))

export interface PowerStep {
  /** 指數的第幾位，0 是最低位。 */
  bit: number
  /** 這一位是 1，才把 power 乘進結果。 */
  used: boolean
  /** base 的 2^bit 次方，由前一個平方得到。 */
  power: number[][]
  result: number[][]
}

/** 由低位到高位走一遍指數的二進位。 */
export function traceMatrixPower(base: Matrix, exponent: number): PowerStep[] {
  const steps: PowerStep[] = []
  let power = base.map((row) => [...row])
  let result = identityMatrix(base.length)
  for (let [rest, bit] = [exponent, 0]; rest > 0; rest = Math.floor(rest / 2), bit++) {
    if (bit > 0) power = multiplyMatrix(power, power)
    const used = rest % 2 === 1
    if (used) result = multiplyMatrix(result, power)
    steps.push({ bit, used, power, result })
  }
  return steps
}
