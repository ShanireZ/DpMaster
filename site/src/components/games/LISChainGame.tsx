import { useLayoutEffect, useMemo, useState } from 'react'
import { TrendingUp, Sparkles, Shuffle, Trophy, Volume2, VolumeX, RotateCcw } from 'lucide-react'
import { solveLis } from '../../algorithms/lis/index.ts'
import { playGameTone } from './runtime/audio'
import { createSeededRandom, randomInt } from './runtime/random'
import type { RandomSource } from './runtime/random'
import { useRoundSeed } from './runtime/useRoundSeed'
import { useRoundStats } from './runtime/useRoundStats'
import './game.css'
import './game-lis.css'

type Difficulty = 'easy' | 'medium' | 'hard'

interface DiffSpec {
  label: string
  count: number
  vMin: number
  vRange: number // 值隨機上限（不含）：實際值 = vMin + floor(random * vRange)
}

const DIFFS: Record<Difficulty, DiffSpec> = {
  easy: { label: '简单', count: 8, vMin: 1, vRange: 20 },
  medium: { label: '中等', count: 11, vMin: 1, vRange: 30 },
  hard: { label: '困难', count: 14, vMin: 1, vRange: 40 },
}

const DIFF_ORDER: Difficulty[] = ['easy', 'medium', 'hard']

// 玩家手動挑出的嚴格上升子序列長度（按原下標序、後選值 > 前一已選值）。
// 因為下方交互只允許合法追加，selOrder 天然滿足條件，這裡直接回傳其長度。
function chainLen(selOrder: number[]): number {
  return selOrder.length
}

// oxlint-disable-next-line react/only-export-components -- executable tests import the pure round builder
export function buildSequenceRound(difficulty: Difficulty, random: RandomSource): number[] {
  const d = DIFFS[difficulty]
  const seq = Array.from({ length: d.count }, () => randomInt(random, d.vMin, d.vMin + d.vRange - 1))
  // 保證至少存在一條長度≥3 的上升子序列，避免生成近乎單調下降的枯燥串（重開即可）。
  if (solveLis(seq).length < 3) return buildSequenceRound(difficulty, random)
  return seq
}

export default function LISChainGame() {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium')
  const roundSeed = useRoundSeed()
  const [seq, setSeq] = useState<number[]>(() =>
    buildSequenceRound('medium', createSeededRandom(roundSeed.seed)),
  )
  // 玩家已選下標，按點擊（=原序）先後記錄，構成一條鏈
  const [selOrder, setSelOrder] = useState<number[]>([])
  const [revealed, setRevealed] = useState(false)
  const [muted, setMuted] = useState(false)
  const round = useRoundStats()
  const startRound = round.start

  useLayoutEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (!active) return
      setSeq(buildSequenceRound(difficulty, createSeededRandom(roundSeed.seed)))
      setSelOrder([])
      setRevealed(false)
      startRound()
    })
    return () => {
      active = false
    }
  }, [difficulty, roundSeed, startRound])

  const dp = useMemo(() => solveLis(seq), [seq])
  const you = chainLen(selOrder)
  const win = revealed && you === dp.length && you > 0
  const sameAsReference = dp.pick.every((picked, index) => picked === selOrder.includes(index))

  // 每個下標的選中序號（1-based）；未選為 0。用於卡片上標「鏈序」。
  const rank = useMemo(() => {
    const r = Array<number>(seq.length).fill(0)
    selOrder.forEach((idx, k) => (r[idx] = k + 1))
    return r
  }, [selOrder, seq.length])

  // 當前鏈的末值——決定下一個可合法追加的門檻（嚴格大於它）。
  const lastVal = selOrder.length ? seq[selOrder[selOrder.length - 1]] : -Infinity
  const lastIdx = selOrder.length ? selOrder[selOrder.length - 1] : -1

  // 某下標此刻能否被點選（未選狀態下：下標必須在鏈尾之後、值必須嚴格更大）。
  const canPick = (i: number) => !revealed && i > lastIdx && seq[i] > lastVal

  const clickCard = (i: number) => {
    if (revealed) return
    const pos = selOrder.indexOf(i)
    if (pos !== -1) {
      // 已選：允許「退回到此」——砍掉這一格及其後的所有選擇（保持鏈的前綴合法）。
      playGameTone({ frequency: 320, duration: 0.07, type: 'sine' }, muted)
      setSelOrder((s) => s.slice(0, pos))
      return
    }
    if (!canPick(i)) {
      // 非法點擊：給一個低沉的輕提示，不改動鏈。
      playGameTone({ frequency: 180, duration: 0.08, type: 'sine' }, muted)
      return
    }
    playGameTone({ frequency: 460 + selOrder.length * 60 }, muted)
    setSelOrder((s) => [...s, i])
  }

  const resetChain = () => {
    setSelOrder([])
    playGameTone({ frequency: 300, duration: 0.06, type: 'sine' }, muted)
  }

  const reveal = () => {
    setRevealed(true)
    const w = you === dp.length && you > 0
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
    '从左到右依次点数字，接出一条尽量长的严格上升子序列（后一个要比前一个大），再核对最长长度。'
  let fbClass = ''
  if (win) {
    feedback = sameAsReference
      ? `正确！你接出了一条长度为 ${you} 的最长上升子序列。`
      : `正确！你接出了另一条长度同为 ${you} 的最长上升子序列，不必和星标方案相同。`
    fbClass = 'win'
  } else if (revealed) {
    feedback =
      you < dp.length
        ? `最长长度是 ${dp.length}，你接出了 ${you}，还差 ${dp.length - you}。星标标出的是其中一条最长链。`
        : `最长长度是 ${dp.length}。星标标出的是其中一条最长链。`
  } else if (selOrder.length) {
    feedback = `已接 ${you} 个：${selOrder.map((i) => seq[i]).join(' → ')}。还能往后接更大的数吗？`
  }

  return (
    <div className="game">
      <div className="game__head">
        <span className="game__title">
          <TrendingUp size={18} /> LIS 接龙
        </span>
        <span className="game__sub">亲手接出一条最长上升子序列，看能不能追平 DP</span>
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
      <div className="game__body glis__body">
        <div>
          <div className="game__shelf-label">数列（按原序点击接龙 · 点已选的可回退到该处）</div>
          <div className="glis__row">
            {seq.map((v, i) => {
              const picked = rank[i] > 0
              const star = revealed && dp.pick[i]
              const selectable = canPick(i)
              const cls = [
                'glis__cell',
                picked ? 'picked' : '',
                star ? 'opt' : '',
                !picked && !selectable && !revealed ? 'blocked' : '',
              ]
                .filter(Boolean)
                .join(' ')
              return (
                <button type="button" key={i} className={cls} onClick={() => clickCard(i)} aria-pressed={picked}>
                  {star && (
                    <span className="glis__star">
                      <Sparkles size={14} />
                    </span>
                  )}
                  {picked && <span className="glis__rank">{rank[i]}</span>}
                  <span className="glis__val">{v}</span>
                  <span className="glis__pos">#{i + 1}</span>
                </button>
              )
            })}
          </div>
          {selOrder.length > 0 && (
            <div className="glis__chain" aria-label="你的链">
              <span className="glis__chain-label">你的链</span>
              {selOrder.map((idx, k) => (
                <span key={idx} className="glis__chip">
                  {k > 0 && <span className="glis__arrow">→</span>}
                  {seq[idx]}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="game__panel">
          <div className="game__value">
            <b className={win ? 'grad-text' : ''}>{you}</b>
            <span>当前链长度</span>
          </div>
          <div className={`game__feedback ${fbClass}`}>{feedback}</div>
          {revealed && (
            <div className="game__compare">
              <div className="game__compare-row">
                <span className="game__cmp game__cmp--you">
                  你 <b>{you}</b>
                </span>
                <span className="game__cmp game__cmp--dp">
                  DP 最长 <b>{dp.length}</b>
                </span>
              </div>
              {you < dp.length && (
                <div className="game__compare-tip">
                  「能接就接」常常得不到最长的一条。此刻接哪个，取决于后面还剩什么，所以要用 DP。
                </div>
              )}
              <div className="game__compare-tip">
                星标标出的是其中一条最长链。只要按原次序严格递增、长度相同，你的答案就算对。
              </div>
            </div>
          )}
          <div className="game__actions">
            <button type="button" className="gbtn" onClick={resetChain} disabled={selOrder.length === 0 || revealed}>
              <RotateCcw size={16} /> 重接
            </button>
            <button type="button" className="gbtn gbtn--primary" onClick={reveal}>
              <Trophy size={16} /> 核对最长长度
            </button>
          </div>
          <div className="game__actions">
            <button type="button" className="gbtn" onClick={shuffle}>
              <Shuffle size={16} /> 换一批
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
