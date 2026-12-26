import { useMemo, useState } from 'react'
import { useRestart } from '../../dp-engine/playback/useRestart.ts'
import { useStepPlayer } from '../../dp-engine/playback/useStepPlayer'
import { TrackFigure } from '../../stage/TrackFigure.tsx'
import { SECOND_STRING } from '../../stage/stageTypes.ts'
import type { Track, TrackPiece } from '../../stage/stageTypes.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { InstrumentRail } from '../shared'
import { editTrace } from './editTrace'
import type { Op } from './editTrace'
import { WordPairPanel } from './WordPairPanel.tsx'
import type { WordPair } from './WordPairPanel.tsx'
import { randomWords } from './words.ts'

const EXAMPLES: ConsoleExample<WordPair>[] = [
  { name: '改一个，删两个', value: { a: 'horse', b: 'ros' } },
  { name: '头删尾插', value: { a: 'flaw', b: 'lawn' } },
  { name: '只删不改', value: { a: 'abcde', b: 'ace' } },
]
const NAME: Record<Op, string> = { keep: '留', del: '删', ins: '插', sub: '改' }
const TONE: Record<Op, TrackPiece['tone']> = { keep: 'plain', del: 'bad', ins: 'chosen', sub: 'current' }

/** 沿著填表時選的來源走回去，就得到一串實際的操作；三道槽把 A、操作、B 逐格對齊。 */
export default function EditTracebackDemo() {
  const [words, setWords] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { dist, steps } = useMemo(() => editTrace(words.a, words.b), [words])
  const player = useStepPlayer(steps.length + 1)
  useRestart(player, words)
  const done = player.index

  const rows = useMemo(() => {
    let [i, j] = [0, 0]
    const length = Math.max(1, steps.length)
    const lanes: Record<'a' | 'op' | 'b', TrackPiece[]> = { a: [], op: [], b: [] }
    steps.forEach(({ op, a, b }, k) => {
      const shown = k < done
      const tone = shown ? TONE[op] : 'ghost' as const
      lanes.a.push({ id: a === undefined ? null : i++, w: 1, text: a ?? '', tone: a === undefined ? 'ghost' : shown && op === 'del' ? 'bad' : 'plain' })
      lanes.op.push({ id: null, w: 1, text: shown ? NAME[op] : '', tone })
      lanes.b.push({ id: b === undefined ? null : SECOND_STRING + j++, w: 1, text: shown ? b ?? '' : '', tone: shown && b !== undefined ? tone : 'ghost' })
    })
    return [
      { key: 'a', length, label: 'A', pieces: lanes.a },
      { key: 'op', length, label: '操作', pieces: lanes.op },
      { key: 'b', length, label: 'B', pieces: lanes.b },
    ] satisfies Track[]
  }, [steps, done])

  const made = steps.slice(0, done).map(({ op, b }) => (op === 'del' ? '' : b)).join('')
  const now = steps[done - 1]
  const reached = <b className="ok">{made}</b>

  return (
    <DemoConsole
      label="编辑操作回溯"
      value={words}
      onChange={(next) => {
        setSelected(null)
        setWords(next)
      }}
      examples={EXAMPLES}
      random={randomWords}
      panel={<WordPairPanel value={words} selected={selected} onSelect={setSelected} onChange={setWords} />}
    >
      <TrackFigure
        rows={rows}
        selected={selected}
        onPick={setSelected}
        table={{
          caption: `把 ${words.a} 变成 ${words.b} 的操作`,
          head: ['第几位', '操作', 'A 的字', 'B 的字', '代价'],
          rows: steps.map(({ op, a, b }, k) => [k + 1, NAME[op], a ?? '—', b ?? '—', op === 'keep' ? 0 : 1]),
        }}
      />
      <InstrumentRail player={player} label="编辑操作逐帧播放" />
      <p className="demo-console__result">
        {!now ? (
          <>两串对齐后共 {steps.length} 位，从左到右逐位看。</>
        ) : made === '' ? (
          <>删掉 {now.a}，目前还是空串。</>
        ) : now.op === 'keep' ? (
          <>留下 {now.a}，已经得到 {reached}。</>
        ) : now.op === 'del' ? (
          <>删掉 {now.a}，已经得到的仍是 {reached}。</>
        ) : now.op === 'ins' ? (
          <>插入 {now.b}，已经得到 {reached}。</>
        ) : (
          <>把 {now.a} 改成 {now.b}，已经得到 {reached}。</>
        )}
        {' '}
        <>需要改动的共有 <b className="ok">{dist}</b> 位，正好是编辑距离。</>
      </p>
    </DemoConsole>
  )
}
