import { Group } from 'three'
import type { Mesh, Vector3 } from 'three'
import type { Matrix } from '../../../algorithms/matrix-power/index.ts'
import type { Craft } from '../craft.ts'
import { bench, block, Duct, v } from '../diagrams/parts.ts'
import { board, columnGeometry } from '../lessons/props.ts'
import type { HeroPalette } from './hero.ts'

export const CELL = 1.16
const GAP = 1.62

export interface Machine {
  group: Group
  cells: Group[][]
  pegs: (Mesh | null)[][]
  ins: Group[]
  outs: Group[]
  inAt: Vector3[]
  outAt: Vector3[]
  at: (r: number, c: number, y?: number) => Vector3
  /** 一個係數的水路：舊分量流進格子，再流到新分量。 */
  link(input: number, output: number, first: Craft, second: Craft): [Duct, Duct]
}

/**
 * 轉移矩陣是一台分水機。舊狀態排在入口、新狀態排在出口，不是 0 的格子才讓水通過。
 * side=left：舊狀態是行向量，從左邊進、往前面出；side=back：舊狀態是列向量，從後面進、往右邊出。
 */
export function layMachine(p: HeroPalette, matrix: Matrix, side: 'left' | 'back', tone: { cell: (r: number, c: number) => Craft; end: Craft }, legs = 0.42): Machine {
  const n = matrix.length
  const group = new Group()
  const { group: base, tiles, at } = board(p, n, n, CELL, tone.cell, { legs, seed: 3 })
  group.add(base)
  const pegs = matrix.map((row, r) => row.map((value, c) => {
    if (value === 0) return null
    const peg = p.carve(columnGeometry(0.2, r * n + c + 3), p.pale('crystal'))
    peg.position.copy(at(r, c, 0.1)).add(v(-0.3, 0, -0.3))
    peg.scale.y = 0.42
    group.add(peg)
    return peg
  }))
  const middle = (n - 1) / 2
  const edge = middle * CELL + GAP
  const inAt = Array.from({ length: n }, (_, i) => (side === 'left' ? v(-edge, 0, (i - middle) * CELL) : v((i - middle) * CELL, 0, -edge)))
  const outAt = Array.from({ length: n }, (_, i) => (side === 'left' ? v((i - middle) * CELL, 0, edge) : v(edge, 0, (i - middle) * CELL)))
  const row = (spots: Vector3[], seed: number) => {
    const along = spots[0].x === spots[n - 1].x
    const table = bench(p, along ? CELL + 0.1 : n * CELL + 0.2, along ? n * CELL + 0.2 : CELL + 0.1, p.shade('stone'), legs)
    table.position.copy(spots[0].clone().lerp(spots[n - 1], 0.5))
    group.add(table)
    return spots.map((spot, i) => {
      const tile = block(p, CELL - 0.1, 0.24, CELL - 0.1, tone.end, seed + i)
      tile.position.copy(spot).add(v(0, 0.03))
      group.add(tile)
      return tile
    })
  }
  const ins = row(inAt, 21)
  const outs = row(outAt, 31)
  return {
    group, cells: tiles, pegs, ins, outs, inAt, outAt, at,
    link(input, output, first, second) {
      const [r, c] = side === 'left' ? [input, output] : [output, input]
      const cell = at(r, c, 0.16)
      const [a, b] = [inAt[input].clone().add(v(0, 0.2)), outAt[output].clone().add(v(0, 0.24))]
      const hop = (from: Vector3, to: Vector3, rise: number): [Vector3, Vector3, Vector3, Vector3] => {
        const reach = from.distanceTo(to)
        return [from, from.clone().lerp(to, 0.2).add(v(0, rise + reach * 0.12)), from.clone().lerp(to, 0.8).add(v(0, rise + reach * 0.12)), to]
      }
      const shift = side === 'left' ? v(0, 0, 0.14) : v(0.14, 0, 0)
      const ducts: [Duct, Duct] = [
        new Duct(p, hop(a.add(side === 'left' ? v(0.3, 0) : v(0, 0, 0.3)), cell.clone(), 0.28), first, 0.06, r * n + c + 2),
        new Duct(p, hop(cell.clone().add(shift), b.sub(side === 'left' ? v(0, 0, 0.36) : v(0.36, 0)), 0.36), second, 0.075, r * n + c + 9),
      ]
      group.add(...ducts)
      return ducts
    },
  }
}
