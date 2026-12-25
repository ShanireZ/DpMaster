import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'

import {
  normalizeContentForDigest,
  recordedSource,
  resolveContentLastModified,
  semanticProjectionChanged,
} from './last-modified.mts'

test('semantic digests ignore checkout-specific CRLF conversion', () => {
  assert.equal(
    normalizeContentForDigest('first\r\nsecond\r\n'),
    normalizeContentForDigest('first\nsecond\n'),
  )
})

test('a changed semantic digest requires source-backed lastmod evidence', () => {
  assert.throws(
    () => (
    resolveContentLastModified({
      previousDigest: 'old-digest',
      currentDigest: 'new-digest',
      previousLastModified: '2026-08-26',
      candidateLastModified: '2026-08-26',
    })
    ),
    /changed without lastmod advancing/,
  )
  assert.throws(
    () => resolveContentLastModified({
      previousDigest: 'old-digest',
      currentDigest: 'new-digest',
      previousLastModified: '2026-08-26T10:00:00.000Z',
      candidateLastModified: '2026-08-25T10:00:00.000Z',
    }),
    /changed without lastmod advancing/,
  )
  assert.equal(
    resolveContentLastModified({
      previousDigest: 'new-digest',
      currentDigest: 'new-digest',
      previousLastModified: '2026-08-26T02:29:00.000Z',
      candidateLastModified: '2026-08-27T01:00:00.000Z',
    }),
    '2026-08-26T02:29:00.000Z',
  )
  assert.equal(
    resolveContentLastModified({
      previousDigest: 'old-digest',
      currentDigest: 'new-digest',
      previousLastModified: '2026-08-25',
      candidateLastModified: '2026-08-26T02:29:00.000Z',
    }),
    '2026-08-26T02:29:00.000Z',
  )
  assert.equal(
    resolveContentLastModified({
      previousDigest: 'old-schema-digest',
      currentDigest: 'new-schema-digest',
      previousLastModified: '2026-08-26T02:29:00.000Z',
      candidateLastModified: '2026-08-26T02:29:00.000Z',
      evidenceSchemaChanged: true,
    }),
    '2026-08-26T02:29:00.000Z',
  )
  assert.equal(
    resolveContentLastModified({
      previousDigest: 'old-schema-digest',
      currentDigest: 'new-schema-and-content-digest',
      previousLastModified: '2026-08-26T02:29:00.000Z',
      candidateLastModified: '2026-08-26T03:29:00.000Z',
      evidenceSchemaChanged: true,
      hasSemanticContentChange: false,
    }),
    '2026-08-26T02:29:00.000Z',
  )
  assert.equal(
    resolveContentLastModified({
      previousDigest: 'old-schema-digest',
      currentDigest: 'new-schema-and-content-digest',
      previousLastModified: '2026-08-26T02:29:00.000Z',
      candidateLastModified: '2026-08-26T03:29:00.000Z',
      evidenceSchemaChanged: true,
      hasSemanticContentChange: true,
    }),
    '2026-08-26T03:29:00.000Z',
  )
})

test('binary route dependencies compare their exact bytes', () => {
  assert.equal(
    semanticProjectionChanged(
      'site/src/assets/example.avif',
      Buffer.from([0x80]),
      Buffer.from([0x81]),
    ),
    true,
  )
  assert.equal(
    semanticProjectionChanged(
      'site/src/assets/example.avif',
      Buffer.from([0x80]),
      Buffer.from([0x80]),
    ),
    false,
  )
})

test('ESM route dependencies compare their semantic projection', () => {
  for (const extension of ['.mjs', '.mts']) {
    assert.equal(
      semanticProjectionChanged(
        `site/src/lib/example${extension}`,
        Buffer.from('export const value = 1 // 一'),
        Buffer.from('export const value = 1 // 二'),
      ),
      false,
      extension,
    )
  }
})

test('schema migrations distinguish pruned client edits from semantic edits', () => {
  const before = `import { useEffect } from 'react'\nfunction AppContent() { useEffect(() => first()); return <Routes><p>正文一</p></Routes> }`
  assert.equal(
    semanticProjectionChanged(
      'site/src/app/AppContent.tsx',
      before.replace('first()', 'second()'),
      before,
    ),
    false,
  )
  assert.equal(
    semanticProjectionChanged(
      'site/src/app/AppContent.tsx',
      before.replace('正文一', '正文二'),
      before,
    ),
    true,
  )

  assert.equal(
    semanticProjectionChanged(
      'site/src/lib/pageMeta.ts',
      `interface Meta { readonly title: string }\nexport const value = '正文'`,
      `interface Meta { title: string }\nexport const value = '正文'`,
    ),
    false,
  )

  const currentSiteConfig = readFileSync(
    new URL('../src/config/site.ts', import.meta.url),
    'utf8',
  )
  const historicalSiteConfig = execFileSync(
    'git',
    // Pin fixture bytes, which remain stable when commit history is rewritten.
    ['cat-file', 'blob', '7f55f11f8edf829a4f454e43ab2dff4fd31a43fa'],
    { encoding: 'utf8', cwd: new URL('../../', import.meta.url) },
  )
  assert.equal(
    semanticProjectionChanged(
      'site/src/config/site.ts',
      currentSiteConfig,
      historicalSiteConfig,
    ),
    false,
  )
})

test('historical client-effect maintenance stays outside public lastmod evidence', () => {
  for (const { file, beforeBlob, afterBlob } of [
    {
      file: 'site/src/components/demos/knapsack/KnapsackDemo.tsx',
      beforeBlob: '4dd89304925cace8f53adc462f09777090309b27',
      afterBlob: 'acb0568b66e7f67dbdc1be880639e01e9207c033',
    },
    {
      file: 'site/src/components/dp-engine/playback/useStepPlayer.ts',
      beforeBlob: '155755143a0c92ac364142938a370f3b7a25b615',
      afterBlob: '8a84a3cae674cb95a208ec56ae991e7432b2a068',
    },
  ]) {
    const before = execFileSync(
      'git',
      ['cat-file', 'blob', beforeBlob],
      { cwd: new URL('../../', import.meta.url), encoding: 'utf8' },
    )
    const after = execFileSync(
      'git',
      ['cat-file', 'blob', afterBlob],
      { cwd: new URL('../../', import.meta.url), encoding: 'utf8' },
    )
    // 依賴會照現在的檔案樹解析；KnapsackHero 後來刪了，換成同樣沒有輸入的元件。
    const current = (text: string) => text.replace("import { KnapsackHero } from './KnapsackHero.tsx'", 'const KnapsackHero = () => null')
    assert.equal(semanticProjectionChanged(file, current(after), current(before)), false, file)
  }
})

test('recorded evidence is compared with the commit that stored it, not with its date', (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'dpmaster-evidence-'))
  t.after(() => rmSync(repo, { recursive: true, force: true }))
  const evidenceFile = 'site/src/data/routeLastModified.ts'
  const commit = (committedAt: string, files: Readonly<Record<string, string>>) => {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(repo, path)), { recursive: true })
      writeFileSync(join(repo, path), content)
    }
    for (const args of [
      ['add', '-A'],
      ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'x'],
    ]) {
      const result = spawnSync('git', args, {
        cwd: repo,
        encoding: 'utf8',
        env: { ...process.env, GIT_AUTHOR_DATE: committedAt, GIT_COMMITTER_DATE: committedAt },
      })
      assert.equal(result.status, 0, result.stderr)
    }
  }
  assert.equal(spawnSync('git', ['init', '-q'], { cwd: repo }).status, 0)
  assert.equal(recordedSource('lock', repo), null)
  commit('2026-01-01T08:00:00Z', { lock: 'old', [evidenceFile]: 'lastmod 2026-01-01' })
  // lastmod 取自提交前的檔案時間 08:42，證據與相依在 08:54 才一起提交。
  commit('2026-01-02T08:54:00Z', { lock: 'new', [evidenceFile]: 'lastmod 2026-01-02T08:42:00Z' })
  const recorded = recordedSource('lock', repo)
  assert.ok(recorded)
  assert.equal(recorded.toString(), 'new')
  commit('2026-01-03T08:00:00Z', { lock: 'newer' })
  const recordedAfterLaterCommit = recordedSource('lock', repo)
  assert.ok(recordedAfterLaterCommit)
  assert.equal(recordedAfterLaterCommit.toString(), 'new')
})
