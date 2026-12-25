import { solveBitmaskTsp } from '../../../../algorithms/bitmask-tsp/index.ts'
import { from, node, range, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  points: [{ x: 1, y: 1 }, { x: 5, y: 2 }, { x: 4, y: 6 }, { x: 1, y: 5 }],
  /** 狀態圖：走過 0、1、3，停在 3。 */
  state: { mask: 0b1011, at: 3 },
  /** 轉移圖：從 {0,1} 停在 1，走向 2。 */
  move: { mask: 0b0011, at: 1, to: 2 },
  mask: 0b0011,
}
export const N = DATA.points.length
export const dist = (a: number, b: number) => Math.abs(DATA.points[a].x - DATA.points[b].x) + Math.abs(DATA.points[a].y - DATA.points[b].y)
export const binary = (mask: number, width = N) => mask.toString(2).padStart(width, '0')
export const has = (mask: number, i: number) => ((mask >> i) & 1) === 1

const matrix = () => range(N).map((a) => range(N).map((b) => dist(a, b)))
export const solve = () => solveBitmaskTsp(matrix())

/** 從終點往回找每一步的前驅；closed 時把回程也算進終點的選擇。 */
export function tour(closed = false): { route: number[]; total: number } {
  const { table } = solve()
  let mask = (1 << N) - 1
  const cost = (i: number) => table[mask][i] + (closed ? dist(i, 0) : 0)
  let at = range(N).reduce((best, i) => (cost(i) < cost(best) ? i : best), N - 1)
  const total = cost(at)
  const route = [at]
  while (mask !== 1) {
    const rest = mask ^ (1 << at)
    const before = range(N).find((i) => has(rest, i) && table[rest][i] + dist(i, at) === table[mask][at])!
    route.unshift(before)
    mask = rest
    at = before
  }
  return { route, total }
}

function top(): StageNode[] {
  const { route, total } = tour()
  return [
    ...DATA.points.map((_, i) => {
      const order = route.indexOf(i)
      return node(`点 ${i}`, order === 0 ? '起点' : `第 ${order + 1} 个到`, order === 0 ? '从这里出发。' : `从点 ${route[order - 1]} 走来，这一段长 ${dist(route[order - 1], i)}。`, [], order === 0 ? [] : [from(route[order - 1], `点 ${route[order - 1]}`)])
    }),
    ...range(N).map((k) => {
      const bit = N - 1 - k
      return node(`第 ${bit} 位`, 1, `点 ${bit} 走过了就点亮。四位合起来是一个整数，就是集合 S。`, [], [from(bit, `点 ${bit}`)])
    }),
    node('最短路径', total, '停在哪个点最短，就取哪个。', [`${route.join(' → ')}：${route.slice(1).map((to, k) => dist(route[k], to)).join(' + ')} = ${total}`], range(N).map((i) => from(i, `点 ${i}`))),
  ]
}

function state(): StageNode[] {
  const { mask, at } = DATA.state
  return [
    ...range(N).map((k) => {
      const bit = N - 1 - k
      return tagged(node(`点 ${bit}`, has(mask, bit) ? '走过了' : '还没去', `S 的第 ${bit} 位是 ${Number(has(mask, bit))}。`), `点 ${bit}`, 'down', has(mask, bit) ? 'chosen' : undefined)
    }),
    tagged(node('当前点 i', at, '人停在哪里。下一段路从这里量起，所以必须记。', [], [from(N - 1 - at, `点 ${at}`)]), `停在 i = ${at}`, 'up', 'accent'),
    tagged(node('集合 S', binary(mask), '走过哪些点。先后顺序不用记。', [`dp[${binary(mask)}][${at}] = ${solve().table[mask][at]}`], range(N).filter((k) => has(mask, N - 1 - k)).map((k) => from(k, `点 ${N - 1 - k}`))), `S = ${binary(mask)}`, 'up'),
  ]
}

function move(): StageNode[] {
  const { mask, at, to } = DATA.move
  const { table } = solve()
  const next = mask | (1 << to)
  return [
    tagged(node('走之前', table[mask][at], `集合 ${binary(mask)}，停在点 ${at}。`), `dp[${binary(mask)}][${at}] = ${table[mask][at]}`, 'down'),
    tagged(node('走一段', dist(at, to), `点 ${to} 还没去过，才可以走过去。`), `+ dist(${at},${to}) = ${dist(at, to)}`, 'up', 'source'),
    tagged(node('走之后', table[mask][at] + dist(at, to), `第 ${to} 位点亮，人改停在点 ${to}。`, [`dp[${binary(next)}][${to}] = min(·, ${table[mask][at]} + ${dist(at, to)}) = ${table[next][to]}`], [from(0, `dp[${binary(mask)}][${at}] = ${table[mask][at]}`), from(1, `这一段 ${dist(at, to)}`)]), `dp[${binary(next)}][${to}] = ${table[mask][at] + dist(at, to)}`, 'down', 'chosen'),
  ]
}

function mask(): StageNode[] {
  return range(N).map((k) => {
    const bit = N - 1 - k
    const on = has(DATA.mask, bit)
    return tagged(node(`点 ${bit}`, Number(on), on ? '走过了，这一位是 1。' : '还没去，这一位是 0。'), `点 ${bit}：${Number(on)}`, 'down', on ? 'chosen' : undefined)
  })
}

function loop(): StageNode[] {
  const open = tour()
  const closed = tour(true)
  const last = closed.route.at(-1)!
  return [
    tagged(node('开环', open.total, '走完最后一个点就停。', [`min dp[${binary(15)}][i] = ${open.total}`]), `开环 ${open.total}`, 'down', 'chosen'),
    tagged(node('闭环', closed.total, '每个终点都要先加上回家的路，再比大小。', [`min(dp[${binary(15)}][i] + dist(i,0)) = ${closed.total}`], [from(2, `回程 ${dist(last, 0)}`)]), `闭环 ${closed.total}`, 'down', 'chosen'),
    tagged(node('回到起点', dist(last, 0), `从点 ${last} 回到点 0。`), `+ dist(${last},0)`, 'up', 'accent'),
  ]
}

export const NODES = { top, state, move, mask, loop }
