import { expect, it } from 'vitest'
import { cardFormulas, from, node, nodeLabel } from './nodeKit.ts'

it('the card drops formulas that only restate the value or a source', () => {
  expect(cardFormulas(node('f[1][0]', 0, '', ['f[1][0] = f[0][0] = 0'], [from(0, '不取：f[0][0] = 0')]))).toEqual([])
  expect(cardFormulas(node('(2,2)', 0, '', ['f[2][2] = 0']))).toEqual([])
  expect(cardFormulas(node('自己另起一段', 13, '', ['a[i] = 13'], [from(0, 'a[i] = 13')]))).toEqual([])
})

it('the card keeps formulas that calculate something or name an unseen piece', () => {
  const kept = [
    node('f[2][2]', 20, '', ['f[2][2] = a[2][2] + max(f[3][2], f[3][3])', '= 5 + max(15, 9) = 20'], [from(0, '正下方：15')]),
    node('余 6 件一包', 6, '', ['13 − 1 − 2 − 4 = 6'], [from(0, '从 13 件里拿出 6 件')]),
    node('a2[4]', 3, '', ['a2[4] = a[0]'], [from(0, '第 0 堆')]),
    node('f[4]', 7, '', ['f[4] = g[2] = 7'], [from(0, '上一行：7')]),
  ]
  for (const one of kept) expect(cardFormulas(one)).toEqual(one.formulas)
})

it('a label is the name with its value', () => {
  expect(nodeLabel(node('f[1][3]', 4, ''))).toBe('f[1][3] = 4')
  expect(nodeLabel(node('背包', undefined, ''))).toBe('背包')
})
