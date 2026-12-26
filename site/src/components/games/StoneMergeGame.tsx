import { useLayoutEffect, useMemo, useState } from 'react'
import { Layers, Shuffle, Trophy, Volume2, VolumeX, Undo2, RotateCcw } from 'lucide-react'
import { solveStoneMerge } from '../../algorithms/stone-merge/index.ts'
import { playGameTone } from './runtime/audio'
import { createSeededRandom, randomInt } from './runtime/random'
import type { RandomSource } from './runtime/random'
import { useRoundSeed } from './runtime/useRoundSeed'
import { useRoundStats } from './runtime/useRoundStats'
import './game.css'
import './game-stone.css'

type Difficulty = 'easy' | 'medium' | 'hard'

interface DiffSpec {
  label: string
  count: number
  vMin: number
  vRange: number // 石子值隨機上限（不含）：實際值 = vMin + floor(random * vRange)
}

const DIFFS: Record<Difficulty, DiffSpec> = {
  easy: { label: '简单', count: 4, vMin: 3, vRange: 8 },
  medium: { label: '中等', count: 5, vMin: 3, vRange: 12 },
  hard: { label: '困难', count: 6, vMin: 4, vRange: 16 },
}

const DIFF_ORDER: Difficulty[] = ['easy', 'medium', 'hard']

/**
 * 貪心基線（相鄰版哈夫曼）：反覆挑「相鄰兩堆之和最小」的一對合並，累加代價。
 * 只受相鄰約束——它常常不是最優，正好和 DP 拉開差距。回傳貪心總代價。
 */
function solveGreedy(a: number[]): number {
  let heaps = a.slice()
  let cost = 0
  while (heaps.length > 1) {
    let bi = 0
    let bv = Infinity
    for (let i = 0; i < heaps.length - 1; i++) {
      const s = heaps[i] + heaps[i + 1]
      if (s < bv) {
        bv = s
        bi = i
      }
    }
    cost += bv
    heaps = [...heaps.slice(0, bi), bv, ...heaps.slice(bi + 2)]
  }
  return cost
}

// oxlint-disable-next-line react/only-export-components -- executable tests import the pure round builder
export function buildStoneRound(difficulty: Difficulty, random: RandomSource): number[] {
  const d = DIFFS[difficulty]
  return Array.from({ length: d.count }, () => randomInt(random, d.vMin, d.vMin + d.vRange - 1))
}

// 一堆石子：value=當前堆值；src=它由哪些原始下標合併而來（用於展示與「代價」溯源）
interface Heap {
  value: number
  src: number[]
}

// 一次合併操作的快照，用於「撤銷上一步」逐步退回
interface Step {
  heaps: Heap[] // 合併「之前」的堆序列（撤銷即恢復到此）
  cost: number // 合併「之前」的累計代價
  mergedValue: number // 這一步合併出的新堆值（=本步代價）
}

export default function StoneMergeGame() {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium')
  const roundSeed = useRoundSeed()
  // 首影格只隨機一次，stones（原始條/DP 求解）與 heaps（可玩堆）同源，避免兩者數字不一致
  const [init] = useState(() => buildStoneRound('medium', createSeededRandom(roundSeed.seed)))
  const [stones, setStones] = useState<number[]>(init)
  // 當前堆序列（初始為每顆石子各自一堆）
  const [heaps, setHeaps] = useState<Heap[]>(() => init.map((v, i) => ({ value: v, src: [i] })))
  const [cost, setCost] = useState(0)
  const [history, setHistory] = useState<Step[]>([])
  // 選中的第一堆（等待點相鄰堆完成合並）；null 表示未選
  const [firstSel, setFirstSel] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [muted, setMuted] = useState(false)
  const round = useRoundStats()
  const startRound = round.start

  const dpMin = useMemo(() => solveStoneMerge(stones, 'min').cost, [stones])
  const greedy = useMemo(() => solveGreedy(stones), [stones])
  const done = heaps.length === 1
  const win = revealed && done && cost === dpMin
  const greedyWorse = greedy > dpMin

  // 用一副新石子重置整局狀態
  const resetWith = (arr: number[]) => {
    setStones(arr)
    setHeaps(arr.map((v, i) => ({ value: v, src: [i] })))
    setCost(0)
    setHistory([])
    setFirstSel(null)
    setRevealed(false)
  }

  useLayoutEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (!active) return
      resetWith(buildStoneRound(difficulty, createSeededRandom(roundSeed.seed)))
      startRound()
    })
    return () => {
      active = false
    }
  }, [difficulty, roundSeed, startRound])

  // 點一堆：首點選中；再點相鄰堆則合併；點非相鄰堆則改選它；點自己則取消
  const clickHeap = (i: number) => {
    if (revealed || done) return
    if (firstSel === null) {
      setFirstSel(i)
      playGameTone({ frequency: 430 + i * 40 }, muted)
      return
    }
    if (i === firstSel) {
      setFirstSel(null)
      playGameTone({ frequency: 300, duration: 0.06, type: 'sine' }, muted)
      return
    }
    if (Math.abs(i - firstSel) === 1) {
      // 相鄰——執行合併
      const lo = Math.min(i, firstSel)
      const a = heaps[lo]
      const b = heaps[lo + 1]
      const mergedValue = a.value + b.value
      const merged: Heap = { value: mergedValue, src: [...a.src, ...b.src] }
      setHistory((h) => [...h, { heaps: heaps.slice(), cost, mergedValue }])
      setHeaps((hs) => [...hs.slice(0, lo), merged, ...hs.slice(lo + 2)])
      setCost((c) => c + mergedValue)
      setFirstSel(null)
      playGameTone({ frequency: 360 + Math.min(mergedValue * 4, 520), duration: 0.11 }, muted)
    } else {
      // 不相鄰——改選為新的第一堆
      setFirstSel(i)
      playGameTone({ frequency: 220, duration: 0.07, type: 'sine' }, muted)
    }
  }

  const undo = () => {
    if (history.length === 0 || revealed) return
    const last = history[history.length - 1]
    setHeaps(last.heaps)
    setCost(last.cost)
    setHistory((h) => h.slice(0, -1))
    setFirstSel(null)
    playGameTone({ frequency: 300, duration: 0.07, type: 'sine' }, muted)
  }

  const restart = () => {
    // 重來：同一副石子回到未合併起點
    resetWith(stones)
    round.start()
    playGameTone({ frequency: 320, duration: 0.06, type: 'sine' }, muted)
  }

  const reveal = () => {
    setRevealed(true)
    const w = done && cost === dpMin
    round.record(w)
    if (w) {
      playGameTone({ frequency: 523, duration: 0.12 }, muted)
      setTimeout(() => playGameTone({ frequency: 784, duration: 0.16 }, muted), 110)
    } else {
      playGameTone({ frequency: 300, duration: 0.1, type: 'sine' }, muted)
    }
  }

  const shuffle = () => {
    roundSeed.next()
    playGameTone({ frequency: 360, duration: 0.06 }, muted)
  }

  const pickDiff = (d: Difficulty) => {
    if (d === difficulty) return
    setDifficulty(d)
    playGameTone({ frequency: 420, duration: 0.06 }, muted)
  }

  let feedback =
    '依次点相邻的两堆，把它们合成一堆，代价是两堆之和。合到只剩一堆，看总代价能不能达到最小。'
  let fbClass = ''
  if (firstSel !== null && !done) {
    feedback = `已选中左起第 ${firstSel + 1} 堆，有 ${heaps[firstSel].value} 颗石子。再点它旁边的一堆就会合并。`
  }
  if (win) {
    feedback = `你的总代价是 ${cost}，已经达到最小。总代价相同的其他合并顺序也同样正确。`
    fbClass = 'win'
  } else if (revealed) {
    feedback = done
      ? `最小总代价是 ${dpMin}，你的是 ${cost}，多了 ${cost - dpMin}。换一种合并顺序再试试。`
      : `还没有合并完，剩 ${heaps.length} 堆。最小总代价是 ${dpMin}。`
  } else if (done) {
    feedback = `已经合成一堆，你的总代价是 ${cost}。可以核对它是不是最小。`
  }

  return (
    <div className="game">
      <div className="game__head">
        <span className="game__title">
          <Layers size={18} /> 合并石子
        </span>
        <span className="game__sub">自己选合并顺序，让总代价最小</span>
        <div className="game__diff" role="group" aria-label="难度">
          {DIFF_ORDER.map((d) => (
            <button
              type="button"
              key={d}
              className={`game__diff-pill${d === difficulty ? ' on' : ''}`}
              onClick={() => pickDiff(d)}
              aria-pressed={d === difficulty}
            >
              {DIFFS[d].label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="icon-btn"
          style={{ width: 34, height: 34 }}
          onClick={() => setMuted((m) => !m)}
          aria-label="静音"
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      </div>
      <div className="game__body gsm__body">
        <div>
          <div className="game__shelf-label">
            {done ? '已经合成一堆' : `还剩 ${heaps.length} 堆石子，点相邻的两堆合并`}
          </div>
          <div className="gsm__row">
            {heaps.map((h, i) => {
              const selected = firstSel === i
              const adjacent = firstSel !== null && !selected && Math.abs(i - firstSel) === 1
              const cls = [
                'gsm__stone',
                selected ? 'sel' : '',
                adjacent ? 'adj' : '',
                h.src.length > 1 ? 'merged' : '',
              ]
                .filter(Boolean)
                .join(' ')
              return (
                <button
                  type="button"
                  key={i}
                  className={cls}
                  onClick={() => clickHeap(i)}
                  aria-pressed={selected}
                  disabled={revealed || done}
                >
                  <span className="gsm__val">{h.value}</span>
                  <span className="gsm__src">
                    {h.src.length > 1 ? `由 ${h.src.length} 堆合成` : `第 ${h.src[0] + 1} 堆`}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="gsm__origin" aria-label="原始石子">
            <span className="gsm__origin-label">原始</span>
            {stones.map((v, i) => (
              <span key={i} className="gsm__origin-chip">
                {v}
              </span>
            ))}
          </div>
        </div>
        <div className="game__panel">
          <div className="game__value">
            <b className={win ? 'grad-text' : ''}>{cost}</b>
            <span>已累计代价</span>
          </div>
          <div className={`game__feedback ${fbClass}`}>{feedback}</div>
          {revealed && (
            <div className="game__compare">
              <div className="game__compare-row">
                <span className="game__cmp game__cmp--greedy">
                  贪心
                  <b>{greedy}</b>
                </span>
                <span className="game__cmp game__cmp--you">
                  你 <b>{cost}</b>
                </span>
                <span className="game__cmp game__cmp--dp">
                  DP 最小 <b>{dpMin}</b>
                </span>
              </div>
              <div className="game__compare-tip">
                {greedyWorse
                  ? '贪心每次合并和最小的相邻两堆，这一组石子它没有得到最小总代价。'
                  : '贪心每次合并和最小的相邻两堆，这一组石子它恰好得到了最小总代价，但换一组就不一定。'}
              </div>
            </div>
          )}
          <div className="game__actions">
            <button type="button" className="gbtn" onClick={undo} disabled={history.length === 0 || revealed}>
              <Undo2 size={16} /> 撤销一步
            </button>
            <button type="button" className="gbtn" onClick={restart} disabled={history.length === 0 || revealed}>
              <RotateCcw size={16} /> 重来
            </button>
          </div>
          <div className="game__actions">
            <button type="button" className="gbtn" onClick={shuffle}>
              <Shuffle size={16} /> 换一批
            </button>
            <button type="button" className="gbtn gbtn--primary" onClick={reveal}>
              <Trophy size={16} /> 核对最小值
            </button>
          </div>
          <div className="game__stats">
            <span>
              已玩 {round.stats.played} 局 · 追平 DP {round.stats.matched} 次 · 种子 {roundSeed.seed}
            </span>
            <button type="button" className="gbtn" onClick={() => roundSeed.replay(roundSeed.seed)}>
              重放此种子
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
