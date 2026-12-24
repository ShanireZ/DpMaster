import { Field } from './fields.tsx'

export interface TreeShape {
  id: string
  label: string
  /** 每個節點的父親；根是 -1，父親的編號一定比孩子小。 */
  parents: readonly number[]
}

/** 縮圖用的擺法：葉子由左到右排開，父親站在孩子中間。 */
function sketch(parents: readonly number[]) {
  const depth = parents.map(() => 0)
  parents.forEach((parent, id) => { if (parent >= 0) depth[id] = depth[parent] + 1 })
  const spots = parents.map(() => 0)
  let leaves = 0
  const walk = (id: number): number => {
    const children = parents.flatMap((parent, child) => (parent === id ? [child] : []))
    const under = children.map(walk)
    spots[id] = under.length === 0 ? leaves++ : (under[0] + under.at(-1)!) / 2
    return spots[id]
  }
  walk(0)
  const deepest = Math.max(1, ...depth)
  return parents.map((_, id) => ({
    x: leaves < 2 ? 36 : 6 + (spots[id] / (leaves - 1)) * 60,
    y: 5 + (depth[id] / deepest) * 38,
  }))
}

/** 選一種樹形，縮圖就是它真正的樣子。 */
export function ShapeField({ shapes, value, onChange }: {
  shapes: readonly TreeShape[]
  value: string | null
  onChange: (shape: TreeShape) => void
}) {
  return (
    <Field label="树的形状">
      <div className="demo-shapes">
        {shapes.map((shape) => {
          const spots = sketch(shape.parents)
          return (
            <button type="button" key={shape.id} aria-pressed={shape.id === value} onClick={() => onChange(shape)}>
              <svg viewBox="0 0 72 48" aria-hidden="true">
                {shape.parents.map((parent, id) => parent >= 0 && (
                  <line key={id} x1={spots[parent].x} y1={spots[parent].y} x2={spots[id].x} y2={spots[id].y} />
                ))}
                {spots.map((spot, id) => <circle key={id} cx={spot.x} cy={spot.y} r={id === 0 ? 4.5 : 3.2} />)}
              </svg>
              {shape.label}
            </button>
          )
        })}
      </div>
    </Field>
  )
}
