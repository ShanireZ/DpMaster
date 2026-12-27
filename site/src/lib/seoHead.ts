import { BRAND } from '../config/site.ts'
import { LOCALE, siteUrl } from '../i18n/locale.ts'
import type { SiteConfig } from '../config/site.ts'
import { secondName } from './pageMeta.ts'
import type { PageMeta } from './pageMeta.ts'
import { getPart } from '../data/catalog.ts'
import { LOCALES, localizedPath, SOURCE_LOCALE } from '../i18n/locales.ts'

const OG_IMAGE_PATH = '/og/dpmaster-social.jpg'

/** 公開頁允許引用任意長度的文字與大圖；AI 摘要與精選摘要都受這個值限制。 */
export function robotsContent(page: PageMeta): string {
  return page.indexable
    ? 'index,follow,max-snippet:-1,max-image-preview:large,max-video-preview:-1'
    : 'noindex,nofollow'
}

export const ROUTE_HEAD_START = '<!-- dp-route-head:start -->'
export const ROUTE_HEAD_END = '<!-- dp-route-head:end -->'

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function jsonForHtml(value: unknown): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c')
}

/** 同一頁的八種語言互相指向；沒有對應語言的讀者看來源語言。 */
export function languageAlternates(path: string, origin: string): Array<{ hreflang: string; href: string }> {
  const source = LOCALES.find((locale) => locale.id === SOURCE_LOCALE)!
  return [
    ...LOCALES.map((locale) => ({ hreflang: locale.lang, href: `${origin}${localizedPath(path, locale.prefix)}` })),
    { hreflang: 'x-default', href: `${origin}${localizedPath(path, source.prefix)}` },
  ]
}

export function structuredDataForPage(page: PageMeta, site: SiteConfig): object {
  const homeUrl = siteUrl(site.origin, '/')
  const websiteId = `${homeUrl}#website`
  const publisherId = `${site.origin}/#publisher`
  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'Organization',
      '@id': publisherId,
      name: BRAND.owner,
      url: site.origin,
      logo: `${site.origin}/favicon.svg`,
      brand: { '@type': 'Brand', name: BRAND.name },
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      name: BRAND.name,
      alternateName: secondName(BRAND.name, BRAND.subtitle),
      url: homeUrl,
      description: `${BRAND.name}用精讲、逐帧可视化、题目索引和小游戏讲清动态规划。`,
      inLanguage: LOCALE.lang,
      publisher: { '@id': publisherId },
      // 題目索引把查詢寫進 ?q=，是真實可深鏈的站內檢索。
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${siteUrl(site.origin, '/problems')}?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
  ]

  if (page.indexable && page.canonical) {
    const pageId = `${page.canonical}#webpage`
    const pageType: string | string[] =
      page.routeKind === 'lesson'
        ? ['LearningResource', 'TechArticle']
        : page.routeKind === 'family'
          ? ['CollectionPage', 'Course']
          : 'WebPage'
    graph.push({
      '@type': pageType,
      '@id': pageId,
      url: page.canonical,
      name: page.title,
      description: page.description,
      abstract: page.summary,
      inLanguage: LOCALE.lang,
      // 一個家族是一門課程，每一課是其中一篇；兩邊用 @id 互相指向。
      isPartOf: page.routeKind === 'lesson'
        ? [{ '@id': websiteId }, { '@id': `${siteUrl(site.origin, page.breadcrumbs[1].path)}#webpage` }]
        : { '@id': websiteId },
      headline: page.routeKind === 'lesson' ? page.breadcrumbs.at(-1)?.name : undefined,
      author: page.routeKind === 'lesson' ? { '@id': publisherId } : undefined,
      about: { '@type': 'Thing', name: '动态规划', sameAs: 'https://en.wikipedia.org/wiki/Dynamic_programming' },
      provider: page.routeKind === 'family' ? { '@id': publisherId } : undefined,
      publisher: { '@id': publisherId },
      learningResourceType: page.routeKind === 'lesson' ? '课程讲解' : undefined,
      educationalLevel: page.routeKind === 'lesson' ? '算法竞赛学习者' : undefined,
      // 無帳號、無付費牆：對生成式引擎和 Google 的 Course 富結果都是關鍵事實。
      isAccessibleForFree: true,
      // 課程時長沒有可信來源，因此不宣告 hasCourseInstance / courseWorkload。
      ...(page.routeKind === 'lesson'
        ? {
            educationalUse: '自学',
            audience: { '@type': 'EducationalAudience', educationalRole: 'student' },
          }
        : {}),
      teaches: page.teaches.length > 0 ? page.teaches : undefined,
      dateModified: page.dateModified,
      image: `${site.origin}${OG_IMAGE_PATH}`,
    })

    if (page.routeKind === 'family') {
      const partId = page.path.match(/^\/part\/([a-g])$/)?.[1]
      const part = partId ? getPart(partId) : undefined
      if (part) {
        graph.push({
          '@type': 'ItemList',
          '@id': `${page.canonical}#courses`,
          name: `${part.title}课程目录`,
          numberOfItems: part.types.filter((type) => type.status === 'ready').length,
          itemListElement: part.types
            .filter((type) => type.status === 'ready')
            .map((type, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: type.title,
              url: siteUrl(site.origin, `/part/${part.id}/${type.slug}`),
            })),
        })
      }
    }

    if (page.breadcrumbs.length > 1) {
      graph.push({
        '@type': 'BreadcrumbList',
        '@id': `${page.canonical}#breadcrumb`,
        itemListElement: page.breadcrumbs.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.name,
          item: siteUrl(site.origin, item.path),
        })),
      })
    }
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  }
}

export function renderRouteHead(page: PageMeta, site: SiteConfig): string {
  const tags = [
    ROUTE_HEAD_START,
    `    <title>${escapeHtml(page.title)}</title>`,
    `    <meta name="description" content="${escapeHtml(page.description)}" />`,
    `    <meta name="abstract" content="${escapeHtml(page.summary)}" />`,
    `    <meta name="robots" content="${robotsContent(page)}" />`,
  ]

  if (page.canonical) {
    tags.push(
      `    <link rel="canonical" href="${escapeHtml(page.canonical)}" />`,
      ...languageAlternates(page.path, site.origin).map(({ hreflang, href }) => (
        `    <link rel="alternate" hreflang="${hreflang}" href="${escapeHtml(href)}" />`)),
    )
  }

  tags.push(
    `    <meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `    <meta property="og:description" content="${escapeHtml(page.description)}" />`,
    `    <meta property="og:url" content="${escapeHtml(page.canonical ?? siteUrl(site.origin, page.path))}" />`,
    `    <meta property="og:type" content="${page.ogType}" />`,
    `    <meta property="og:site_name" content="${BRAND.name}" />`,
    `    <meta property="og:locale" content="${LOCALE.ogLocale}" />`,
    `    <meta property="og:image" content="${site.origin}${OG_IMAGE_PATH}" />`,
    '    <meta property="og:image:width" content="1200" />',
    '    <meta property="og:image:height" content="630" />',
    `    <meta property="og:image:alt" content="${BRAND.name}动态规划状态空间与信标视觉" />`,
    ...(page.dateModified && page.ogType === 'article'
      ? [`    <meta property="article:modified_time" content="${page.dateModified}" />`]
      : []),
    '    <meta name="twitter:card" content="summary_large_image" />',
    `    <meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
    `    <meta name="twitter:description" content="${escapeHtml(page.description)}" />`,
    `    <meta name="twitter:image" content="${site.origin}${OG_IMAGE_PATH}" />`,
    `    <script id="dp-structured-data" type="application/ld+json">${jsonForHtml(structuredDataForPage(page, site))}</script>`,
    ROUTE_HEAD_END,
  )

  return tags.join('\n')
}

export function replaceRouteHead(documentHtml: string, routeHead: string): string {
  const start = documentHtml.indexOf(ROUTE_HEAD_START)
  const end = documentHtml.indexOf(ROUTE_HEAD_END)
  if (start < 0 || end < start) throw new Error('Route head markers are missing from index.html')
  return `${documentHtml.slice(0, start)}${routeHead}${documentHtml.slice(end + ROUTE_HEAD_END.length)}`
}

