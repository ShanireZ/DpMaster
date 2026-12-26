// 單一建置目標：Cloudflare Worker 靜態資源（dist/）。
//
// 每種語言各建一份用戶端與伺服器端產物，再預繪製到同一個 dist/ 的語言前綴下。
// 資產檔名帶內容雜湊：three、React 這類與語言無關的模組八種語言共用同一個檔案。

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { build } from 'vite'
import { getLocale, LOCALES, SOURCE_LOCALE } from '../src/i18n/locales.ts'
import { prerenderSite } from './prerender.mts'

const outDir = resolve('dist')
const workDir = resolve('.prerender')
/** 每個處理程序約用 1 GB；四個一起跑已經把磁碟與 CPU 用滿。 */
const PARALLEL = process.env.CI ? 2 : 4

/** 同名必然同內容；不同就是雜湊失效，寧可停下也不要讓一種語言載入另一種的程式碼。 */
function publishAssets(from: string): void {
  const to = join(outDir, 'assets')
  mkdirSync(to, { recursive: true })
  for (const name of readdirSync(from)) {
    const target = join(to, name)
    if (!existsSync(target)) cpSync(join(from, name), target)
    else if (!readFileSync(target).equals(readFileSync(join(from, name)))) {
      throw new Error(`Two locales produced different content for assets/${name}`)
    }
  }
}

async function buildLocale(id: string): Promise<void> {
  const locale = getLocale(id)
  const isSource = locale.id === SOURCE_LOCALE
  const clientDir = join(workDir, id, 'client')
  const serverDir = join(workDir, id, 'server')
  process.env.DP_LOCALE = locale.id

  await build({
    mode: 'production',
    logLevel: 'warn',
    build: { outDir: clientDir, emptyOutDir: true, copyPublicDir: isSource },
  })
  await build({
    mode: 'production',
    logLevel: 'warn',
    build: { ssr: 'src/entry-prerender.ts', outDir: serverDir, emptyOutDir: true, copyPublicDir: false },
  })

  if (isSource) {
    for (const name of readdirSync(clientDir)) {
      if (name !== '.vite' && name !== 'assets' && name !== 'index.html') {
        cpSync(join(clientDir, name), join(outDir, name), { recursive: true })
      }
    }
  }
  await prerenderSite({ outDir, clientDir, serverEntry: join(serverDir, 'entry-prerender.js') })
}

function runLocale(id: string): Promise<void> {
  return new Promise<void>((resolvePromise, rejectPromise) => {
    const child = spawn(process.execPath, [import.meta.filename, '--locale', id], {
      stdio: 'inherit',
      env: { ...process.env, NODE_ENV: 'production' },
    })
    child.on('error', rejectPromise)
    child.on('exit', (code) => {
      if (code === 0) resolvePromise()
      else rejectPromise(new Error(`Building ${id} exited with code ${code}`))
    })
  })
}

async function buildAll(): Promise<void> {
  const revision = spawnSync('git', ['rev-parse', '--short=12', 'HEAD'], { encoding: 'utf8' })
  process.env.VITE_BUILD_ID = revision.status === 0 ? revision.stdout.trim() : 'unknown'
  rmSync(outDir, { recursive: true, force: true })
  rmSync(workDir, { recursive: true, force: true })
  mkdirSync(outDir, { recursive: true })

  // 開發時可用 DP_LOCALES=zh-Hans,en 只建幾種；發布一律全建。
  const ids = process.env.DP_LOCALES?.split(',') ?? LOCALES.map((locale) => locale.id)
  const queue = [...ids]
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) await runLocale(id)
  }))
  for (const id of ids) publishAssets(join(workDir, id, 'client', 'assets'))
  rmSync(workDir, { recursive: true, force: true })
}

const index = process.argv.indexOf('--locale')
if (index >= 0) await buildLocale(process.argv[index + 1])
else await buildAll()
