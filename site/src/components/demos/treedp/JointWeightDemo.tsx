import { useMemo, useState } from 'react'
import { StageLegend } from '../../stage/StageLegend.tsx'
import { rootedStage } from '../../stage/treeModel.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { TreeFigure } from './TreeFigure.tsx'
import { WeightPanel } from './WeightPanel.tsx'
import { buildTree, layoutTree, solveJointWeight } from './treedpSolver'
import { JOINT_EXAMPLES, randomTree } from './treeParams.ts'
import type { WeightedTree } from './treeParams.ts'

/** 點一個中間點：它的鄰居兩兩配對，就是以它為中點的全部點對。 */
export default function JointWeightDemo() {
  const [params, setParams] = useState(JOINT_EXAMPLES[0].value)
  const [middle, setMiddle] = useState(0)
  const { parents, weights } = params
  const { tree, layout, result } = useMemo(() => {
    const tree = buildTree([...parents], weights)
    return { tree, layout: layoutTree(tree), result: solveJointWeight(tree) }
  }, [parents, weights])
  const near = result.neighbors[middle]
  const pairs = useMemo(() => near.flatMap((a, i) => near.slice(i + 1).map((b) => [a, b] as const)), [near])
  const stage = useMemo(() => ({
    ...rootedStage(tree, layout, {
      state: (id) => (id === middle ? 'current' : near.includes(id) ? 'source' : 'settled'),
      lines: (id) => [`w=${weights[id]}`],
      edge: (parent, child) => (child === middle ? { flow: [parent, child] } : parent === middle ? { flow: [child, parent] } : {}),
    }),
    // 字磚只擺得下幾塊；其餘的在下方算式與資料表裡。
    ...(pairs.length > 0 && pairs.length <= 6 ? { order: pairs.map(([a, b]) => ({ text: `${a + 1},${b + 1}`, face: String(weights[a] * weights[b]), on: true })) } : {}),
  }), [tree, layout, near, pairs, middle, weights])
  const change = (next: WeightedTree) => {
    setMiddle((id) => Math.min(id, next.parents.length - 1))
    setParams(next)
  }
  const values = near.map((id) => weights[id])
  const total = values.reduce((sum, value) => sum + value, 0)
  const squares = values.reduce((sum, value) => sum + value * value, 0)

  return (
    <DemoConsole
      label="联合权值推演"
      value={params}
      onChange={change}
      examples={JOINT_EXAMPLES}
      random={() => randomTree(9)}
      panel={<WeightPanel label="每个点的权，选一行当中间点" column="权" most={15} value={params} selected={middle} onSelect={(id) => { if (id !== null) setMiddle(id) }} onChange={change} />}
    >
      <TreeFigure
        stage={stage}
        layout={layout}
        selected={middle}
        step={middle}
        onPick={setMiddle}
        label="点节点当中间点，看它的邻居配成哪些点对"
        legend={<StageLegend current="中间点" source="它的邻居" chosen={pairs.length > 0 && pairs.length <= 6 ? '两两相乘' : null} settled="其它点" />}
        table={{
          caption: '每个点当中间点时的贡献（有序对，正反各算一次）',
          head: ['中间点', '邻居', '乘积和', '最大乘积'],
          rows: result.neighbors.map((ids, id) => [id + 1, ids.map((other) => other + 1).join('、'), result.midSum[id], result.midMax[id]]),
        }}
      />
      <p className="demo-console__result">
        {pairs.length === 0
          ? <>节点 {middle + 1} 只有一个邻居，凑不出点对，贡献 <b className="bad">0</b>。</>
          : <>节点 {middle + 1} 当中间点：({values.join(' + ')})² − ({values.map((value) => `${value}²`).join(' + ')}) = {total * total} − {squares} = <b className="ok">{result.midSum[middle]}</b></>}
      </p>
      <p className="demo-console__result">
        所有中间点加起来，总和 <b>{result.totalSum}</b>，最大的一对 <b>{result.globalMax}</b>。
      </p>
    </DemoConsole>
  )
}
