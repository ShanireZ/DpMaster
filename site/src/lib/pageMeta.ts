import { BRAND, SITE, SITE_ORIGIN } from '../config/site.ts'
import { siteUrl } from '../i18n/locale.ts'
import type { SiteConfig } from '../config/site.ts'
import { getLesson, getPart, PARTS } from '../data/catalog.ts'
import { getLessonEditorial } from '../data/editorial.ts'
import { ROUTE_LAST_MODIFIED } from '../data/routeLastModified.ts'

export { SITE_ORIGIN }

export interface BreadcrumbItem {
  name: string
  path: string
}

export interface PageMeta {
  path: string
  title: string
  description: string
  summary: string
  canonical: string | null
  ogType: 'website' | 'article'
  routeKind: 'home' | 'family' | 'lesson' | 'static' | 'not-found'
  indexable: boolean
  breadcrumbs: ReadonlyArray<BreadcrumbItem>
  dateModified?: string
  teaches: ReadonlyArray<string>
  reviewedBy?: string
  reviewStatus?: string
}

/** 中文名之外的英文名；譯文裡兩個名字可能相同，相同就沒有第二個名字。 */
export function secondName(name: string, subtitle: string): string | undefined {
  return subtitle === name ? undefined : subtitle
}

const LESSON_COUNT = PARTS.reduce((sum, part) => sum + part.types.filter((type) => type.status === 'ready').length, 0)

const HOME_DESCRIPTION =
  `免费的动态规划图解教程：${PARTS.length} 个家族、${LESSON_COUNT} 门课，逐步演示状态、转移和计算顺序，附 C++ 代码与洛谷题目，无需注册。`

const STATIC_META: Record<
  string,
  { title: string; description: string; breadcrumb: string }
> = {
  '/method': {
    title: `动态规划通用方法论 · ${BRAND.name}`,
    description:
      '用状态设计、转移方程、计算顺序、空间优化和调试清单，建立可复用的动态规划解题方法。',
    breadcrumb: '通用方法论',
  },
  '/problems': {
    title: `动态规划题目索引 · ${BRAND.name}`,
    description:
      '动态规划题单：按家族、课程、难度或关键词，查找教程里的例题与练习，直达对应的洛谷题目和课程。',
    breadcrumb: '题目索引',
  },
}

const INTERNAL_META: Record<
  string,
  { title: string; description: string; breadcrumb: string }
> = {
  '/lab/body-demo-standard': {
    title: `正文算法仪器标本场 · ${BRAND.name}`,
    description: 'DP大师内部正文图版与 Demo 共享组件评审场。',
    breadcrumb: '正文算法仪器标本场',
  },
}

export function normalizePathname(pathname: string): string {
  const path = (pathname.split(/[?#]/, 1)[0] || '/').replace(/\/{2,}/g, '/')
  return path.length > 1 ? path.replace(/\/$/, '') : '/'
}

function meta(
  site: SiteConfig,
  path: string,
  title: string,
  description: string,
  routeKind: PageMeta['routeKind'],
  breadcrumbs: PageMeta['breadcrumbs'],
  ogType: PageMeta['ogType'] = 'website',
  options: {
    summary?: string
    teaches?: ReadonlyArray<string>
    reviewedBy?: string
    reviewStatus?: string
    dateModified?: string
  } = {},
): PageMeta {
  return {
    path,
    title,
    description,
    summary: options.summary ?? description,
    canonical: siteUrl(site.origin, path),
    ogType,
    routeKind,
    indexable: true,
    breadcrumbs,
    dateModified: options.dateModified ?? ROUTE_LAST_MODIFIED[path],
    teaches: options.teaches ?? [],
    reviewedBy: options.reviewedBy,
    reviewStatus: options.reviewStatus,
  }
}

export function getPageMeta(
  pathname: string,
  site: SiteConfig = SITE,
  lastModified?: string,
): PageMeta {
  const path = normalizePathname(pathname)
  if (path === '/') {
    return meta(
      site,
      '/',
      `${BRAND.name} · 动态规划图解教程`,
      HOME_DESCRIPTION,
      'home',
      [{ name: '首页', path: '/' }],
      'website',
      { dateModified: lastModified },
    )
  }

  const staticMeta = STATIC_META[path]
  if (staticMeta) {
    return meta(
      site,
      path,
      staticMeta.title,
      staticMeta.description,
      'static',
      [
        { name: '首页', path: '/' },
        { name: staticMeta.breadcrumb, path },
      ],
      'website',
      { dateModified: lastModified },
    )
  }

  const internalMeta = INTERNAL_META[path]
  if (internalMeta) {
    return {
      path,
      title: internalMeta.title,
      description: internalMeta.description,
      summary: internalMeta.description,
      canonical: null,
      ogType: 'website',
      routeKind: 'static',
      indexable: false,
      breadcrumbs: [
        { name: '首页', path: '/' },
        { name: internalMeta.breadcrumb, path },
      ],
      teaches: [],
    }
  }

  const familyMatch = path.match(/^\/part\/([^/]+)$/)
  if (familyMatch) {
    const part = getPart(familyMatch[1])
    if (part) {
      const description =
        `${part.title} 教程，共 ${part.types.length} 门课：${part.types.map((type) => type.title).join('、')}。${part.tagline}每门都有逐步演示和配套题目。`
      return meta(
        site,
        path,
        `${part.title} · ${BRAND.name}`,
        description,
        'family',
        [
          { name: '首页', path: '/' },
          { name: part.title, path },
        ],
        'website',
        {
          teaches: part.types.map((type) => type.title),
          dateModified: lastModified,
        },
      )
    }
  }

  const lessonMatch = path.match(/^\/part\/([^/]+)\/([^/]+)$/)
  if (lessonMatch) {
    const lesson = getLesson(lessonMatch[1], lessonMatch[2])
    if (lesson?.type.status === 'ready') {
      const editorial = getLessonEditorial(lesson)
      return meta(
        site,
        path,
        `${lesson.type.title} · ${lesson.part.title} · ${BRAND.name}`,
        editorial.answer,
        'lesson',
        [
          { name: '首页', path: '/' },
          { name: lesson.part.title, path: `/part/${lesson.part.id}` },
          { name: lesson.type.title, path },
        ],
        'article',
        {
          summary: editorial.summary,
          teaches: [editorial.question],
          reviewedBy: editorial.reviewedBy,
          reviewStatus: editorial.reviewStatus,
          dateModified: lastModified,
        },
      )
    }
  }

  return {
    path,
    title: `页面未找到 · ${BRAND.name}`,
    description: `该页面不在${BRAND.name}当前的课程目录中，请返回首页、家族目录或题目索引继续学习动态规划。`,
    summary: '请求的页面不在当前课程目录中。',
    canonical: null,
    ogType: 'website',
    routeKind: 'not-found',
    indexable: false,
    breadcrumbs: [{ name: '页面未找到', path }],
    teaches: [],
  }
}
