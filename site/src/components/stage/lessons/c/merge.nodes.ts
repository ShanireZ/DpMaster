import { solveMerge248, solveTakeEnds } from '../../../../algorithms/interval-merge/index.ts'
import { from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  tower: [1, 1, 2, 2, 2],
  row: [3, 9, 1, 2],
  small: [1, 2, 2],
}

export interface Piece { l: number; r: number; value: number; level: number; from: [number, number] | null }
/** 把整排一路併到底：先列原來的數，再列每一次合併。 */
export function tower(): Piece[] {
  const { table } = solveMerge248(DATA.tower)
  const out: Piece[] = DATA.tower.map((value, i) => ({ l: i, r: i, value, level: 0, from: null }))
  const build = (l: number, r: number): number => {
    if (l === r) return l
    for (let k = l; k < r; k++) {
      if (table[l][k] > 0 && table[l][k] === table[k + 1][r]) {
        const pair: [number, number] = [build(l, k), build(k + 1, r)]
        out.push({ l, r, value: table[l][r], level: Math.max(out[pair[0]].level, out[pair[1]].level) + 1, from: pair })
        return out.length - 1
      }
    }
    throw new Error('这一排合不到底')
  }
  build(0, DATA.tower.length - 1)
  return out
}

function top(): StageNode[] {
  const pieces = tower()
  return pieces.map(({ l, r, value, from: pair }) => (pair
    ? node(`第 ${l + 1} 到第 ${r + 1} 个`, value, `左右两段都合成了 ${value - 1}，再并一次变成 ${value}。`, [`${value - 1} + 1 = ${value}`], pair.map((id, k) => from(id, k === 0 ? `左段是 ${pieces[id].value}` : `右段是 ${pieces[id].value}`)))
    : node(`第 ${l + 1} 个数`, value, '原来的数。相邻又相等，才能并。')))
}

function ends(): StageNode[] {
  const { row } = DATA
  const last = row.length - 1
  return [
    ...row.map((value, i) => tagged(node(`a[${i + 1}]`, value, i === 0 || i === last ? '在两端，这一回合可以拿。' : '在中间，要等外面的先被拿走。'), String(value), 'up', i === 0 || i === last ? 'chosen' : undefined)),
    tagged(node('取左端', row[0], '拿走最左边的，剩下的区间左边缩一格。', [`剩下 [2, ${last + 1}]`], [from(0, `a[1] = ${row[0]}`)]), '取左端', 'up', 'accent'),
    tagged(node('取右端', row[last], '拿走最右边的，剩下的区间右边缩一格。', [`剩下 [1, ${last}]`], [from(last, `a[${last + 1}] = ${row[last]}`)]), '取右端', 'up', 'accent'),
  ]
}

const minus = (value: number) => (value < 0 ? `(${value})` : String(value))
export function choice() {
  const { table } = solveTakeEnds(DATA.row)
  const last = DATA.row.length - 1
  const rest = [table[1][last], table[0][last - 1]]
  return { last, rest, net: [DATA.row[0] - rest[0], DATA.row[last] - rest[1]], best: table[0][last] }
}
function shrink(): StageNode[] {
  const { last, rest, net, best } = choice()
  const { row } = DATA
  const name = [`dp[2][${last + 1}]`, `dp[1][${last}]`]
  const own = [row[0], row[last]]
  const side = ['取左端', '取右端']
  return [
    ...rest.map((value, k) => tagged(node(`${name[k]}：对手的净胜`, value, '剩下的这段轮到对手先拿，对手能比你多拿这么多。'), `对手 ${value}`, 'on')),
    ...net.map((value, k) => tagged(node(side[k], value, '拿到的数，减去对手接下来的净胜。', [`${own[k]} − ${minus(rest[k])} = ${value}`], [from(k, `对手净胜 ${rest[k]}`)]), `${own[k]} − ${minus(rest[k])} = ${value}`, 'up', value === best ? 'chosen' : undefined)),
    tagged(node(`dp[1][${last + 1}]`, best, '两种拿法，选净胜较大的。', [`max(${net.join(', ')}) = ${best}`], net.map((value, k) => from(2 + k, `${side[k]}：${value}`, value === best))), `取大：${best}`, 'down', 'accent'),
  ]
}

function pair(): StageNode[] {
  const [a, b, c] = DATA.small
  return [
    tagged(node('第 1 个数', a, '和旁边的 2 不相等，先不动。'), String(a), 'on'),
    tagged(node('第 2 个数', b, '和右边的相等，可以并。'), String(b), 'on', 'chosen'),
    tagged(node('第 3 个数', c, '和左边的相等，可以并。'), String(c), 'on', 'chosen'),
    tagged(node('留下来的 1', a, '原样留着。', [], [from(0, '没有动过')]), String(a), 'on'),
    tagged(node('并出来的数', b + 1, '两个相等的数并成一个，数值加 1。', [`${b} + 1 = ${b + 1}`], [from(1, `左边的 ${b}`), from(2, `右边的 ${c}`)]), String(b + 1), 'on', 'accent'),
    tagged(node('并不了', undefined, '不相等的两个数不能并。要先把两边各自合成同一个数。', [], [from(3, String(a)), from(4, String(b + 1))]), `${a} ≠ ${b + 1}，并不了`, 'down', 'invalid'),
  ]
}

export const NODES = { top, ends, shrink, pair }
