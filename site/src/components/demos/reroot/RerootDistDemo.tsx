import { useMemo, useState } from 'react'
import { StageLegend } from '../../stage/StageLegend.tsx'
import { hangStage } from '../../stage/treeModel.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { NumberTable } from '../console/fields.tsx'
import { between } from '../console/random.ts'
import { ShapeField } from '../console/ShapeField.tsx'
import { HangingTree } from './HangingTree.tsx'
import { edgesOf, randomPeople, randomShape, SHAPES, shapeOf } from './hangingTrees.ts'
import { buildTree, rerootDistSum } from './rerootSolver'
import './reroot-demo.css'

interface Params {
  parents: readonly number[]
  people: number[]
  /** 在哪個點集合。 */
  root: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '人都在一角', value: { parents: shapeOf('bushy'), people: [1, 3, 1, 2, 1, 6, 1], root: 0 } },
  { name: '每点都是 1 人', value: { parents: shapeOf('bushy'), people: [1, 1, 1, 1, 1, 1, 1], root: 0 } },
  { name: '链尾住得最多', value: { parents: shapeOf('chain'), people: [1, 1, 1, 1, 2, 6], root: 0 } },
  { name: '星形，中间没几人', value: { parents: shapeOf('star'), people: [1, 2, 2, 6, 2, 2], root: 3 } },
]

const fit = (people: readonly number[], count: number) => Array.from({ length: count }, (_, i) => people[i] ?? 1)

/** 點一個節點當集合點：樹從它拎起來，每條邊上的換根係數說明往哪邊挪更省。 */
export default function RerootDistDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const { parents, people, root } = params
  const pick = (id: number | null) => {
    if (id !== null) setParams({ ...params, root: id })
  }

  const { tree, result, stage, levels } = useMemo(() => {
    const trees = parents.map((_, id) => buildTree(parents.length, edgesOf(parents), id, people))
    const tree = trees[root]
    const result = rerootDistSum(tree, 'nodeWeighted')
    const { dist, bestNode, sz, totalW } = result
    const stage = hangStage(tree, {
      state: (id) => (id === root ? 'current' : dist[id] === dist[bestNode] ? 'chosen' : 'settled'),
      lines: (id) => [`${people[id]} 人`, `f=${dist[id]}`],
      edge: (parent, child) => (parent === root && totalW < 2 * sz[child] ? { flow: [parent, child], chosen: true } : {}),
    })
    return { tree, result, stage, levels: Math.max(...trees.map(({ depth }) => Math.max(...depth))) }
  }, [parents, people, root])
  const { dist, sz, totalW, best } = result
  const better = tree.children[root].find((child) => totalW < 2 * sz[child])

  return (
    <DemoConsole
      label="换根距离和推演"
      value={params}
      onChange={setParams}
      examples={EXAMPLES}
      random={() => {
        const shape = randomShape()
        return { parents: shape, people: randomPeople(shape.length), root: between(0, shape.length - 1) }
      }}
      panel={(
        <>
          <ShapeField
            shapes={SHAPES}
            value={SHAPES.find((shape) => shape.parents.join() === parents.join())?.id ?? null}
            onChange={(shape) => setParams({ parents: shape.parents, people: fit(people, shape.parents.length), root: Math.min(root, shape.parents.length - 1) })}
          />
          <NumberTable
            label="每个点住多少人，选一行当集合点"
            unit="节点"
            names={people.map((_, i) => String(i + 1))}
            columns={[{ key: 'c', label: '人数', min: 1, max: 20 }]}
            rows={people.map((c) => ({ c }))}
            selected={root}
            onSelect={pick}
            onChange={(rows) => setParams({ ...params, people: rows.map(({ c }) => c) })}
          />
        </>
      )}
    >
      <HangingTree
        tree={tree}
        stage={stage}
        levels={levels}
        picked={root}
        onPick={pick}
        label="点节点把它设为集合点，看总路程"
        legend={<StageLegend current="集合点" source={null} chosen="总路程最短，或往那边更省" settled="其它点" />}
        table={{
          caption: `从节点 ${root + 1} 拎起来时，每个点的人数与总路程`,
          head: ['节点', '人数', 'sz', '总路程 f', '往它挪的变化'],
          rows: people.map((count, id) => [id + 1, count, sz[id], dist[id], id === root ? '·' : tree.parent[id] === root ? totalW - 2 * sz[id] : '·']),
        }}
      />
      <p className="demo-console__result">
        {dist[root] === best
          ? <>在节点 {root + 1} 集合，总路程是 <b className="ok">{dist[root]}</b>，已经最短。</>
          : <>在节点 {root + 1} 集合，总路程是 <b className="bad">{dist[root]}</b>，最短可以到 <b className="ok">{best}</b>。</>}
      </p>
      <p className="demo-console__result">
        {better === undefined
          ? <>总人数 {totalW}，每个孩子那边都不超过一半，往哪边挪都不会更省。</>
          : <>往节点 {better + 1} 挪：那边有 {sz[better]} 人，变化是 {totalW} − 2×{sz[better]} = <b className="ok">{totalW - 2 * sz[better]}</b>，更省。</>}
      </p>
    </DemoConsole>
  )
}
