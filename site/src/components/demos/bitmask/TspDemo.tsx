import { useMemo, useState } from 'react'
import { solveBitmaskTsp } from '../../../algorithms/bitmask-tsp/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { NumberTable } from '../console/fields.tsx'
import { between } from '../console/random.ts'
import { closedTour, distances, randomTour, SPAN, TOUR_EXAMPLES } from './bitParams.ts'
import type { MapPoint } from './bitParams.ts'
import { tspHamilton } from './tspSolver'

/** 走遍所有點：表的一列是一個集合，地圖上同步畫出走到那裡的路。 */
export default function TspDemo() {
  const [points, setPoints] = useState<MapPoint[]>(TOUR_EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const change = (next: MapPoint[]) => {
    setSelected((id) => (id !== null && id >= next.length ? null : id))
    setPoints(next)
  }
  const { model, best, round } = useMemo(() => {
    const dist = distances(points)
    return { model: tspHamilton(points.length, dist, points), best: solveBitmaskTsp(dist).distance, round: closedTour(dist) }
  }, [points])

  return (
    <DemoConsole
      label="走遍所有点推演"
      value={points}
      onChange={change}
      examples={TOUR_EXAMPLES}
      random={randomTour}
      panel={(
        <NumberTable
          label="每个点的位置，点 0 是起点"
          unit="点"
          names={points.map((_, i) => String(i))}
          columns={[{ key: 'x', label: '横', min: 0, max: SPAN }, { key: 'y', label: '纵', min: 0, max: SPAN }]}
          rows={points.map(({ x, y }) => ({ x, y }))}
          selected={selected}
          onSelect={setSelected}
          onChange={change}
          create={() => ({ x: between(0, SPAN), y: between(0, SPAN) })}
          minRows={3}
          maxRows={5}
        />
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        走遍 {points.length} 个点，最短要走 <b className="ok">{best}</b>；如果还得回到点 0，最短是 <b>{round}</b>。
      </p>
    </DemoConsole>
  )
}
