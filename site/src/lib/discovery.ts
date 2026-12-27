import { BRAND } from '../config/site.ts'
import { LOCALE, siteUrl } from '../i18n/locale.ts'
import type { SiteConfig } from '../config/site.ts'
import { PARTS } from '../data/catalog.ts'
import { LOCALES, localizedPath } from '../i18n/locales.ts'
import { getPageMeta } from './pageMeta.ts'
import { PUBLIC_PATHS } from './publicRoutes.ts'
import { languageAlternates } from './seoHead.ts'
import { CONTENT_SIGNAL_HEADER } from './publicWebContract.ts'

function xml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

/**
 * 已批准公開內容允許檢索、引用、模型輸入與訓練。這裡列出已知的檢索類、使用者觸發類
 * 與訓練類抓取器，讓原始碼立場保持單嚮明確。這份 robots.txt 是唯一權威：round1.cc
 * 的 Cloudflare 託管 robots.txt 必須保持關閉，否則它會在前面合併一段對訓練類抓取器
 * `Disallow: /` 的託管塊，同一個 UA 落進兩個組時各家抓取器的合併實作並不一致。
 */
const AI_CRAWLERS = Object.freeze([
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-User',
  'Claude-SearchBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'Bytespider',
  'Amazonbot',
  'meta-externalagent',
])

interface RouteSummary {
  path: string
  url: string | null
  name: string
  title: string
  summary: string
  type: string
  lastModified?: string
  reviewedBy?: string
  reviewStatus?: string
}

function llmsSection(
  heading: string,
  entries: ReadonlyArray<RouteSummary>,
): ReadonlyArray<string> {
  if (entries.length === 0) return []
  return [
    `## ${heading}`,
    '',
    ...entries.map((entry) => (
      `- [${entry.name}](${entry.url}): ${entry.summary}`
      + (entry.lastModified ? `（最近更新：${entry.lastModified.slice(0, 10)}）` : '')
    )),
    '',
  ]
}

export function generateDiscoveryFiles(
  site: SiteConfig,
  lastModified: Readonly<Record<string, string>> = {},
): Readonly<Record<string, string>> {
  const summaries: RouteSummary[] = PUBLIC_PATHS.map((path) => {
    const page = getPageMeta(path, site, lastModified[path])
    return {
      path,
      url: page.canonical,
      name: path === '/' ? BRAND.name : page.breadcrumbs[page.breadcrumbs.length - 1].name,
      title: page.title,
      summary: page.summary,
      type: page.routeKind,
      lastModified: page.dateModified,
      reviewedBy: page.reviewedBy,
      reviewStatus: page.reviewStatus,
    }
  })
  const byPath = new Map(summaries.map((entry) => [entry.path, entry]))
  const pick = (path: string) => byPath.get(path)
  // 八種語言共用一份 sitemap；每個網址都列出其他語言的同一頁。
  const sitemapEntries = LOCALES.flatMap((locale) => summaries.map((entry) => ({
    ...entry,
    loc: `${site.origin}${localizedPath(entry.path, locale.prefix)}`,
  }))).sort((left, right) => (left.loc < right.loc ? -1 : left.loc > right.loc ? 1 : 0))
  const readyLessonCount = PARTS.flatMap((part) =>
    part.types.filter((type) => type.status === 'ready'),
  ).length

  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...sitemapEntries.flatMap((entry) => [
      '  <url>',
      `    <loc>${xml(entry.loc)}</loc>`,
      ...languageAlternates(entry.path, site.origin).map(({ hreflang, href }) => (
        `    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${xml(href)}" />`)),
      ...(entry.lastModified ? [`    <lastmod>${entry.lastModified}</lastmod>`] : []),
      '  </url>',
    ]),
    '</urlset>',
    '',
  ].join('\n')

  const robots = [
    'User-agent: *',
    `Content-Signal: ${CONTENT_SIGNAL_HEADER}`,
    'Allow: /',
    '',
    '# 已批准公开内容允许检索、引用、模型输入与训练；引用时请保留原文链接与页面标题。',
    ...AI_CRAWLERS.map((agent) => `User-agent: ${agent}`),
    `Content-Signal: ${CONTENT_SIGNAL_HEADER}`,
    'Allow: /',
    '',
    `Sitemap: ${site.origin}/sitemap.xml`,
    '',
  ].join('\n')

  const entryPaths = ['/', '/method', '/problems']
  const llms = [
    `# ${BRAND.name}`,
    '',
    `> 免费的动态规划（DP）图解教程，共 ${PARTS.length} 个家族、${readyLessonCount} 门课。每课先回答一个核心问题，再讲状态、转移和复杂度，并附逐步演示、C++ 代码与洛谷题目。`,
    '',
    `- 站点：${siteUrl(site.origin, '/')}`,
    `- 内容语言：${LOCALE.lang}`,
    `- 其他语言：${LOCALES.filter((locale) => locale.prefix !== LOCALE.prefix).map((locale) => `[${locale.name}](${site.origin}${localizedPath('/', locale.prefix)})`).join(' · ')}`,
    `- 发布者：${BRAND.owner}`,
    '- 访问门槛：无账号、无登录、无付费墙，打开网页即可阅读全部内容',
    `- 站内检索：${siteUrl(site.origin, '/problems')}?q=关键词`,
    `- 公开内容信号：${CONTENT_SIGNAL_HEADER}`,
    '- 内容协商：在同一 URL 请求 `text/markdown` 可读取无浏览器交互噪音的 Markdown 表示',
    '',
    ...llmsSection(
      '入口',
      entryPaths.map(pick).filter((entry): entry is RouteSummary => entry !== undefined),
    ),
    ...PARTS.flatMap((part) => {
      const paths = [
        `/part/${part.id}`,
        ...part.types
          .filter((type) => type.status === 'ready')
          .map((type) => `/part/${part.id}/${type.slug}`),
      ]
      return llmsSection(
        `${part.title}（${part.code}）`,
        paths.map(pick).filter((entry): entry is RouteSummary => entry !== undefined),
      )
    }),
    '## 使用说明',
    '',
    '- 引用课程时优先使用对应课程 URL、页面标题和摘要，不要改写状态定义与转移方程。',
    '- 每条 URL 都是可直接访问的预渲染页面，正文在首屏 HTML 中即可读到，无需执行 JavaScript。',
    '- 题目内容采用教学摘要并链接原题，不复刻完整题面；转述题目时请指向原题链接。',
    `- 课程由${BRAND.owner}持续维护；“最近更新”是课程内容最后一次修改的日期。`,
    '',
  ].join('\n')

  return {
    'sitemap.xml': sitemap,
    'robots.txt': robots,
    'llms.txt': llms,
    'route-summaries.json': `${JSON.stringify(
      {
        brand: BRAND.name,
        origin: site.origin,
        generatedFrom: 'site/src/data/catalog.ts',
        routes: summaries,
      },
      null,
      2,
    )}\n`,
  }
}
