import assert from 'node:assert/strict'

export interface VerifyCasesOptions<Input, Actual, Expected> {
  name: string
  cases: Iterable<Input>
  solve: (input: Input) => Actual
  oracle: (input: Input) => Expected
  equivalent?: (actual: Actual, expected: Expected) => boolean
  invariants?: readonly ((actual: Actual, input: Input, expected: Expected) => void)[]
}

export function verifyCases<Input, Actual, Expected>({ name, cases, solve, oracle, equivalent, invariants = [] }: VerifyCasesOptions<Input, Actual, Expected>): number {
  let checked = 0
  for (const input of cases) {
    const actual = solve(input)
    const expected = oracle(input)
    const message = `${name} failed for ${JSON.stringify(input)}`
    if (equivalent) assert.equal(equivalent(actual, expected), true, message)
    else assert.deepEqual(actual, expected, message)
    for (const invariant of invariants) invariant(actual, input, expected)
    checked++
  }
  assert.ok(checked > 0, `${name} must execute at least one case`)
  return checked
}

export function* vectors<Value>(alphabet: readonly Value[], maxLength: number, includeEmpty = true): Generator<Value[], void, undefined> {
  if (includeEmpty) yield []
  for (let length = 1; length <= maxLength; length++) {
    const current: Value[] = Array(length)
    function* fill(index: number): Generator<Value[], void, undefined> {
      if (index === length) {
        yield current.slice()
        return
      }
      for (const value of alphabet) {
        current[index] = value
        yield* fill(index + 1)
      }
    }
    yield* fill(0)
  }
}

