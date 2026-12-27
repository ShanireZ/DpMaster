import { useMemo, useState } from 'react'
import { alignPalindrome } from '../../../algorithms/palindrome/index.ts'
import { useRestart } from '../../dp-engine/playback/useRestart.ts'
import { useStepPlayer } from '../../dp-engine/playback/useStepPlayer'
import { TrackFigure } from '../../stage/TrackFigure.tsx'
import type { Track, TrackPiece } from '../../stage/stageTypes.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { InstrumentRail } from '../shared'
import { PalindromePanel } from './PalindromePanel.tsx'
import { randomWord } from './palindromeParams.ts'
import { palindromeInsert } from './palindromeSolver'

const EXAMPLES: ConsoleExample<string>[] = [
  { name: '只补在开头', value: 'google' },
  { name: '补在中间', value: 'abcda' },
  { name: '只差一个字', value: 'raceca' },
  { name: '已经是回文', value: 'noon' },
]

/** 從兩端往內收：相同就鎖住一對，不同就在對面補一個鏡像字。 */
export default function PalindromeInsertDemo() {
  const [word, setWord] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { chars, steps, palindrome, insertCount, lps } = useMemo(() => palindromeInsert(word), [word])
  const spots = useMemo(() => alignPalindrome(word), [word])
  const player = useStepPlayer(steps.length + 1)
  useRestart(player, word)
  const done = player.index

  const rows = useMemo(() => {
    const length = spots.length
    const source: TrackPiece[] = []
    const built: TrackPiece[] = []
    spots.forEach((from, i) => {
      // 第 k 步鎖住由外往內的第 k 對；全部走完，中心也定了。
      const pair = Math.min(i, length - 1 - i)
      const locked = pair < done || done === steps.length
      const live = pair === done - 1 && pair < steps.length
      source.push({ id: from, w: 1, text: from === null ? '' : chars[from], tone: from === null ? 'ghost' : live ? 'current' : 'plain' })
      built.push({ id: from, w: 1, text: locked ? palindrome[i] : '', tone: !locked ? 'ghost' : from === null ? 'chosen' : 'plain' })
    })
    return [
      { key: 's', length, label: '原串', pieces: source },
      { key: 'p', length, label: '补成', pieces: built },
    ] satisfies Track[]
  }, [spots, steps, chars, palindrome, done])
  const now = steps[done - 1]

  return (
    <DemoConsole
      label="最少插入构回文推演"
      value={word}
      onChange={(next) => {
        setSelected(null)
        setWord(next)
      }}
      examples={EXAMPLES}
      random={randomWord}
      panel={<PalindromePanel word={word} selected={selected} onSelect={setSelected} onChange={setWord} />}
    >
      <TrackFigure
        rows={rows}
        selected={selected}
        onPick={setSelected}
        height={300}
        table={{
          caption: `把 ${chars.join('')} 补成 ${palindrome}`,
          head: ['第几步', '左端', '右端', '做法', '插入'],
          rows: steps.map(({ i, j, matched, insertChar, insertSide }, k) => [k + 1, chars[i], chars[j], matched ? '两端相同，配成一对' : insertSide === 'left' ? `在左边补 ${insertChar}` : `在右边补 ${insertChar}`, matched ? 0 : 1]),
        }}
      />
      <InstrumentRail player={player} label="最少插入推演播放" />
      <p className="demo-console__result">
        {now === undefined && <>从两端往中间走，共 {steps.length} 步。</>}
        {now?.matched && <>两端都是 {chars[now.i]}，配成一对。</>}
        {now?.insertSide === 'left' && <>左端 {chars[now.i]} 和右端 {chars[now.j]} 不同，在左边补一个 <b className="ok">{now.insertChar}</b>。</>}
        {now?.insertSide === 'right' && <>左端 {chars[now.i]} 和右端 {chars[now.j]} 不同，在右边补一个 <b className="ok">{now.insertChar}</b>。</>}
        <br />
        最少插入 <b className="ok">{insertCount}</b> 个：总长 {chars.length}，减去最长回文子序列的长度 {lps}。
      </p>
    </DemoConsole>
  )
}
