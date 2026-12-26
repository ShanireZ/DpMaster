import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { SECOND_STRING } from '../../stage/stageTypes.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { TileField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { lcs2D } from './lcsSolver'

// 字元池：夠演示又不至於讓表太大。
const POOL = 'ABCD'
const MAXLEN = 7

interface Params {
  a: string
  b: string
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '经典 ABCBDAB / BDCAB', value: { a: 'ABCBDAB', b: 'BDCAB' } },
  { name: '完全一致', value: { a: 'ABCD', b: 'ABCD' } },
  { name: '没有公共字符', value: { a: 'AAA', b: 'BBB' } },
  { name: '答案不止一条', value: { a: 'AB', b: 'BA' } },
]

const word = () => list(between(4, MAXLEN), () => POOL[between(0, POOL.length - 1)]).join('')

/** LCS 主演示：兩串直接改字，二維 dp 填表後從 dp[m][n] 回溯重構一條 LCS。 */
export default function LCSDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { model, len, lcs } = useMemo(() => lcs2D(params.a, params.b), [params])

  const row = (key: 'a' | 'b', label: string, offset: number) => {
    const text = params[key]
    const put = (next: string) => setParams({ ...params, [key]: next })
    const swap = (i: number, letter: string) => put(text.slice(0, i) + letter + text.slice(i + 1))
    const inside = selected !== null && selected >= offset && selected < offset + text.length
    return (
      <TileField
        label={label}
        tiles={text.split('')}
        selected={inside ? selected - offset : null}
        onSelect={(i) => setSelected(i === null ? null : i + offset)}
        onType={(i, typed) => {
          const letter = typed.toUpperCase()
          if (!POOL.includes(letter)) return `只用 ${POOL.split('').join('、')} 四个字母，已保留 ${text[i]}`
          swap(i, letter)
          return null
        }}
        onStep={(i, direction) => swap(i, POOL[(POOL.indexOf(text[i]) + direction + POOL.length) % POOL.length])}
        onAdd={text.length < MAXLEN ? () => put(text + POOL[0]) : undefined}
        onRemove={text.length > 1 ? (i) => {
          setSelected(null)
          put(text.slice(0, i) + text.slice(i + 1))
        } : undefined}
      />
    )
  }

  return (
    <DemoConsole
      label="最长公共子序列推演"
      value={params}
      onChange={(next) => {
        setSelected(null)
        setParams(next)
      }}
      examples={EXAMPLES}
      random={() => ({ a: word(), b: word() })}
      panel={(
        <>
          {row('a', '串 A', 0)}
          {row('b', '串 B', SECOND_STRING)}
        </>
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        {lcs ? (
          <>最长公共子序列长度是 <b className="ok">{len}</b>，其中一条是 <b className="ok">{lcs}</b>。</>
        ) : (
          <>两串没有公共字符，最长公共子序列长度是 <b className="ok">0</b>。</>
        )}
      </p>
    </DemoConsole>
  )
}
