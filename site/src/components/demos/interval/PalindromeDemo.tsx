import { useMemo, useState } from 'react'
import { solvePalindromeLps } from '../../../algorithms/palindrome/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { PalindromePanel } from './PalindromePanel.tsx'
import { randomWord } from './palindromeParams.ts'
import { normalize, palindromeLps } from './palindromeSolver'

const EXAMPLES: ConsoleExample<string>[] = [
  { name: '首尾是一对', value: 'bcabb' },
  { name: '尾部落单', value: 'google' },
  { name: '两个字配不上', value: 'aebcbda' },
  { name: '没有一对相同', value: 'abcde' },
]

/** 最長回文子序列：兩端相同就往內收，不同就丟掉一端取大。 */
export default function PalindromeDemo() {
  const [word, setWord] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { model, longest } = useMemo(() => {
    const chars = normalize(word)
    return { model: palindromeLps(chars), longest: solvePalindromeLps(chars).length }
  }, [word])

  return (
    <DemoConsole
      label="最长回文子序列推演"
      value={word}
      onChange={(next) => {
        setSelected(null)
        setWord(next)
      }}
      examples={EXAMPLES}
      random={randomWord}
      panel={<PalindromePanel word={word} selected={selected} onSelect={setSelected} onChange={setWord} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        从 {word} 里删掉一些字母、不换顺序，最长能剩下 <b className="ok">{longest}</b> 个字母的回文。
      </p>
    </DemoConsole>
  )
}
