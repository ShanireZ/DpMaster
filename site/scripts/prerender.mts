import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { JSDOM } from 'jsdom'
import type { Manifest } from 'vite'
import { localizedPath, SOURCE_LOCALE } from '../src/i18n/locales.ts'
import { isPublicPath, PRERENDER_PATHS, PUBLIC_PATHS } from '../src/lib/publicRoutes.ts'
import { replaceRouteHead } from '../src/lib/seoHead.ts'
import { writeMarkdownRepresentation } from './markdown-representation.mts'
import { renderRouteAssetLinks } from './route-assets.mts'

export function settleSuspenseMarkup(markup: string): string {
  if (!markup.includes('<!--$?-->')) return markup
  const fragment = JSDOM.fragment(markup)

  while (true) {
    const template = [...fragment.querySelectorAll('template[id^="B:"]')][0]
    if (!template) break

    const segmentId = template.id.replace(/^B:/, 'S:')
    const segment = [...fragment.querySelectorAll('[id]')]
      .find((element) => element.id === segmentId)
    const start = template.previousSibling
    let end: ChildNode | null | undefined = template.nextSibling
    while (!(end?.nodeType === 8 && end.nodeValue === '/$')) end = end?.nextSibling

    if (!segment || start?.nodeType !== 8 || start.nodeValue !== '$?' || !end) {
      throw new Error(`Unable to settle React Suspense segment ${template.id}`)
    }

    start.nodeValue = '$'
    let fallbackNode: ChildNode = template
    while (fallbackNode !== end) {
      const next = fallbackNode.nextSibling
      fallbackNode.remove()
      fallbackNode = next!
    }
    while (segment.firstChild) {
      end.parentNode!.insertBefore(segment.firstChild, end)
    }
    segment.remove()
  }

  fragment.querySelectorAll('script').forEach((script) => script.remove())
  const container = fragment.ownerDocument.createElement('div')
  container.append(fragment)
  const settled = container.innerHTML
  if (settled.includes('<!--$?-->') || /\sid="(?:B|S):/.test(settled)) {
    throw new Error('React prerender left an unsettled Suspense segment')
  }
  return settled
}

function documentForRoute(
  template: string,
  routeMarkup: string,
  routeHead: string,
  routeCss: string,
): string {
  const withHead = replaceRouteHead(template, routeHead)
  const root = '<div id="root"></div>'
  if (!withHead.includes(root)) throw new Error('Built index.html is missing the empty root')
  const missingAssets = routeCss
    .split('\n')
    .filter((line) => {
      const href = line.match(/\shref="([^"]+)"/)?.[1]
      return !href || !withHead.includes(`href="${href}"`)
    })
    .join('\n')
  const withCss = missingAssets
    ? withHead.replace('</head>', `${missingAssets}\n  </head>`)
    : withHead
  // 產物裡不注入任何統計 beacon：Cloudflare Web Analytics / RUM 由 Cloudflare
  // 代理自動注入，手動再加一份會讓同一次瀏覽重複計數。scripts/check-html.mts 鎖死這條。
  return withCss.replace(root, `<div id="root">${routeMarkup}</div>`)
}

function writeHtml(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content, 'utf8')
}

function writeRouteVariants(outDir: string, path: string, content: string): void {
  if (path === '/') {
    writeHtml(join(outDir, 'index.html'), content)
    return
  }
  const relative = path.slice(1)
  writeHtml(join(outDir, `${relative}.html`), content)
  writeHtml(join(outDir, relative, 'index.html'), content)
}

type ServerEntry = typeof import('../src/entry-prerender.ts')

export interface PrerenderTarget {
  /** 發布目錄；所有語言寫進同一個目錄，各自在自己的前綴下。 */
  outDir: string
  /** 這種語言的用戶端產物（index.html 與 manifest）。 */
  clientDir: string
  serverEntry: string
}

export async function prerenderSite({ outDir, clientDir, serverEntry }: PrerenderTarget): Promise<void> {
  const server: ServerEntry = await import(`${pathToFileURL(serverEntry).href}?time=${Date.now()}`)
  const { LOCALE: locale, SITE: site, generateDiscoveryFiles, getPageMeta, renderRoute, renderRouteHead } = server
  const isSource = locale.id === SOURCE_LOCALE
  const manifest: Manifest = JSON.parse(readFileSync(join(clientDir, '.vite', 'manifest.json'), 'utf8'))
  const template = readFileSync(join(clientDir, 'index.html'), 'utf8')
    .replace('<html lang="zh-Hans">', `<html lang="${locale.lang}">`)
  if (!template.includes(`<html lang="${locale.lang}">`)) throw new Error('index.html is missing its language')
  // 內部評審頁只有來源語言。
  const paths = isSource ? PRERENDER_PATHS : PUBLIC_PATHS
  let markdownCount = 0

  const documentFor = async (path: string) => documentForRoute(
    template,
    settleSuspenseMarkup(await renderRoute(path)),
    renderRouteHead(getPageMeta(path, site), site),
    renderRouteAssetLinks(manifest, path),
  )

  for (const path of paths) {
    const page = getPageMeta(path, site)
    const pathname = localizedPath(path, locale.prefix)
    const document = await documentFor(path)
    writeRouteVariants(outDir, pathname, document)
    if (isPublicPath(path) && page.canonical) {
      writeMarkdownRepresentation({
        outDir,
        pathname,
        html: document,
        canonical: page.canonical,
        summary: page.summary,
      })
      markdownCount += 1
    }
  }

  // Cloudflare 取路徑上最近的 404.html，因此每種語言各有一份。
  const localeDir = join(outDir, locale.prefix)
  writeHtml(join(localeDir, '404.html'), await documentFor('/__dp-not-found__'))

  const discovery = generateDiscoveryFiles(site)
  // sitemap、robots 與路由表全站只有一份；llms.txt 每種語言各有一份。
  for (const name of isSource ? Object.keys(discovery) : ['llms.txt']) {
    writeHtml(join(localeDir, name), discovery[name])
  }
  console.log(
    `[prerender] ${locale.lang}: ${paths.length} routes + ${markdownCount} Markdown representations + 404`,
  )
}
