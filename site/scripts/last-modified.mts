import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PUBLIC_PATHS } from '../src/lib/publicRoutes.ts'
import {
  semanticRuntimePackageNamesForRoute,
  semanticRouteFiles,
  semanticSourceForDigest,
} from './semantic-source-graph.mts'

type SourceContent = string | Buffer
type SemanticDigestOptions = NonNullable<Parameters<typeof semanticSourceForDigest>[2]>
type RuntimePackageNames = ReturnType<typeof semanticRuntimePackageNamesForRoute>

interface RouteContentEvidenceInput {
  previousLastModified?: Readonly<Record<string, string>>
  previousContentDigests?: Readonly<Record<string, string>>
  previousContentDigestVersion?: number
}

interface ContentLastModifiedInput {
  previousDigest?: string
  currentDigest: string
  previousLastModified?: string
  candidateLastModified: string
  evidenceSchemaChanged?: boolean
  hasSemanticContentChange?: boolean
  pathname?: string
}

const projectRoot = fileURLToPath(new URL('../../', import.meta.url))
export const ROUTE_CONTENT_DIGEST_VERSION = 20

const recordedSourceCache = new Map<string, Buffer | null>()
const headSourceCache = new Map<string, Buffer | null>()
const routeProjectionCache = new Map<string, SourceContent>()
const semanticFileEvidenceCache = new Map<string, string | null>()
const TEXT_SOURCE_EXTENSIONS = new Set([
  '.css',
  '.html',
  '.js',
  '.jsx',
  '.json',
  '.md',
  '.mjs',
  '.mts',
  '.svg',
  '.ts',
  '.tsx',
  '.txt',
  '.xml',
  '.yaml',
  '.yml',
])

function gitNames(args: readonly string[]): string[] {
  const result = spawnSync('git', args, {
    cwd: projectRoot,
    encoding: 'utf8',
  })
  if (result.status !== 0) {
    throw new Error(`Unable to inspect Git changes: ${result.stderr.trim()}`)
  }
  return result.stdout.split('\0').filter(Boolean)
}

function dirtyRouteFiles(files: Iterable<string>): Set<string> {
  return new Set([
    ...gitNames(['diff', '--name-only', '-z', 'HEAD', '--', ...files]),
    ...gitNames(['ls-files', '--others', '--exclude-standard', '-z', '--', ...files]),
  ])
}

export function normalizeContentForDigest(content: string): string {
  return content.replaceAll('\r\n', '\n').replaceAll('\r', '\n')
}

function runtimePackageKey(runtimePackages: RuntimePackageNames): string {
  return [...runtimePackages].sort().join(',')
}

function routeContentDigest(files: readonly string[], runtimePackages: RuntimePackageNames): string {
  const digest = createHash('sha256')
  for (const file of files) {
    digest.update(file)
    digest.update('\0')
    const cacheKey = `${file}\0${runtimePackageKey(runtimePackages)}`
    if (!routeProjectionCache.has(cacheKey)) {
      const source = readFileSync(new URL(`../../${file}`, import.meta.url))
      routeProjectionCache.set(
        cacheKey,
        semanticProjection(file, source, { runtimePackages }),
      )
    }
    digest.update(routeProjectionCache.get(cacheKey)!)
    digest.update('\0')
  }
  return digest.digest('hex')
}

function gitSource(file: string, revision: string, root = projectRoot): Buffer | null {
  const result = spawnSync('git', ['show', `${revision}:${file}`], {
    cwd: root,
  })
  return result.status === 0 ? result.stdout : null
}

// 上一份證據的摘要描述的是提交它的那個版本。不能用 lastmod 的時間找：
// 它可能取自提交前的檔案時間，那次提交就會落在時間點之後，未變的內容因此被當成已變。
export function recordedSource(file: string, root = projectRoot): Buffer | null {
  const revision = spawnSync(
    'git',
    ['log', '-1', '--format=%H', '--', 'site/src/data/routeLastModified.ts'],
    { cwd: root, encoding: 'utf8' },
  )
  const hash = revision.status === 0 ? revision.stdout.trim() : ''
  if (!hash) return null
  const cacheKey = `${hash}\0${file}`
  if (!recordedSourceCache.has(cacheKey)) {
    recordedSourceCache.set(cacheKey, gitSource(file, hash, root))
  }
  return recordedSourceCache.get(cacheKey) as Buffer | null
}

function headSource(file: string): Buffer | null {
  if (!headSourceCache.has(file)) headSourceCache.set(file, gitSource(file, 'HEAD'))
  return headSourceCache.get(file) as Buffer | null
}

function semanticProjection(
  path: string,
  source: SourceContent,
  options?: SemanticDigestOptions,
): SourceContent
function semanticProjection(
  path: string,
  source: SourceContent | null,
  options?: SemanticDigestOptions,
): SourceContent | null
function semanticProjection(
  path: string,
  source: SourceContent | null,
  options: SemanticDigestOptions = {},
): SourceContent | null {
  if (source === null) return null
  if (Buffer.isBuffer(source) && !TEXT_SOURCE_EXTENSIONS.has(extname(path))) return source
  const decodedSource = Buffer.isBuffer(source) ? source.toString('utf8') : source
  return normalizeContentForDigest(semanticSourceForDigest(path, decodedSource, options))
}

export function semanticProjectionChanged(
  path: string,
  currentSource: SourceContent | null,
  previousSource: SourceContent | null,
  options: SemanticDigestOptions = {},
): boolean {
  const currentProjection = semanticProjection(path, currentSource, options)
  const previousProjection = semanticProjection(path, previousSource, options)
  if (Buffer.isBuffer(currentProjection) && Buffer.isBuffer(previousProjection)) {
    return !currentProjection.equals(previousProjection)
  }
  return currentProjection !== previousProjection
}

function latestDate(dates: readonly string[]): string | null {
  return dates.reduce<string | null>((latest, candidate) => (
    !latest || Date.parse(candidate) > Date.parse(latest) ? candidate : latest
  ), null)
}

function latestSemanticGitDate(
  file: string,
  previousLastModified: string,
  options: SemanticDigestOptions,
): string {
  const history = spawnSync(
    'git',
    ['log', `--since=${previousLastModified}`, '--format=%H%x09%cI', 'HEAD', '--', file],
    { cwd: projectRoot, encoding: 'utf8' },
  )
  if (history.status !== 0) {
    throw new Error(`Unable to inspect semantic history for ${file}: ${history.stderr.trim()}`)
  }
  for (const line of history.stdout.split('\n').filter(Boolean)) {
    const [revision, committedAt] = line.split('\t')
    if (semanticProjectionChanged(
      file,
      gitSource(file, revision),
      gitSource(file, `${revision}^`),
      options,
    )) return committedAt
  }
  throw new Error(`Semantic source changed without a matching Git revision for ${file}`)
}

function semanticChangeEvidence(
  files: readonly string[],
  previousLastModified: string,
  runtimePackages: RuntimePackageNames,
) {
  const dates: string[] = []
  for (const file of files) {
    const options = { runtimePackages }
    const cacheKey = `${file}\0${previousLastModified}\0${runtimePackageKey(runtimePackages)}`
    if (!semanticFileEvidenceCache.has(cacheKey)) {
      const currentSource = readFileSync(new URL(`../../${file}`, import.meta.url))
      let date: string | null = null
      if (semanticProjectionChanged(
        file,
        currentSource,
        recordedSource(file),
        options,
      )) {
        const currentDiffersFromHead = semanticProjectionChanged(
          file,
          currentSource,
          headSource(file),
          options,
        )
        date = currentDiffersFromHead
          ? new Date(statSync(new URL(`../../${file}`, import.meta.url)).mtimeMs).toISOString()
          : latestSemanticGitDate(file, previousLastModified, options)
      }
      semanticFileEvidenceCache.set(cacheKey, date)
    }
    const date = semanticFileEvidenceCache.get(cacheKey)
    if (date) dates.push(date)
  }
  return {
    candidateLastModified: latestDate(dates),
    hasSemanticContentChange: dates.length > 0,
  }
}

function workingTreeDate(files: readonly string[]): string {
  const latest = Math.max(...files.map((file) => (
    statSync(new URL(`../../${file}`, import.meta.url)).mtimeMs
  )))
  if (!Number.isFinite(latest)) {
    throw new Error(`Missing working-tree lastmod for ${files.join(', ')}`)
  }
  return new Date(latest).toISOString()
}

function gitDate(files: readonly string[]): string {
  const result = spawnSync(
    'git',
    ['log', '-1', '--format=%cI', '--', ...files],
    { cwd: projectRoot, encoding: 'utf8' },
  )
  if (result.status !== 0) {
    throw new Error(`Unable to read Git lastmod: ${result.stderr.trim()}`)
  }
  const value = result.stdout.trim()
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value) || Number.isNaN(Date.parse(value))) {
    throw new Error(`Missing Git lastmod for ${files.join(', ')}`)
  }
  return value
}

export function collectRouteLastModified(): Record<string, string> {
  return collectRouteContentEvidence().lastModified
}

export function resolveContentLastModified({
  previousDigest,
  currentDigest,
  previousLastModified,
  candidateLastModified,
  evidenceSchemaChanged = false,
  hasSemanticContentChange = false,
  pathname = '<unknown>',
}: ContentLastModifiedInput): string {
  if (previousDigest && previousDigest === currentDigest && previousLastModified) {
    return previousLastModified
  }
  if (previousDigest && previousDigest !== currentDigest && previousLastModified) {
    if (evidenceSchemaChanged && !hasSemanticContentChange) {
      return previousLastModified
    }
    const previousTime = Date.parse(previousLastModified)
    const candidateTime = Date.parse(candidateLastModified)
    if (
      Number.isNaN(previousTime)
      || Number.isNaN(candidateTime)
    ) {
      throw new Error(`Semantic content changed without lastmod advancing for ${pathname}`)
    }
    if (candidateTime <= previousTime) {
      throw new Error(`Semantic content changed without lastmod advancing for ${pathname}`)
    }
  }
  return candidateLastModified
}

export function collectRouteContentEvidence({
  previousLastModified = {},
  previousContentDigests = {},
  previousContentDigestVersion = 0,
}: RouteContentEvidenceInput = {}) {
  const evidenceSchemaChanged = (
    previousContentDigestVersion !== ROUTE_CONTENT_DIGEST_VERSION
  )
  const filesByRoute = new Map(
    PUBLIC_PATHS.map((pathname) => [pathname, semanticRouteFiles(pathname)]),
  )
  const packagesByRoute = new Map(
    PUBLIC_PATHS.map((pathname) => [
      pathname,
      semanticRuntimePackageNamesForRoute(pathname),
    ]),
  )
  const dirtyFiles = dirtyRouteFiles(new Set([...filesByRoute.values()].flat()))
  const contentDigests = Object.fromEntries(
    [...filesByRoute].map(([pathname, files]) => [
      pathname,
      routeContentDigest(files, packagesByRoute.get(pathname)!),
    ]),
  )

  const lastModified = Object.fromEntries(
    [...filesByRoute].map(([pathname, files]) => {
      const digestChanged = (
        previousContentDigests[pathname]
        && previousContentDigests[pathname] !== contentDigests[pathname]
      )
      const semanticEvidence = previousLastModified[pathname] && digestChanged
        ? semanticChangeEvidence(
            files,
            previousLastModified[pathname],
            packagesByRoute.get(pathname)!,
          )
        : null
      if (
        digestChanged
        && !evidenceSchemaChanged
        && semanticEvidence
        && !semanticEvidence.hasSemanticContentChange
      ) {
        throw new Error(`Digest changed without semantic source evidence for ${pathname}`)
      }
      const dirtyRouteFiles = files.filter((file) => dirtyFiles.has(file))
      return [pathname, resolveContentLastModified({
        previousDigest: previousContentDigests[pathname],
        currentDigest: contentDigests[pathname],
        previousLastModified: previousLastModified[pathname],
        candidateLastModified: semanticEvidence?.candidateLastModified
          ?? (dirtyRouteFiles.length > 0 ? workingTreeDate(dirtyRouteFiles) : gitDate(files)),
        evidenceSchemaChanged,
        hasSemanticContentChange: semanticEvidence?.hasSemanticContentChange ?? false,
        pathname,
      })]
    }),
  )
  return {
    lastModified,
    contentDigests,
    contentDigestVersion: ROUTE_CONTENT_DIGEST_VERSION,
  }
}

export function renderRouteLastModifiedModule(
  lastModified: Readonly<Record<string, string>>,
  contentDigests: Readonly<Record<string, string>> = {},
  contentDigestVersion: number = ROUTE_CONTENT_DIGEST_VERSION,
): string {
  return [
    '// 由 scripts/generate-seo.mts 從原始碼時間證據生成，請勿手改。',
    `export const ROUTE_CONTENT_DIGEST_VERSION = ${contentDigestVersion}`,
    `export const ROUTE_LAST_MODIFIED: Readonly<Record<string, string>> = Object.freeze(${JSON.stringify(lastModified, null, 2)})`,
    `export const ROUTE_CONTENT_DIGESTS: Readonly<Record<string, string>> = Object.freeze(${JSON.stringify(contentDigests, null, 2)})`,
    '',
  ].join('\n')
}
