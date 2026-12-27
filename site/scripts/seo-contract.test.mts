import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { CLIENT_RUNTIME } from '../src/config/client-runtime.ts'
import { SITE, SITE_ORIGIN } from '../src/config/site.ts'
import { PARTS } from '../src/data/catalog.ts'
import {
  ROUTE_CONTENT_DIGEST_VERSION,
  ROUTE_CONTENT_DIGESTS,
} from '../src/data/routeLastModified.ts'
import { LOCALES, localizedPath } from '../src/i18n/locales.ts'
import { getPageMeta } from '../src/lib/pageMeta.ts'
import {
  INTERNAL_PATHS,
  PRERENDER_PATHS,
  PUBLIC_PATHS,
} from '../src/lib/publicRoutes.ts'
import { renderRouteHead } from '../src/lib/seoHead.ts'

const siteRoot = new URL('../', import.meta.url)
const NEWLINE = String.fromCharCode(10)

function isW3CDateTime(value: unknown): boolean {
  return (
    typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}T/.test(value)
    && !Number.isNaN(Date.parse(value))
  )
}

async function siteSource(path: string): Promise<string> {
  return readFile(new URL(path, siteRoot), 'utf8')
}

test('the 47-route catalog is the single public-route contract', () => {
  assert.equal(PUBLIC_PATHS.length, 47)
  assert.equal(new Set(PUBLIC_PATHS).size, 47)
  assert.equal(PARTS.length, 7)
  assert.equal(
    PARTS.flatMap((part) => part.types.filter((type) => type.status === 'ready')).length,
    37,
  )
})

test('the internal specimen is prerendered but excluded from public discovery', () => {
  assert.deepEqual(INTERNAL_PATHS, ['/lab/body-demo-standard'])
  assert.equal(PRERENDER_PATHS.length, 48)
  assert.equal(PUBLIC_PATHS.includes(INTERNAL_PATHS[0]), false)
  const meta = getPageMeta(INTERNAL_PATHS[0], SITE)
  assert.equal(meta.indexable, false)
  assert.equal(meta.canonical, null)
})

test('the single origin owns every canonical and every page lists all languages', () => {
  assert.equal(SITE_ORIGIN, SITE.origin)
  assert.equal(SITE.origin, 'https://dp.round1.cc')
  assert.equal(CLIENT_RUNTIME.productionHostname, 'dp.round1.cc')
  // API 一律同源：沒有跨域端點，也就沒有跨站 CORS 面。
  assert.equal(CLIENT_RUNTIME.analyticsEndpoint, '/api/analytics')
  assert.equal(CLIENT_RUNTIME.feedbackEndpoint, '/api/feedback')

  for (const path of PUBLIC_PATHS) {
    const meta = getPageMeta(path, SITE)
    assert.equal(meta.canonical, `${SITE.origin}${path}`)
    assert.equal(meta.indexable, true)
    const head = renderRouteHead(meta, SITE)
    for (const locale of LOCALES) {
      assert.ok(head.includes(`hreflang="${locale.lang}" href="${SITE.origin}${localizedPath(path, locale.prefix)}"`), `${path} ${locale.id}`)
    }
    assert.ok(head.includes(`hreflang="x-default" href="${SITE.origin}${path}"`), path)
    assert.ok(meta.description.length >= 30)
    assert.ok(meta.summary.length >= 30)
    assert.equal(isW3CDateTime(meta.dateModified), true)
  }
})

test('nothing in the shipped site still points at a retired domain or region', async () => {
  const files = [
    'src/config/site.ts',
    'src/lib/pageMeta.ts',
    'src/lib/seoHead.ts',
    'src/lib/discovery.ts',
    'src/analytics/index.ts',
    'index.html',
    'wrangler.jsonc',
    'worker.js',
    'public/sitemap.xml',
    'public/robots.txt',
    'public/llms.txt',
  ]
  for (const file of files) {
    const source = await siteSource(file)
    assert.doesNotMatch(source, /betaoi/i, file)
    assert.doesNotMatch(source, /edgeone/i, file)
  }
})

test('all families and lessons derive branded metadata from the catalog', () => {
  const home = getPageMeta('/', SITE)
  assert.equal(home.title, 'DP大师 · 动态规划图解教程')
  assert.doesNotMatch(home.description, /动态规划交互式教程/)

  for (const part of PARTS) {
    const family = getPageMeta(`/part/${part.id}`, SITE)
    assert.equal(family.title, `${part.title} · DP大师`)
    assert.match(family.description, new RegExp(part.title))
    assert.equal(family.routeKind, 'family')

    for (const type of part.types.filter((entry) => entry.status === 'ready')) {
      const lesson = getPageMeta(
        `/part/${part.id}/${type.slug}`,
        SITE,
      )
      assert.equal(lesson.title, `${type.title} · ${part.title} · DP大师`)
      assert.equal(lesson.ogType, 'article')
      assert.equal(lesson.routeKind, 'lesson')
      assert.equal(lesson.breadcrumbs.length, 3)
    }
  }
})

test('every lesson opens with a direct answer that search results and AI answers can quote', () => {
  const lessons = PARTS.flatMap((part) => part.types.filter((entry) => entry.status === 'ready').map((type) => (
    getPageMeta(`/part/${part.id}/${type.slug}`, SITE))))
  for (const lesson of lessons) {
    // 摘要是「問題？回答」；描述只放回答，開頭就是結論。
    assert.ok(lesson.summary.endsWith(lesson.description), lesson.path)
    assert.match(lesson.summary, /^[^？]+？/, lesson.path)
    assert.ok(lesson.description.length >= 40 && lesson.description.length <= 120, `${lesson.path} ${lesson.description.length}`)
  }
  const pages = PUBLIC_PATHS.map((path) => getPageMeta(path, SITE))
  assert.equal(new Set(pages.map((page) => page.description)).size, pages.length)
  assert.equal(new Set(pages.map((page) => page.title)).size, pages.length)
})

test('unknown routes are explicitly non-indexable and have no canonical alternates', () => {
  const meta = getPageMeta('/part/z/missing', SITE)
  assert.equal(meta.title, '页面未找到 · DP大师')
  assert.equal(meta.canonical, null)
  assert.equal(meta.indexable, false)
  assert.equal(meta.routeKind, 'not-found')
})

test('RouteMeta owns every dynamic SEO tag including JSON-LD and noindex', async () => {
  const [adapter, appContent] = await Promise.all([
    siteSource('src/components/seo/RouteMeta.tsx'),
    siteSource('src/app/AppContent.tsx'),
  ])

  assert.match(adapter, /useLocation\(\)/)
  assert.match(adapter, /const site = SITE/)
  assert.match(adapter, /getPageMeta\(location\.pathname,\s*site\)/)
  assert.match(adapter, /document\.title\s*=\s*page\.title/)
  for (const key of [
    'description',
    'abstract',
    'robots',
    'og:title',
    'og:description',
    'og:url',
    'og:type',
    'og:site_name',
    'twitter:card',
  ]) {
    assert.match(adapter, new RegExp(key.replace(':', '\\:')))
  }
  assert.match(adapter, /structuredDataForPage/)
  assert.match(adapter, /application\/ld\+json/)
  // 站內導覽換頁時，語言備選連結要跟著換成新頁的。
  assert.match(adapter, /syncAlternates\(page\.canonical \? languageAlternates\(page\.path/)
  assert.match(adapter, /rel\s*=\s*['"]canonical['"]/)
  assert.match(appContent, /<RouteMeta \/>/)
  assert.equal((appContent.match(/<RouteMeta \/>/g) || []).length, 1)
})

test('discovery files expose the 47 approved URLs and real summaries', async () => {
  const [sitemap, robots, llms, routeSummaries, generator, lastModified, publicRoutes, packageJson] =
    await Promise.all([
      siteSource('public/sitemap.xml'),
      siteSource('public/robots.txt'),
      siteSource('public/llms.txt'),
      siteSource('public/route-summaries.json').then(JSON.parse),
      siteSource('scripts/generate-seo.mts'),
      siteSource('scripts/last-modified.mts'),
      siteSource('src/lib/publicRoutes.ts'),
      siteSource('package.json').then(JSON.parse),
    ])
  const expected = LOCALES.flatMap((locale) => (
    PUBLIC_PATHS.map((path) => `${SITE.origin}${localizedPath(path, locale.prefix)}`))).sort()
  const actual = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])

  assert.deepEqual(actual, expected)
  // 每個網址列出八種語言和 x-default；少列一種，搜尋引擎就不會承認整組對應。
  assert.match(sitemap, /xmlns:xhtml/)
  assert.equal((sitemap.match(/<xhtml:link /g) || []).length, expected.length * (LOCALES.length + 1))
  assert.equal((sitemap.match(/<lastmod>/g) || []).length, expected.length)

  assert.match(robots, /User-agent:\s*\*/)
  assert.match(robots, /Allow:\s*\//)
  assert.match(robots, /Sitemap: https:\/\/dp\.round1\.cc\/sitemap\.xml/)
  // GEO：已批准公開內容允許檢索、引用、模型輸入與訓練。檢索類、使用者觸發類與訓練類
  // 抓取器都顯式放行，倉內 robots.txt 是唯一權威，不得出現任何 Disallow。
  for (const agent of [
    'OAI-SearchBot',
    'ChatGPT-User',
    'Claude-User',
    'Claude-SearchBot',
    'PerplexityBot',
    'Perplexity-User',
    'GPTBot',
    'ClaudeBot',
    'Google-Extended',
    'Applebot-Extended',
    'CCBot',
    'Bytespider',
    'Amazonbot',
    'meta-externalagent',
  ]) {
    assert.ok(robots.includes(`User-agent: ${agent}` + NEWLINE), agent)
  }
  assert.doesNotMatch(robots, /^Disallow:/m)
  // 內容用途宣告要寫在每個 User-agent 組裡才算數。
  assert.equal((robots.match(/^Content-Signal: search=yes, ai-train=yes, ai-input=yes$/gm) || []).length, 2)

  assert.equal(routeSummaries.routes.length, 47)
  assert.equal(routeSummaries.brand, 'DP大师')
  assert.equal(routeSummaries.origin, SITE.origin)
  assert.equal('region' in routeSummaries, false)
  assert.ok(routeSummaries.routes.every((route: Record<string, unknown>) => isW3CDateTime(route.lastModified)))
  assert.ok(routeSummaries.routes.every((route: Record<string, unknown>) => !('alternates' in route)))

  assert.equal(
    (llms.match(/^- \[[^\]]+\]\(https:\/\/dp\.round1\.cc/gm) || []).length,
    47,
  )
  // llms.txt 按家族分節，比一張 47 條的平表更好被生成式引擎消化。
  assert.match(llms, /^## 入口$/m)
  assert.match(llms, /^## 使用说明$/m)
  assert.equal((llms.match(/^## /gm) || []).length, 2 + PARTS.length)
  assert.match(llms, /无账号、无登录、无付费墙/)
  assert.match(llms, /search=yes, ai-train=yes, ai-input=yes/)
  assert.match(llms, /同一 URL 请求 `text\/markdown`/)

  assert.match(generator, /\.\.\/src\/lib\/publicRoutes\.ts/)
  assert.match(generator, /generateDiscoveryFiles/)
  assert.match(generator, /collectRouteContentEvidence/)
  // index.html 的 head 也由生成器產出，手動維護會和 SITE.origin 漂移。
  assert.match(generator, /replaceRouteHead/)
  assert.match(lastModified, /gitNames\(\['diff', '--name-only', '-z', 'HEAD'/)
  assert.match(lastModified, /gitNames\(\['ls-files', '--others', '--exclude-standard', '-z'/)
  assert.match(lastModified, /semanticChangeEvidence/)
  assert.match(lastModified, /latestSemanticGitDate/)
  assert.match(lastModified, /files\.filter\(\(file\) => dirtyFiles\.has\(file\)\)/)
  assert.match(lastModified, /workingTreeDate/)
  assert.match(lastModified, /--format=%cI/)
  assert.match(lastModified, /normalizeContentForDigest/)
  assert.match(lastModified, /semanticRouteFiles/)
  assert.equal(ROUTE_CONTENT_DIGEST_VERSION, 20)
  assert.equal(Object.keys(ROUTE_CONTENT_DIGESTS).length, PUBLIC_PATHS.length)
  assert.ok(Object.values(ROUTE_CONTENT_DIGESTS).every((digest) => /^[0-9a-f]{64}$/.test(digest)))
  assert.match(publicRoutes, /\.\.\/data\/catalog\.ts/)
  assert.equal(packageJson.scripts['check:seo'], 'node scripts/generate-seo.mts --check')
  assert.match(packageJson.scripts.prebuild, /seo:generate/)
})

test('static HTML gives crawlers complete homepage metadata before React runs', async () => {
  const html = await siteSource('index.html')
  assert.match(html, /<html lang="zh-Hans">/)
  assert.match(html, /<meta name="description" content="[^"]{30,}"/)
  assert.match(html, /<meta name="abstract" content="[^"]{30,}"/)
  assert.match(html, /<meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large,max-video-preview:-1"/)
  assert.match(html, /<link rel="canonical" href="https:\/\/dp\.round1\.cc\/"/)
  for (const property of ['og:title', 'og:description', 'og:url', 'og:type', 'og:site_name']) {
    assert.match(html, new RegExp(`<meta property="${property}" content="[^"]+"`))
  }
  assert.match(html, /<meta name="theme-color" content="#[0-9a-fA-F]{6}"/)
  assert.match(html, /<script[^>]+type="application\/ld\+json">/)
  assert.match(html, /"@graph"/)
  assert.match(html, /"@type":\s*"WebSite"/)
  assert.match(html, /"url":\s*"https:\/\/dp\.round1\.cc\/"/)
  assert.match(html, /og\/dpmaster-social\.jpg/)
  // GEO：站內檢索是真實可深鏈的，宣告成 SearchAction 才對生成式引擎有意義。
  assert.match(html, /"@type":\s*"SearchAction"/)
  assert.match(html, /problems\?q=\{search_term_string\}/)
  assert.match(html, /"isAccessibleForFree":\s*true/)
})

test('build contracts provide one Cloudflare output, SSR prerendering, hydration, and real 404s', async () => {
  const [buildScript, prerender, main, wrangler, preview, packageJson] =
    await Promise.all([
      siteSource('scripts/build.mts'),
      siteSource('scripts/prerender.mts'),
      siteSource('src/main.tsx'),
      siteSource('wrangler.jsonc'),
      siteSource('scripts/preview.mts'),
      siteSource('package.json').then(JSON.parse),
    ])

  // 只有一個產物目錄，也只有一個發佈目標。
  assert.match(buildScript, /const outDir = resolve\('dist'\)/)
  assert.doesNotMatch(buildScript, /regions/)
  assert.match(prerender, /PRERENDER_PATHS/)
  assert.match(prerender, /404\.html/)
  assert.match(prerender, /renderRouteHead/)
  assert.match(main, /hydrateRoot/)
  assert.match(wrangler, /"not_found_handling":\s*"404-page"/)
  assert.match(wrangler, /"pattern":\s*"dp\.round1\.cc"/)
  assert.match(wrangler, /"zone_name":\s*"round1\.cc"/)
  assert.match(wrangler, /"directory":\s*"\.\/dist\/"/)
  assert.match(wrangler, /"run_worker_first":\s*true/)
  assert.match(preview, /const status = file \? 200 : 404/)
  assert.match(preview, /new URL\('\.\.\/dist\/', import\.meta\.url\)/)
  assert.equal(packageJson.scripts.build, 'tsc -b && node scripts/build.mts')
  assert.equal(packageJson.scripts.release, 'pnpm verify && pnpm deploy:cf')
  assert.equal(packageJson.scripts['deploy:eo'], undefined)
  assert.match(packageJson.scripts.preview, /scripts\/preview\.mts/)
})

test('deployment verification documents the single-origin negotiation exit gate', async () => {
  const verification = await siteSource('../docs/operations/verification.md')

  assert.doesNotMatch(verification, /both domains|regional variants/i)
  for (const contract of [
    'dp.round1.cc',
    'text/markdown',
    'HEAD',
    '406',
    'ETag',
    'Vary: Accept',
    '/_representations/',
    'Content-Signal',
    'search=yes, ai-train=yes, ai-input=yes',
  ]) {
    assert.ok(verification.includes(contract), contract)
  }
})
