import { describe, expect, it } from 'vitest'
import { solveLis } from '../../../algorithms/lis/index.ts'
import { solveStoneMerge } from '../../../algorithms/stone-merge/index.ts'
import { buildRootedTree, solveTreeIndependentSet } from '../../../algorithms/tree-dp/index.ts'
import { Color } from 'three'
import type { SceneFactory, StageContext, StageTheme } from '../kit.ts'
import type { HeroProps } from '../stageTypes.ts'
import { backPath, bugRows, cornerValues, DATA, DIAGRAM_NODES, matches, rising, sizes, squareTable, triangle, underFire } from './diagramNodes.ts'
import type { DiagramId } from './diagramNodes.ts'

const cards = (id: DiagramId) => DIAGRAM_NODES[id]()
const tags = (id: DiagramId) => cards(id).map((node) => node.tag?.text)

/** 圖說裡寫死的數字，必須等於圖上的數字。 */
describe('diagram data', () => {
  it('01 背包：逆推只装一次，正推每次都再加 3', () => {
    expect(bugRows()).toEqual({ reverse: [0, 3, 3, 3], forward: [0, 3, 6, 9] })
    expect(DATA.setup.items.reduce((sum, { w }) => sum + w, 0)).toBeGreaterThan(DATA.setup.capacity)
  })

  it('LCS：配對不交叉、字母相同，回溯摘出 BCB', () => {
    const pairs = matches(DATA.pair)
    expect(pairs).toHaveLength(4)
    pairs.forEach(({ a, b }, k) => {
      expect(DATA.pair.first[a]).toBe(DATA.pair.second[b])
      if (k > 0) expect(a > pairs[k - 1].a && b > pairs[k - 1].b).toBe(true)
    })
    const picked = backPath().filter((cell) => cell.matched).map((cell) => DATA.back.first[cell.row - 1]).toReversed().join('')
    expect(picked).toBe('BCB')
    // 拆成單格的一步一步：每步只退一格。
    backPath().slice(1).forEach((cell, i) => {
      const before = backPath()[i]
      expect([before.row - cell.row, before.column - cell.column]).toEqual(before.matched ? [1, 1] : before.row === cell.row ? [0, 1] : [1, 0])
    })
    expect(rising().indices.map((i) => DATA.permutation[i])).toEqual([2, 4, 5])
    expect(solveLis(DATA.permutation).length).toBe(3)
  })

  it('石子：6 與 5 併成 11，整段 13 + 9 + 22 = 44，三角表十格', () => {
    expect(tags('c/setup').at(-1)).toBe('6+5=11')
    expect(solveStoneMerge(DATA.piles.values).costs[0][3]).toBe(44)
    expect(cards('c/split').at(-1)!.formulas.at(-1)).toBe('= 13 + 9 + 22 = 44')
    expect(triangle()).toHaveLength(10)
  })

  it('網格：最大正方形全是 1；示範格真的有短板；兩條路都落在反對角線上', () => {
    const { side, area, bottomRight } = squareTable()
    expect([side, area]).toEqual([3, 9])
    for (let r = 0; r < side; r++) for (let c = 0; c < side; c++) expect(DATA.square[bottomRight!.row - r][bottomRight!.column - c]).toBe(1)
    const [diagonal, up, left, own] = cornerValues()
    expect(new Set([diagonal, up, left]).size).toBeGreaterThan(1)
    expect(own).toBe(Math.min(diagonal, up, left) + 1)
    for (const route of DATA.walk.routes) {
      route.forEach(([x, y], k) => expect(x + y).toBe(k))
      expect(route.at(-1)).toEqual([3, 3])
    }
  })

  it('樹：子樹大小、後序次序、獨立集與點覆蓋互補', () => {
    expect(sizes(DATA.passes.parent)).toEqual([7, 3, 3, 1, 1, 1, 1])
    const { parent, turn } = DATA.order
    parent.forEach((up, id) => up >= 0 && expect(turn.indexOf(id)).toBeLessThan(turn.indexOf(up)))
    const { parent: tree, independent, cover } = DATA.contrast
    const best = solveTreeIndependentSet(buildRootedTree(tree, tree.map(() => 1)))
    expect(best.ans).toBe(independent.length)
    expect([...independent, ...cover].toSorted()).toEqual([0, 1, 2, 3])
    tree.forEach((up, id) => {
      if (up < 0) return
      const picked = (set: readonly number[]) => [up, id].filter((node) => set.includes(node)).length
      expect(picked(independent)).toBeLessThan(2)
      expect(picked(cover)).toBeGreaterThan(0)
    })
  })

  it('棋盤：101 壓成 5；一行合法一行衝突；新行避開射程', () => {
    expect(DATA.row).toBe(5)
    const { above, row } = DATA.check
    expect(above & (above << 1)).toBe(0)
    expect(row & (row << 1)).toBe(0)
    expect(above & row).not.toBe(0)
    expect(row & (above << 1)).not.toBe(0)
    DATA.cannon[2].forEach((bit, c) => bit === 1 && expect(underFire(c)).toBe(false))
    for (const line of DATA.cannon) line.forEach((bit, c) => bit === 1 && expect(line[c + 1] || line[c + 2]).toBeFalsy())
    // 同一列上下兩行內不會有兩門炮。
    for (let c = 0; c < 6; c++) expect(DATA.cannon.filter((line) => line[c] === 1).length).toBeLessThan(2)
  })
})

describe('diagram scenes', () => {
  const context = { reduced: () => true, idle: () => false } as StageContext
  const theme = new Proxy({ dark: false } as StageTheme, { get: (own, key) => (key === 'dark' ? own.dark : new Color(0x888888)) })
  const families = {
    a: () => import('./scenesA.ts'), b: () => import('./scenesB.ts'), c: () => import('./scenesC.ts'), d: () => import('./scenesD.ts'),
    e: () => import('./scenesE.ts'), f: () => import('./scenesF.ts'), g: () => import('./scenesG.ts'),
  }

  it.each(Object.keys(DIAGRAM_NODES) as DiagramId[])('%s: every card has its own piece, inside the picture', async (id) => {
    const { SCENES } = await families[id[0] as keyof typeof families]()
    const scene = (SCENES as Partial<Record<DiagramId, SceneFactory<HeroProps>>>)[id]!(context)
    scene.paint(theme)
    for (const [width, height] of [[752, 376], [334, 222]]) {
      scene.resize(width, height)
      scene.update({ selected: null, replay: 0 })
      scene.tick(0.016)
      cards(id).forEach((node, piece) => {
        const at = scene.spot!(piece)
        expect(at.seen, `${node.name} 看得見`).toBe(true)
        expect(Math.abs(at.x), node.name).toBeLessThan(1)
        expect(Math.abs(at.y), node.name).toBeLessThan(1)
      })
      expect(() => scene.spot!(cards(id).length)).toThrow()
    }
    scene.dispose()
  })
})
