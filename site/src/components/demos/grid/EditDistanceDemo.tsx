import { useMemo, useState } from 'react'
import { solveEditDistance } from '../../../algorithms/edit-distance/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { edit2D } from './editSolver'
import { WordPairPanel } from './WordPairPanel.tsx'
import type { WordPair } from './WordPairPanel.tsx'
import { randomWords } from './words.ts'

const EXAMPLES: ConsoleExample<WordPair>[] = [
  { name: '三种操作都可能', value: { a: 'horse', b: 'ros' } },
  { name: '只差一个字', value: { a: 'kitten', b: 'mitten' } },
  { name: '两串一样', value: { a: 'abc', b: 'abc' } },
  { name: '头删尾插', value: { a: 'flaw', b: 'lawn' } },
]

/** 編輯距離：每格從上、左、左上三個鄰格取最小。 */
export default function EditDistanceDemo() {
  const [words, setWords] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => edit2D(words.a, words.b), [words])

  return (
    <DemoConsole
      label="编辑距离推演"
      value={words}
      onChange={(next) => {
        setSelected(null)
        setWords(next)
      }}
      examples={EXAMPLES}
      random={randomWords}
      panel={<WordPairPanel value={words} selected={selected} onSelect={setSelected} onChange={setWords} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        把 {words.a} 变成 {words.b}，最少 <b className="ok">{solveEditDistance(words.a, words.b).distance}</b> 步。
      </p>
    </DemoConsole>
  )
}
