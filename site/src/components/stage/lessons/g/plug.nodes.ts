import { solvePlugLoops } from '../../../../algorithms/bitmask-plug/index.ts'
import { from, node, range, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  rows: 4,
  cols: 4,
  /** 頁首停在第幾格、插圖停在第幾格。 */
  top: 9,
  contour: 6,
  brackets: [1, 0, 2, 0, 1, 2],
}
export const solve = () => solvePlugLoops(range(DATA.rows).map(() => range(DATA.cols).map(() => 1)))
export const sign = (plug: number) => ['·', '(', ')'][plug]
/** 輪廓線上有插頭的位置。 */
export const plugsAt = (index: number) => solve().steps[index].contour.flatMap((plug, k) => (plug === 0 ? [] : [{ plug, k }]))
/** 每個右括號配到哪個左括號。 */
export function pairs(line: readonly number[]): [number, number][] {
  const open: number[] = []
  return line.flatMap((plug, i): [number, number][] => {
    if (plug === 1) open.push(i)
    return plug === 2 ? [[open.pop()!, i]] : []
  })
}
const mateOf = (line: readonly number[], k: number) => pairs(line).find((pair) => pair.includes(k))!.find((other) => other !== k)!

function top(): StageNode[] {
  const { steps, count } = solve()
  const { row, col, contour } = steps[DATA.top]
  const plugs = plugsAt(DATA.top)
  return [
    node('正在处理的格子', `${row + 1} 行 ${col + 1} 列`, '看它左边和上边有没有线头，决定这一格怎么接。'),
    node('铺好的线', `${DATA.top + 1} 格`, `轮廓线上方已经定下来了。整张 4×4 一共有 ${count} 种铺法，这是其中一种。`, [], [from(0, '一格一格推过来')]),
    node('轮廓线', contour.map(sign).join(' '), `已处理和未处理的分界，一共 ${contour.length} 个位置。`, [], plugs.map((_, i) => from(3 + i, `插头 ${sign(plugs[i].plug)}`, false))),
    ...plugs.map(({ plug, k }) => node(`插头 ${sign(plug)}`, `第 ${k + 1} 位`, plug === 1 ? '左括号：线的一头。' : '右括号：线的另一头。', [], [from(3 + plugs.findIndex((other) => other.k === mateOf(contour, k)), '和它是同一条线', false)])),
  ]
}

function contour(): StageNode[] {
  const { row, col, contour: line } = solve().steps[DATA.contour]
  const plugs = plugsAt(DATA.contour)
  return [
    tagged(node('已决区', `${DATA.contour + 1} 格`, '线怎么走已经定了。', [`处理到第 ${row + 1} 行第 ${col + 1} 列`]), '已决区', 'up', 'chosen'),
    tagged(node('未决区', `${DATA.rows * DATA.cols - DATA.contour - 1} 格`, '还没处理，只看得见伸过来的线头。'), '未决区', 'down'),
    tagged(node('轮廓线', `${line.length} 条边`, '有 m 列，就有 m + 1 条边。', [`${line.map(sign).join(' ')}`]), '轮廓线', 'right', 'accent'),
    ...plugs.map(({ plug, k }, i) => {
      const base = node('插头', sign(plug), '一段线从这条边探出头。', [], [from(3 + plugs.findIndex((other) => other.k === mateOf(line, k)), '同一条线的另一头', false)])
      return i === 0 ? tagged(base, '插头', 'left', 'source') : base
    }),
  ]
}

function brackets(): StageNode[] {
  const { brackets: line } = DATA
  return [
    ...line.map((plug, i) => tagged(node(`第 ${i + 1} 位`, `${plug} ${sign(plug)}`, plug === 0 ? '这条边没有插头。' : `和第 ${mateOf(line, i) + 1} 位是同一条线的两头。`, [], plug === 0 ? [] : [from(mateOf(line, i), sign(3 - plug), false)]), plug === 0 ? '0' : `${plug} ${sign(plug)}`, 'down', plug === 1 ? 'source' : plug === 2 ? 'chosen' : undefined)),
    ...pairs(line).map(([a, b]) => node('配成一对', `第 ${a + 1} 位和第 ${b + 1} 位`, '这两个线头在上方连着。', [], [from(a, '(', false), from(b, ')', false)])),
  ]
}

export const NODES = { top, contour, brackets }
