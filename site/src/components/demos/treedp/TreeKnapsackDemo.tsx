import { useMemo, useState } from 'react'
import { traceTreeKnapsack } from '../../../algorithms/tree-dp/index.ts'
import { StageLegend } from '../../stage/StageLegend.tsx'
import { rootedStage } from '../../stage/treeModel.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { NumberTable, RangeField } from '../console/fields.tsx'
import { between } from '../console/random.ts'
import { ShapeField } from '../console/ShapeField.tsx'
import { TreeFigure } from './TreeFigure.tsx'
import { buildTree, layoutTree, solveTreeKnapsack } from './treedpSolver'
import { APPLE_EXAMPLES, randomTree, shapeId, SHAPES } from './treeParams.ts'
import type { AppleTree } from './treeParams.ts'

/** 每個節點一張小揹包表：點哪個節點，樹下就擺出它的表。 */
export default function TreeKnapsackDemo() {
  const [params, setParams] = useState(APPLE_EXAMPLES[0].value)
  const [picked, setPicked] = useState(0)
  const { parents, apples, keep } = params
  const change = (next: AppleTree) => {
    setPicked((id) => Math.min(id, next.parents.length - 1))
    setParams(next)
  }

  const { tree, layout, result, rows, share, kept } = useMemo(() => {
    const tree = buildTree([...parents], parents.map(() => 0))
    const result = solveTreeKnapsack(tree, apples, keep)
    // 子樹裡沒有那麼多條枝的格子不存在。
    const rows = result.dp.map((row, id) => row.slice(0, result.sizeEdges[id] + 1))
    return { tree, layout: layoutTree(tree), result, rows, ...traceTreeKnapsack(tree, apples, result, keep) }
  }, [parents, apples, keep])
  const cells = rows[picked]
  const stage = useMemo(() => ({
    ...rootedStage(tree, layout, {
      state: (id) => (id === picked ? 'current' : kept.has(id) || id === tree.root ? 'chosen' : 'settled'),
      lines: (id) => [`${result.sizeEdges[id]} 条枝`],
      edge: (_, child) => ({ chosen: kept.has(child), tag: String(apples[child]) }),
    }),
    order: Array.from({ length: keep + 1 }, (_, j) => ({ text: `j=${j}`, face: j < cells.length ? String(cells[j]) : '–', on: share[picked] === j })),
  }), [tree, layout, kept, result, picked, apples, keep, cells, share])

  const given = share[picked]
  return (
    <DemoConsole
      label="树上背包推演"
      value={params}
      onChange={change}
      examples={APPLE_EXAMPLES}
      random={() => {
        const { parents: shape, weights } = randomTree(9)
        return { parents: shape, apples: weights.map((count, i) => (i === 0 ? 0 : count)), keep: between(2, shape.length - 1) }
      }}
      panel={(
        <>
          <ShapeField
            shapes={SHAPES}
            value={shapeId(parents)}
            onChange={(shape) => change({ parents: shape.parents, apples: shape.parents.map((_, i) => apples[i] ?? 3), keep: Math.min(keep, shape.parents.length - 1) })}
          />
          <RangeField label="保留几条枝 Q" value={keep} min={1} max={parents.length - 1} onChange={(next) => change({ ...params, keep: next })} />
          <NumberTable
            label="每条枝上的苹果"
            unit="枝"
            names={parents.slice(1).map((parent, i) => `${parent + 1}–${i + 2}`)}
            columns={[{ key: 'w', label: '苹果', min: 1, max: 20 }]}
            rows={apples.slice(1).map((w) => ({ w }))}
            selected={picked === 0 ? null : picked - 1}
            onSelect={(row) => setPicked(row === null ? 0 : row + 1)}
            onChange={(rows) => change({ ...params, apples: [0, ...rows.map(({ w }) => w)] })}
          />
        </>
      )}
    >
      <TreeFigure
        stage={stage}
        layout={layout}
        selected={picked}
        onPick={setPicked}
        label="苹果树，点节点看它的小背包表"
        legend={<StageLegend current="正在看的节点" source={null} chosen="保留的枝" settled="剪掉的枝" />}
        table={{
          caption: '每个节点的小背包表 f[u][j]',
          head: ['节点', ...Array.from({ length: keep + 1 }, (_, j) => `j=${j}`)],
          rows: rows.map((row, id) => [id + 1, ...Array.from({ length: keep + 1 }, (_, j) => row[j] ?? '–')]),
        }}
      />
      <p className="demo-console__result">
        留 {keep} 条枝，最多 <b className="ok">{result.ans}</b> 个苹果：{[...kept].sort((a, b) => a - b).map((id) => `${parents[id] + 1}–${id + 1}`).join('、')}
      </p>
      <p className="demo-console__result">
        {given === null
          ? <>节点 {picked + 1} 的子树有 {result.sizeEdges[picked]} 条枝。通向它的枝被剪掉了，它的表没有用上。</>
          : picked === 0
            ? <>整棵树有 {result.sizeEdges[picked]} 条枝，留下 {given} 条，得到 f[1][{given}] = <b className="ok">{cells[given]}</b>。</>
            : <>节点 {picked + 1} 的子树有 {result.sizeEdges[picked]} 条枝。最优方案分给它 {given} 条，得到 f[{picked + 1}][{given}] = <b className="ok">{cells[given]}</b>；父亲还要先花 1 条接通它，再加 {apples[picked]} 个。</>}
      </p>
    </DemoConsole>
  )
}
