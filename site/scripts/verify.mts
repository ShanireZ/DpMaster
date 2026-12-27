import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { delimiter, resolve } from 'node:path'

export interface StepResult { code: number, output: string, seconds: number }

/**
 * 完整驗證的步驟，名稱對應 package.json 的 scripts。同一階段同時跑，前一階段全過才進下一階段。
 *
 * - test:unit 每個測試有 5 秒時限，與別的步驟搶 CPU 會誤報逾時，所以單獨跑。
 * - build 直接執行 scripts.build，不觸發 prebuild：check:content 與 check:seo 已證明產生的檔案是最新的。
 * - test:browser 自己會用滿處理器，所以單獨跑。
 */
export const VERIFY_STAGES: readonly (readonly string[])[] = [
  ['test:unit'],
  ['baseline:check', 'check:content', 'check:i18n', 'check:seo', 'test', 'lint'],
  ['build'],
  ['check:html', 'check:assets'],
  ['test:browser'],
]

/** live 時輸出直接接到終端機；否則收集起來，免得同時跑的步驟互相穿插。 */
export function runShell(command: string, live: boolean): Promise<StepResult> {
  const started = performance.now()
  const { promise, resolve: settle } = Promise.withResolvers<StepResult>()
  const chunks: Buffer[] = []
  const finish = (code: number) => settle({
    code,
    output: Buffer.concat(chunks).toString('utf8').trimEnd(),
    seconds: (performance.now() - started) / 1000,
  })
  const child = spawn(command, { shell: true, stdio: live ? 'inherit' : ['ignore', 'pipe', 'pipe'] })
  child.stdout?.on('data', (chunk: Buffer) => chunks.push(chunk))
  child.stderr?.on('data', (chunk: Buffer) => chunks.push(chunk))
  child.on('error', (error) => {
    chunks.push(Buffer.from(String(error)))
    finish(1)
  })
  // 被訊號終止時 code 是 null，一樣算失敗。
  child.on('close', (code) => finish(code ?? 1))
  return promise
}

/** 回傳失敗的步驟；某階段有失敗時，等同階段的步驟跑完就停。 */
export async function runStages(
  stages: readonly (readonly string[])[],
  run: (name: string, live: boolean) => Promise<StepResult>,
  log: (line: string) => void,
): Promise<string[]> {
  for (const stage of stages) {
    log(`[verify] ${stage.join(', ')}`)
    const results = await Promise.all(stage.map(async (name) => {
      const result = await run(name, stage.length === 1)
      if (result.output) log(`\n[${name}]\n${result.output}`)
      log(`[verify] ${name} ${result.code === 0 ? 'passed' : `FAILED (exit ${result.code})`} in ${result.seconds.toFixed(0)}s`)
      return { name, code: result.code }
    }))
    const failed = results.filter(({ code }) => code !== 0).map(({ name }) => name)
    if (failed.length > 0) return failed
  }
  return []
}

async function main() {
  const started = performance.now()
  const root = resolve(import.meta.dirname, '..')
  const { scripts } = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> }
  process.chdir(root)
  // 直接執行 scripts 的內容時，由這裡補上 pnpm 平常加的執行檔路徑。
  process.env.PATH = `${resolve(root, 'node_modules/.bin')}${delimiter}${process.env.PATH ?? ''}`

  const failed = await runStages(VERIFY_STAGES, (name, live) => {
    const command = scripts[name]
    if (!command) throw new Error(`package.json has no script named ${name}`)
    return runShell(command, live)
  }, console.log)
  const seconds = ((performance.now() - started) / 1000).toFixed(0)
  if (failed.length > 0) {
    console.error(`[verify] FAILED after ${seconds}s: ${failed.join(', ')}`)
    process.exitCode = 1
    return
  }
  console.log(`[verify] all ${VERIFY_STAGES.flat().length} checks passed in ${seconds}s`)
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) await main()
