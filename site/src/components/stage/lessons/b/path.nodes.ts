import { solveGridPathCount, solveTrianglePath } from '../../../../algorithms/grid-path/index.ts'
import { from, node, range, sum, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  /** 頁首的四層塔；文章裡用圖說的三層塔。 */
  tower: [[3], [6, 5], [3, 8, 2], [4, 1, 7, 5]],
  triangle: [[3], [6, 5], [3, 8, 2]],
  /** 圖說的網格：3×3，正中央是障礙。 */
  size: 3,
  blocked: { r: 1, c: 1 },
}

/** 第 r 行第 c 列在一維編號裡的位置。 */
export const at = (r: number, c: number) => (r * (r + 1)) / 2 + c
export const sums = (tower = DATA.tower) => solveTrianglePath(tower).table
/** 從塔頂沿較大的來源一路走到底的列號。 */
export function route(tower = DATA.tower): number[] {
  const f = sums(tower)
  const cols = [0]
  for (let r = 1; r < tower.length; r++) {
    const c = cols[r - 1]
    cols.push(f[r][c] >= f[r][c + 1] ? c : c + 1)
  }
  return cols
}

export const counts = (blocked = true) => solveGridPathCount(DATA.size, DATA.size, new Set(blocked ? [`${DATA.blocked.r + 1},${DATA.blocked.c + 1}`] : []))

function top(): StageNode[] {
  const { tower } = DATA
  const f = sums()
  return tower.flatMap((row, r) => row.map((value, c) => {
    const name = `f[${r + 1}][${c + 1}]`
    if (r === tower.length - 1) return node(name, f[r][c], '塔底没有下一步，就是自己的数字。', [`${name} = a[${r + 1}][${c + 1}] = ${value}`])
    const [down, right] = [f[r + 1][c], f[r + 1][c + 1]]
    return node(name, f[r][c], '从这一格走到塔底的最大和：自己的数字，加上下面两格里较大的一个。', [
      `${name} = a[${r + 1}][${c + 1}] + max(f[${r + 2}][${c + 1}], f[${r + 2}][${c + 2}])`,
      `= ${value} + max(${down}, ${right}) = ${f[r][c]}`,
    ], [from(at(r + 1, c), `正下方：${down}`, down >= right), from(at(r + 1, c + 1), `右下方：${right}`, right > down)])
  }))
}

function setup(): StageNode[] {
  const { triangle } = DATA
  const cols = route(triangle)
  const walk = cols.map((c, r) => triangle[r][c])
  return [
    ...triangle.flatMap((row, r) => row.map((value, c) => {
      const on = cols[r] === c
      return tagged(node(`第 ${r + 1} 行第 ${c + 1} 列`, value, on ? '高亮的路踩过这一格。' : '这条路没有经过它。', [],
        r === 0 ? [] : [...(c < r ? [from(at(r - 1, c), '从正上方走下来', on && cols[r - 1] === c)] : []), ...(c > 0 ? [from(at(r - 1, c - 1), '从左上方走下来', on && cols[r - 1] === c - 1)] : [])]), String(value), 'on', on ? 'chosen' : undefined)
    })),
    tagged(node('这条路的总和', sum(walk), '把沿途踩过的数字加起来。', [`${walk.join(' + ')} = ${sum(walk)}`], cols.map((c, r) => from(at(r, c), `第 ${r + 1} 行踩到 ${triangle[r][c]}`))), `${walk.join('+')} = ${sum(walk)}`, 'up', 'accent'),
  ]
}

function decision(): StageNode[] {
  return [
    tagged(node('f[i][j]', undefined, '从这一格走到塔底的最大和。', ['f[i][j] = a[i][j] + max(f[i+1][j], f[i+1][j+1])'], [from(2, '走到正下方，它更大'), from(3, '走到右下方，它较小', false), from(1, '加上自己的数字')]), 'f[i][j]', 'left', 'accent'),
    tagged(node('a[i][j]', undefined, '这一格自己的数字，不管往哪走都要加上。'), '+ a[i][j]', 'up'),
    tagged(node('f[i+1][j]', undefined, '正下方那一格，已经算好了。'), '正下方 f[i+1][j]', 'down', 'chosen'),
    tagged(node('f[i+1][j+1]', undefined, '右下方那一格，也已经算好了。'), '右下方 f[i+1][j+1]', 'down', 'source'),
  ]
}

function grid(): StageNode[] {
  const { size, blocked } = DATA
  const { table } = counts()
  const open = counts(false).count
  const id = (r: number, c: number) => r * size + c
  return [
    ...range(size).flatMap((r) => range(size).map((c) => {
      const value = table[r][c]
      const name = `(${r + 1},${c + 1})`
      if (r === blocked.r && c === blocked.c) return tagged(node(name, 0, '障碍：没有路能走到这里，路数是 0，也不会往外传。', ['f[2][2] = 0']), '0', 'on', 'invalid')
      if (r === 0 && c === 0) return tagged(node(name, 1, '起点站着不动，也算一条路。', ['f[1][1] = 1']), '1', 'on')
      const ways = [...(r > 0 ? [{ i: id(r - 1, c), value: table[r - 1][c], from: '上方', note: `上方：${table[r - 1][c]} 条` }] : []), ...(c > 0 ? [{ i: id(r, c - 1), value: table[r][c - 1], from: '左方', note: `左方：${table[r][c - 1]} 条` }] : [])]
      return tagged(node(name, value, '走到这里的路数，等于上方与左方的路数之和，网格外算 0。', [
        `f[${r + 1}][${c + 1}] = ${ways.map((way) => way.from).join(' + ')}`,
        `= ${ways.map((way) => way.value).join(' + ')} = ${value}`,
      ], ways.map((way) => from(way.i, way.note, way.value > 0))), String(value), 'on', r === size - 1 && c === size - 1 ? 'chosen' : undefined)
    })),
    tagged(node('没有障碍时', open, '铜圈的高度是无障碍的路数。中间一堵，穿过中心的路全断了。', [`${open} − ${open - table[size - 1][size - 1]} = ${table[size - 1][size - 1]}`]), `无障碍 ${open}`, 'right', 'accent'),
  ]
}

export const NODES = { top, setup, decision, grid }
