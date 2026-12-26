import { useMemo, useState } from 'react'
import { StageLegend } from '../../stage/StageLegend.tsx'
import { hangStage } from '../../stage/treeModel.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { RangeField } from '../console/fields.tsx'
import { between } from '../console/random.ts'
import { ShapeField } from '../console/ShapeField.tsx'
import { HangingTree } from './HangingTree.tsx'
import { edgesOf, randomShape, SHAPES, shapeOf } from './hangingTrees.ts'
import { buildTree, eccentricity } from './rerootSolver'
import './reroot-demo.css'

interface Params {
  parents: readonly number[]
  /** 從哪個點把樹拎起來。 */
  picked: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '从端点拎起来', value: { parents: shapeOf('branch'), picked: 0 } },
  { name: '从中心拎起来', value: { parents: shapeOf('branch'), picked: 2 } },
  { name: '星形的一角', value: { parents: shapeOf('star'), picked: 3 } },
  { name: '链的一头', value: { parents: shapeOf('chain'), picked: 5 } },
]

/** 從選中的點把樹拎起來，垂下來有幾層，偏心距就是幾。 */
export default function RerootEccDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const { parents, picked } = params
  const { tree, result, stage } = useMemo(() => {
    const result = eccentricity(buildTree(parents.length, edgesOf(parents)))
    const tree = buildTree(parents.length, edgesOf(parents), picked)
    const farthest = tree.depth.indexOf(Math.max(...tree.depth))
    const path = new Set<number>()
    for (let at = farthest; at >= 0; at = tree.parent[at]) path.add(at)
    const stage = hangStage(tree, {
      state: (id) => (id === picked ? 'current' : result.ecc[id] === result.radius ? 'chosen' : id === farthest ? 'source' : 'settled'),
      lines: (id) => [`e=${result.ecc[id]}`],
      edge: (parent, child) => (path.has(child) ? { flow: [parent, child] } : {}),
    })
    return { tree, result, stage }
  }, [parents, picked])
  const { down1, up, ecc, radius, diameter } = result
  const isCenter = ecc[picked] === radius

  return (
    <DemoConsole
      label="偏心距推演"
      value={params}
      onChange={setParams}
      examples={EXAMPLES}
      random={() => {
        const shape = randomShape()
        return { parents: shape, picked: between(0, shape.length - 1) }
      }}
      panel={(
        <>
          <ShapeField
            shapes={SHAPES}
            value={SHAPES.find((shape) => shape.parents.join() === parents.join())?.id ?? null}
            onChange={(shape) => setParams({ parents: shape.parents, picked: Math.min(picked, shape.parents.length - 1) })}
          />
          <RangeField label="从哪个点拎起来" value={picked + 1} min={1} max={parents.length} onChange={(id) => setParams({ parents, picked: id - 1 })} />
        </>
      )}
    >
      <HangingTree
        tree={tree}
        stage={stage}
        levels={diameter}
        picked={picked}
        onPick={(id) => setParams({ parents, picked: id })}
        label="点节点把树从它拎起来，看最远的点有多远"
        legend={<StageLegend current="拎起来的点" source="最远的一支" chosen="中心" settled="其它点" />}
        table={{
          caption: '固定根为节点 1 时，每个点向下与向上的最长链',
          head: ['节点', '向下 down', '向上 up', '偏心距 e'],
          rows: parents.map((_, id) => [id + 1, down1[id], up[id], ecc[id]]),
        }}
      />
      <p className="demo-console__result">
        {isCenter
          ? <>从节点 {picked + 1} 拎起来，树垂 <b className="ok">{ecc[picked]}</b> 层，已经最少，它就是中心。</>
          : <>从节点 {picked + 1} 拎起来，树垂 <b className="bad">{ecc[picked]}</b> 层；从中心拎起来只垂 <b className="ok">{radius}</b> 层。</>}
      </p>
      <p className="demo-console__result">
        以节点 1 为固定根，向下最长 {down1[picked]}、向上最长 {up[picked]}，取大的：e = max({down1[picked]}, {up[picked]}) = <b>{ecc[picked]}</b>。直径是最大的偏心距 {diameter}。
      </p>
    </DemoConsole>
  )
}
