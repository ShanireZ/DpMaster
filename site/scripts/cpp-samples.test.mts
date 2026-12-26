// 課文裡的 C++ 真的能編譯、答案也對。
//
// 樣例由暴力解對拍後留下，放在 scripts/cpp-samples/<家族>.json。沒有 g++ 的機器只檢查
// 「每份程式都有樣例」；CI 的 Ubuntu 內建 g++，會編譯並執行全部程式。
import assert from 'node:assert/strict'
import { execFile, spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { after, describe, test } from 'node:test'
import { runInNewContext } from 'node:vm'

interface Sample {
  file: string
  code: string
  cases?: { input: string; output: string }[]
  /** 不是完整程式的片段：寫明為什麼不能執行。 */
  fragment?: string
}

const samplesDir = join(import.meta.dirname, 'cpp-samples')
const srcDir = join(import.meta.dirname, '..', 'src')
const DECLARATION = /const\s+(CODE_\w+)\s*=\s*(`(?:\\[\s\S]|[^`\\])*`)/g

function programs(): Map<string, string> {
  const found = new Map<string, string>()
  const files = ['content', 'pages'].flatMap((root) => (
    readdirSync(join(srcDir, root), { recursive: true, encoding: 'utf8' }).map((name) => join(srcDir, root, name))))
  for (const file of files) {
    if (!file.endsWith('.tsx') || file.endsWith('.test.tsx')) continue
    for (const [, code, literal] of readFileSync(file, 'utf8').matchAll(DECLARATION)) {
      // 樣板字串裡的 \\n 要還原成讀者看到、也複製得到的 \n。
      found.set(`${relative(srcDir, file).replaceAll('\\', '/')} ${code}`, runInNewContext(literal) as string)
    }
  }
  return found
}

function run(file: string, args: string[], input = ''): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(file, args, { timeout: 60_000, maxBuffer: 1 << 24 }, (error, stdout, stderr) => {
      if (error) reject(new Error(`${error.message}\n${stderr}`))
      else resolve(stdout)
    })
    child.stdin?.end(input)
  })
}

/** 行尾空白與換行形式不算答案的一部分，和評測機一致。 */
const normalize = (text: string) => text.replace(/\r/g, '').replace(/[ \t]+$/gm, '').trimEnd()

const samples = readdirSync(samplesDir).filter((name) => name.endsWith('.json'))
  .flatMap((name) => JSON.parse(readFileSync(join(samplesDir, name), 'utf8')) as Sample[])
const sources = programs()

test('every C++ program in a lesson has checked samples', () => {
  const covered = samples.map((sample) => `${sample.file} ${sample.code}`)
  assert.deepEqual([...covered].sort(), [...sources.keys()].sort())
  for (const sample of samples) {
    assert.ok(sample.fragment || sample.cases!.length >= 3, `${sample.file} ${sample.code}`)
  }
})

const hasCompiler = spawnSync('g++', ['--version']).status === 0
const concurrency = Math.max(1, Math.min(6, Math.floor(availableParallelism() / 2)))

describe('lesson programs give the right answers', { concurrency, skip: !hasCompiler && 'g++ is not installed' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'dp-cpp-'))
  after(() => rmSync(dir, { recursive: true, force: true }))

  samples.forEach((sample, index) => {
    const key = `${sample.file} ${sample.code}`
    const source = sources.get(key)
    if (sample.fragment || !source) return
    test(key, async () => {
      const program = join(dir, `${index}.exe`)
      writeFileSync(join(dir, `${index}.cpp`), source)
      await run('g++', ['-std=c++17', '-Wall', '-Wextra', '-Werror', '-D_GLIBCXX_ASSERTIONS', join(dir, `${index}.cpp`), '-o', program])
      for (const { input, output } of sample.cases!) {
        assert.equal(normalize(await run(program, [], input)), normalize(output), `input:\n${input}`)
      }
    })
  })
})
