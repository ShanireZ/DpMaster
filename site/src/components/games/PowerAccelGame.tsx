import { useLayoutEffect, useMemo, useState } from 'react'
import { Zap, Shuffle, Trophy, Volume2, VolumeX, Undo2, RotateCcw, Sparkles } from 'lucide-react'
import { playGameTone } from './runtime/audio'
import { createSeededRandom, randomInt } from './runtime/random'
import type { RandomSource } from './runtime/random'
import { useRoundSeed } from './runtime/useRoundSeed'
import { useRoundStats } from './runtime/useRoundStats'
import './game.css'
import './game-power.css'

type Difficulty = 'easy' | 'medium' | 'hard'

interface DiffSpec {
  label: string
  nMin: number
  nMax: number
}

// 目標冪次範圍：簡單 ~n≤16、中等 ~n≤50、困難 ~n≤200
const DIFFS: Record<Difficulty, DiffSpec> = {
  easy: { label: '简单', nMin: 6, nMax: 16 },
  medium: { label: '中等', nMin: 18, nMax: 50 },
  hard: { label: '困难', nMin: 60, nMax: 200 },
}

const DIFF_ORDER: Difficulty[] = ['easy', 'medium', 'hard']

// 快速冪（二進位）步數：⌊log2 n⌋ + popcount(n) − 1
function fastPowSteps(n: number): number {
  if (n <= 1) return 0
  const log2 = Math.floor(Math.log2(n))
  let pc = 0
  let x = n
  while (x > 0) {
    pc += x & 1
    x >>= 1
  }
  return log2 + pc - 1
}

// 暴力（逐個乘）步數：n − 1
function bruteSteps(n: number): number {
  return Math.max(0, n - 1)
}

// 一條“加法鏈”步驟：由哪兩個已有指數合成（翻倍時 a===b）
interface ChainStep {
  a: number // 參與合成的指數之一
  b: number // 另一個（翻倍時與 a 相同）
  r: number // 得到的新指數 = a + b
  kind: 'double' | 'add'
}

// oxlint-disable-next-line react/only-export-components -- executable tests import the pure round builder
export function buildExponentRound(difficulty: Difficulty, random: RandomSource): number {
  const d = DIFFS[difficulty]
  return randomInt(random, d.nMin, d.nMax)
}

export default function PowerAccelGame() {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium')
  const roundSeed = useRoundSeed()
  const [target, setTarget] = useState(() =>
    buildExponentRound('medium', createSeededRandom(roundSeed.seed)),
  )
  // 已合成的步驟鏈（初始集合恆為 {1}，不計入步驟）
  const [steps, setSteps] = useState<ChainStep[]>([])
  // 當前選中的兩個待合成指數（棧式：最多 2 個）
  const [picks, setPicks] = useState<number[]>([])
  const [revealed, setRevealed] = useState(false)
  const [muted, setMuted] = useState(false)
  const round = useRoundStats()
  const startRound = round.start

  useLayoutEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (!active) return
      setTarget(buildExponentRound(difficulty, createSeededRandom(roundSeed.seed)))
      setSteps([])
      setPicks([])
      setRevealed(false)
      startRound()
    })
    return () => {
      active = false
    }
  }, [difficulty, roundSeed, startRound])

  // 當前已達指數集合：{1} ∪ 每步的結果
  const reachedList = useMemo(() => {
    const seen = new Set<number>([1])
    const out: number[] = [1]
    for (const s of steps) {
      if (!seen.has(s.r)) {
        seen.add(s.r)
        out.push(s.r)
      }
    }
    return out
  }, [steps])
  const reachedSet = useMemo(() => new Set(reachedList), [reachedList])

  const fast = fastPowSteps(target)
  const brute = bruteSteps(target)
  const used = steps.length
  const done = reachedSet.has(target)
  const atOrBeatFast = done && used <= fast // 過關：追平或超越快速冪都算

  // 選中一個指數（用於合成）；已選滿 2 個則忽略；點已選的取消
  const pick = (e: number) => {
    if (done) return
    setRevealed(false)
    setPicks((p) => {
      const idx = p.indexOf(e)
      if (idx >= 0) {
        playGameTone({ frequency: 300, duration: 0.05, type: 'sine' }, muted)
        return p.filter((_, k) => k !== idx)
      }
      if (p.length >= 2) return p
      playGameTone({ frequency: 440 + e * 3 }, muted)
      return [...p, e]
    })
  }

  // 翻倍：把選中的單個指數 ×2（對應“平方”）
  const doDouble = () => {
    if (done || picks.length !== 1) return
    const a = picks[0]
    const r = a + a
    playGameTone({ frequency: 620, duration: 0.1 }, muted)
    setSteps((s) => [...s, { a, b: a, r, kind: 'double' }])
    setPicks([])
    setRevealed(false)
  }

  // 相乘：把選中的兩個指數相加（對應“兩個已算冪相乘”）
  const doAdd = () => {
    if (done || picks.length !== 2) return
    const [a, b] = picks
    const r = a + b
    playGameTone({ frequency: 560, duration: 0.1 }, muted)
    setSteps((s) => [...s, { a, b, r, kind: 'add' }])
    setPicks([])
    setRevealed(false)
  }

  const undo = () => {
    if (steps.length === 0) return
    playGameTone({ frequency: 340, duration: 0.06, type: 'sine' }, muted)
    setSteps((s) => s.slice(0, -1))
    setPicks([])
    setRevealed(false)
  }
  const resetChain = () => {
    playGameTone({ frequency: 330, duration: 0.06, type: 'sine' }, muted)
    setSteps([])
    setPicks([])
    setRevealed(false)
    round.start()
  }

  const reveal = () => {
    setRevealed(true)
    const beat = done && used <= fast
    round.record(beat)
    if (beat) {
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

  let feedback = `从 x 出发，每步选一个幂翻倍，或选两个幂相乘，用尽量少的步数得到 x^${target}。`
  let fbClass = ''
  if (done) {
    if (used < fast) {
      feedback = `你用 ${used} 步得到 x^${target}，比快速幂的 ${fast} 步还少。`
      fbClass = 'win'
    } else if (used === fast) {
      feedback = `你用 ${used} 步得到 x^${target}，和快速幂一样。`
      fbClass = 'win'
    } else {
      feedback = `你用 ${used} 步得到 x^${target}，快速幂只要 ${fast} 步。可以撤销几步，再找更短的路线。`
    }
  } else if (revealed) {
    feedback = `还没有得到 x^${target}。快速幂要 ${fast} 步，逐个相乘要 ${brute} 步。`
  }

  return (
    <div className="game">
      <div className="game__head">
        <span className="game__title">
          <Zap size={18} /> 幂次加速器
        </span>
        <span className="game__sub">用尽量少的乘法算出 x 的 n 次幂</span>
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

      <div className="game__body">
        <div>
          <div className="gpw__target-card">
            <div className="gpw__target-lab">目标幂次</div>
            <div className="gpw__target-n">
              x<sup>{target}</sup>
            </div>
            <div className="gpw__target-hint">选一个幂翻倍，或选两个幂相乘</div>
          </div>

          <div className="game__shelf-label">已经得到的幂，点一下选中</div>
          <div className="gpw__chips">
            {reachedList.map((e) => {
              const on = picks.includes(e)
              const isTarget = e === target
              return (
                <button
                  type="button"
                  key={e}
                  className={`gpw__chip${on ? ' on' : ''}${isTarget ? ' target' : ''}`}
                  onClick={() => pick(e)}
                  disabled={done}
                  aria-pressed={on}
                >
                  {isTarget && (
                    <span className="gpw__chip-star">
                      <Sparkles size={13} />
                    </span>
                  )}
                  <span className="gpw__chip-x">x</span>
                  <sup>{e}</sup>
                </button>
              )
            })}
          </div>

          {steps.length > 0 && (
            <>
              <div className="game__shelf-label gpw__log-label">计算过程</div>
              <ol className="gpw__log">
                {steps.map((s, i) => (
                  <li key={i} className="gpw__log-row">
                    <span className="gpw__log-idx">{i + 1}</span>
                    {s.kind === 'double' ? (
                      <span>
                        翻倍：x<sup>{s.a}</sup> × x<sup>{s.a}</sup> = x<sup>{s.r}</sup>
                      </span>
                    ) : (
                      <span>
                        相乘：x<sup>{s.a}</sup> × x<sup>{s.b}</sup> = x<sup>{s.r}</sup>
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>

        <div className="game__panel">
          <div className="game__value">
            <b className={atOrBeatFast ? 'grad-text' : ''}>{used}</b>
            <span>你的步数</span>
          </div>

          <div className="gpw__ops">
            <button
              type="button"
              className="gbtn"
              onClick={doDouble}
              disabled={done || picks.length !== 1}
              title="选中一个幂，求它的平方，指数乘 2"
            >
              翻倍
            </button>
            <button
              type="button"
              className="gbtn"
              onClick={doAdd}
              disabled={done || picks.length !== 2}
              title="选中两个幂相乘，指数相加"
            >
              相乘
            </button>
          </div>
          <div className="gpw__picks">
            {picks.length === 0
              ? '还没有选中幂'
              : picks.length === 1
                ? `已选 x^${picks[0]}，可以翻倍，或再选一个相乘`
                : `已选 x^${picks[0]} 和 x^${picks[1]}，可以相乘`}
          </div>

          <div className={`game__feedback ${fbClass}`}>{feedback}</div>

          {revealed && (
            <div className="game__compare">
              <div className="game__compare-row">
                <span className="game__cmp game__cmp--greedy">
                  逐个相乘
                  <b>{brute}</b>
                </span>
                <span className="game__cmp game__cmp--you">
                  你 <b>{done ? used : '—'}</b>
                </span>
                <span className="game__cmp game__cmp--dp">
                  快速幂 <b>{fast}</b>
                </span>
              </div>
              <div className="game__compare-tip">
                快速幂的步数等于平方的次数，加上二进制里 1 的个数再减 1。
              </div>
              <div className="game__compare-tip">
                快速幂不一定最少，例如 x^15 用快速幂要 6 步，最少只要 5 步。求最少步数称为最短加法链问题，没有简单的公式。
              </div>
            </div>
          )}

          <div className="gpw__manage">
            <button type="button" className="gbtn" onClick={undo} disabled={steps.length === 0}>
              <Undo2 size={16} /> 撤销
            </button>
            <button type="button" className="gbtn" onClick={resetChain} disabled={steps.length === 0}>
              <RotateCcw size={16} /> 重来
            </button>
          </div>

          <div className="game__actions">
            <button type="button" className="gbtn" onClick={shuffle}>
              <Shuffle size={16} /> 换一批
            </button>
            <button type="button" className="gbtn gbtn--primary" onClick={reveal}>
              <Trophy size={16} /> 与快速幂比较
            </button>
          </div>

          <div className="game__stats">
            <span>
              已玩 {round.stats.played} 局 · 不多于快速幂 {round.stats.matched} 次 · 种子 {roundSeed.seed}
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
