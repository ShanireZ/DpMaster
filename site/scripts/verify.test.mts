import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { runShell, runStages, VERIFY_STAGES, type StepResult } from './verify.mts'

const { scripts } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')) as {
  scripts: Record<string, string>
}

const passed = (seconds = 0): StepResult => ({ code: 0, output: '', seconds })
const silent = () => {}

test('verification runs every check exactly once', () => {
  assert.deepEqual(VERIFY_STAGES.flat().toSorted(), [
    'baseline:check', 'build', 'check:assets', 'check:content', 'check:html', 'check:i18n',
    'check:seo', 'lint', 'test', 'test:browser', 'test:unit',
  ])
  for (const name of VERIFY_STAGES.flat()) assert.ok(scripts[name], `package.json has no ${name}`)
  assert.equal(scripts.verify, 'node scripts/verify.mts')
})

test('verification keeps the order its steps depend on', () => {
  const stageOf = (name: string) => VERIFY_STAGES.findIndex((stage) => stage.includes(name))
  // 略過 prebuild 的前提：產生的檔案已先核對過。
  assert.ok(stageOf('check:content') < stageOf('build'))
  assert.ok(stageOf('check:seo') < stageOf('build'))
  for (const name of ['check:html', 'check:assets', 'test:browser']) assert.ok(stageOf('build') < stageOf(name))
  // 這三項受時限或整機負載影響，不能與別的步驟同時跑。
  for (const name of ['test:unit', 'build', 'test:browser']) assert.deepEqual(VERIFY_STAGES[stageOf(name)], [name])
})

test('steps of one stage overlap and the next stage waits for all of them', async () => {
  const events: string[] = []
  const release = Promise.withResolvers<void>()
  const failed = await runStages([['a', 'b'], ['c']], async (name) => {
    events.push(`start ${name}`)
    if (name === 'a') await release.promise
    if (name === 'b') release.resolve()
    events.push(`end ${name}`)
    return passed()
  }, silent)
  assert.deepEqual(failed, [])
  assert.deepEqual(events.slice(0, 2), ['start a', 'start b'])
  assert.deepEqual(events.slice(-2), ['start c', 'end c'])
})

test('a failure is reported with its output, its stage finishes, and later stages never start', async () => {
  const started: string[] = []
  const lines: string[] = []
  const failed = await runStages([['a', 'b'], ['c']], async (name) => {
    started.push(name)
    return name === 'a' ? { code: 3, output: 'the reason', seconds: 1 } : passed()
  }, (line) => lines.push(line))
  assert.deepEqual(failed, ['a'])
  assert.deepEqual(started, ['a', 'b'])
  assert.ok(lines.some((line) => line.includes('the reason')))
})

test('a shell step returns its exit code and both output streams', async () => {
  const result = await runShell(`node -e "console.log('out'); console.error('err'); process.exit(7)"`, false)
  assert.equal(result.code, 7)
  assert.match(result.output, /out/)
  assert.match(result.output, /err/)
  assert.notEqual((await runShell('dpmaster-no-such-command', false)).code, 0)
})
