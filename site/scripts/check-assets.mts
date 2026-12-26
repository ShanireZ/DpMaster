import { existsSync, readdirSync, statSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'

export interface AssetBudget {
  total: number
  file: number
  css: number
}

export interface AssetFile {
  path: string
  bytes: number
}

export interface AssetReport {
  ok: boolean
  total: number
  files: AssetFile[]
  errors: string[]
}

// 總量是八種語言加起來：與語言無關的模組共用一份，課文與介面各一份（2026-12-26 實測 26.7 MB）。
// 讀者只下載自己那一種語言。
export const ASSET_BUDGET: Readonly<AssetBudget> = Object.freeze({
  total: 28_000_000,
  file: 760_000,
  css: 80_000,
})

// 建置只發布 woff2：Baseline 目標瀏覽器全部支援，舊格式只會佔預算、不會被下載。
const LEGACY_FONT_EXTENSIONS = new Set(['.woff', '.ttf', '.otf', '.eot'])

function filesUnder(root: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name)
    if (entry.isDirectory()) files.push(...filesUnder(path))
    else if (entry.isFile()) files.push(path)
  }
  return files
}

function format(bytes: number) {
  return new Intl.NumberFormat('en-US').format(bytes)
}

export function checkAssets(root: string, budget: Readonly<AssetBudget> = ASSET_BUDGET): AssetReport {
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    return { ok: false, total: 0, files: [], errors: [`Missing build directory: ${root}`] }
  }
  const files = filesUnder(root).map((path) => ({ path, bytes: statSync(path).size }))
  const total = files.reduce((sum, file) => sum + file.bytes, 0)
  const errors: string[] = []
  if (total > budget.total) errors.push(`Total output ${format(total)} exceeds ${format(budget.total)} bytes`)
  for (const file of files) {
    if (LEGACY_FONT_EXTENSIONS.has(extname(file.path).toLowerCase())) {
      errors.push(`${file.path} is a legacy font format; only woff2 is published`)
    }
    const limit = extname(file.path).toLowerCase() === '.css' ? budget.css : budget.file
    if (file.bytes > limit) {
      errors.push(`${file.path} is oversized: ${format(file.bytes)} > ${format(limit)} bytes`)
    }
  }
  return { ok: errors.length === 0, total, files, errors }
}

function main() {
  const root = resolve(process.argv[2] ?? 'dist')
  const result = checkAssets(root)
  if (!result.ok) {
    for (const error of result.errors) console.error(`[assets] ${error}`)
    process.exitCode = 1
    return
  }
  const largest = result.files.reduce<AssetFile | null>((best, file) => (file.bytes > (best?.bytes ?? -1) ? file : best), null)
  console.log(
    `[assets] ${result.files.length} files, ${format(result.total)} bytes total, largest ${largest ? `${format(largest.bytes)} bytes` : 'n/a'}`,
  )
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) main()
