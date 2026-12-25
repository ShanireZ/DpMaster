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
import { buildTree, inOutDecompose } from './rerootSolver'
import './reroot-demo.css'

interface Params {
  parents: readonly number[]
  /** 要拆開看的點。 */
  picked: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '里外都有', value: { parents: shapeOf('lopsided'), picked: 1 } },
  { name: '叶子，全在外面', value: { parents: shapeOf('lopsided'), picked: 5 } },
  { name: '根，全在里面', value: { parents: shapeOf('lopsided'), picked: 0 } },
  { name: '链的中间', value: { parents: shapeOf('chain'), picked: 2 } },
]

/** 固定根不動，點一個節點，把它的距離和拆成子樹內與子樹外。 */
export default function RerootInOutDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const { parents, picked } = params
  const { tree, result, stage, within } = useMemo(() => {
    const tree = buildTree(parents.length, edgesOf(parents))
    const result = inOutDecompose(tree)
    const within = parents.map((_, id) => {
      for (let at = id; at >= 0; at = parents[at]) if (at === picked) return true
      return false
    })
    const stage = hangStage(tree, {
      state: (id) => (id === picked ? 'current' : within[id] ? 'source' : 'settled'),
      lines: (id) => (id === picked ? [`内 ${result.down[id]}`, `外 ${result.up[id]}`] : [within[id] ? '内' : '外']),
      edge: (parent, child) => (child === picked ? { flow: [parent, child], chosen: true } : within[child] ? { flow: [child, parent] } : {}),
    })
    return { tree, result, stage, within }
  }, [parents, picked])
  const { down, up, dist, sz, n } = result
  const above = parents[picked]

  return (
    <DemoConsole
      label="内外两段推演"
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
          <RangeField label="拆开哪个点" value={picked + 1} min={1} max={parents.length} onChange={(id) => setParams({ parents, picked: id - 1 })} />
        </>
      )}
    >
      <HangingTree
        tree={tree}
        stage={stage}
        levels={Math.max(...tree.depth)}
        picked={picked}
        onPick={(id) => setParams({ parents, picked: id })}
        label="点节点，把它的距离和拆成子树内与子树外两部分"
        legend={<StageLegend current="要拆开的点" source="子树内 down" chosen="从父亲传来 up" settled="子树外" />}
        table={{
          caption: '每个点的距离和，拆成内外两段',
          head: ['节点', '在子树', '内 down', '外 up', '距离和'],
          rows: parents.map((_, id) => [id + 1, within[id] ? '内' : '外', down[id], up[id], dist[id]]),
        }}
      />
      <p className="demo-console__result">
        节点 {picked + 1} 的距离和 = 内 {down[picked]} + 外 {up[picked]} = <b className="ok">{dist[picked]}</b>
      </p>
      <p className="demo-console__result">
        {above < 0
          ? '它是根，没有子树外，up = 0，换根从这里开始。'
          : <>父亲的距离和 {dist[above]}，扣掉朝自己这边的 {down[picked]} + {sz[picked]}，剩下 {dist[above] - down[picked] - sz[picked]}；外面 {n - sz[picked]} 个点再各远一步，up = <b className="ok">{up[picked]}</b>。</>}
      </p>
    </DemoConsole>
  )
}
