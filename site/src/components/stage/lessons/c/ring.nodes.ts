import { solveRingInterval } from '../../../../algorithms/ring-interval/index.ts'
import { from, node, sum, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = { ring: [3, 9, 3, 4] }
export const N = DATA.ring.length
export const run = () => solveRingInterval(DATA.ring)

const pile = (i: number) => node(`第 ${i + 1} 堆`, DATA.ring[i], i === 0 || i === N - 1 ? '在链上它是一端；在环上，首尾这两堆也挨着。' : '环上的一堆，左右各有一个邻居。')
const link = (i: number): StageNode =>
  node(`a2[${i + 1}]`, DATA.ring[i % N], i < N ? '原来的那一圈。' : '再抄一遍的那一圈，接在后面。', [`a2[${i + 1}] = a[${i % N + 1}]`], [from(i % N, `第 ${i % N + 1} 堆`)])
function window(offset: number): StageNode {
  const { start, cost } = run()
  return node(`窗口 [${start + 1}, ${start + N}]`, cost, `从第 ${start + 1} 堆起绕一整圈，正好是链上连续的 ${N} 格。`, [`dp[${start + 1}][${start + N}] = ${cost}`], DATA.ring.map((_, k) => from(offset + start + k, `a2[${start + k + 1}]`)))
}

const top = (): StageNode[] => [...DATA.ring.map((_, i) => pile(i)), ...Array.from({ length: 2 * N }, (_, i) => link(i)), window(N)]

function setup(): StageNode[] {
  return [
    ...DATA.ring.map((value, i) => tagged(pile(i), `第 ${i + 1} 堆：${value}`, i === 1 || i === 2 ? 'up' : 'down', i === 0 || i === N - 1 ? 'chosen' : undefined)),
    tagged(node('多出来的相邻', DATA.ring[0] + DATA.ring[N - 1], '排成一条链时没有这条边；围成环，这两堆也能先合。', [`${DATA.ring[N - 1]} + ${DATA.ring[0]} = ${DATA.ring[0] + DATA.ring[N - 1]}`], [from(N - 1, `第 ${N} 堆`), from(0, '第 1 堆')]), '首尾相邻', 'up', 'accent'),
  ]
}

function unroll(): StageNode[] {
  const { start } = run()
  return [
    ...DATA.ring.map((_, i) => pile(i)),
    ...Array.from({ length: 2 * N }, (_, i) => tagged(link(i), String(DATA.ring[i % N]), 'up', i >= start && i < start + N ? 'chosen' : undefined)),
    tagged(window(N), `绕一圈 = [${start + 1}, ${start + N}]`, 'down', 'accent'),
  ]
}

function windows(): StageNode[] {
  const { windows: costs, start } = run()
  const total = sum(DATA.ring)
  return costs.map((cost, i) => tagged(
    node(`dp[${i + 1}][${i + N}]`, cost, i === start ? '四个窗口里最省的，就是环形的答案。' : `从第 ${i + 1} 堆开始绕一圈，最省要 ${cost}。`, [`窗口里永远是同一圈，和都是 ${total}`]),
    i === start ? `起点 ${i + 1}：${cost}，最省` : `起点 ${i + 1}：${cost}`, 'on', i === start ? 'chosen' : undefined,
  ))
}

export const NODES = { top, setup, unroll, windows }
