import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const valueAfter = (flag: string, fallback: string) => {
  const index = args.indexOf(flag)
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback
}
const host = valueAfter('--host', '127.0.0.1')
const port = Number(valueAfter('--port', '4173'))
// 相對指令碼自身解析，而不是相對 cwd：Playwright 從 site/ 啟動，
// 工作區級 launch.json 從工作區根啟動，兩邊都要能找到產物。
const root = resolve(fileURLToPath(new URL('../dist/', import.meta.url)))

const contentTypes: Record<string, string | undefined> = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
}

function safeFile(relative: string) {
  const path = resolve(root, normalize(relative).replace(/^[/\\]+/, ''))
  return path === root || path.startsWith(`${root}${sep}`) ? path : null
}

function candidateFor(pathname: string) {
  const decoded = decodeURIComponent(pathname)
  const relative = decoded === '/' ? 'index.html' : decoded.slice(1)
  const candidates = [
    relative,
    `${relative}.html`,
    join(relative, 'index.html'),
  ]
  return candidates
    .map(safeFile)
    .find((path) => path && existsSync(path) && statSync(path).isFile())
}

/** 與 Cloudflare 的 `404-page` 一致：往上找最近的 404.html，各語言用自己的那一頁。 */
function notFoundPage(pathname: string) {
  let folder = pathname
  while (folder.lastIndexOf('/') > 0) {
    folder = folder.slice(0, folder.lastIndexOf('/'))
    const page = safeFile(`${folder}/404.html`)
    if (page && existsSync(page)) return page
  }
  return join(root, '404.html')
}

const server = createServer((request, response) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || host}`)
  if (url.pathname === '/api/analytics') {
    response.writeHead(request.method === 'POST' ? 204 : 405, {
      Allow: 'POST',
      'Cache-Control': 'no-store',
    })
    response.end()
    return
  }

  let file
  try {
    file = candidateFor(url.pathname)
  } catch {
    file = null
  }
  const status = file ? 200 : 404
  const target = file ?? notFoundPage(url.pathname)
  response.writeHead(status, {
    'Content-Type': contentTypes[extname(target)] ?? 'application/octet-stream',
    'Cache-Control': extname(target) === '.html' ? 'no-store' : 'public, max-age=3600',
  })
  if (request.method === 'HEAD') {
    response.end()
    return
  }
  createReadStream(target).pipe(response)
})

server.listen(port, host, () => {
  console.log(`[preview] listening on http://${host}:${port}`)
})
