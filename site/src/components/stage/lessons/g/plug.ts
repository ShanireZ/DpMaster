import { CubicBezierCurve3, Group } from 'three'
import { bump, block, cue, settle, shine, stained, v } from '../../diagrams/parts.ts'
import { easeInOut, facet, phase, tileGeometry } from '../../kit.ts'
import { gridOf, outline, pipeOf, plugSpot } from '../../scenes/contour.ts'
import type { Hero, HeroPalette } from '../../scenes/hero.ts'
import { Stem } from '../../scenes/hero.ts'
import { brassFrame, feet, rail } from '../../scenes/joinery.ts'
import { lesson } from '../kit.ts'
import { bow } from '../props.ts'
import { DATA, NODES, pairs, plugsAt, solve } from './plug.nodes.ts'

/** 立體的括號：左括號往左鼓，右括號往右鼓。 */
function bracket(p: HeroPalette, plug: number, size: number, seed: number): Stem {
  const side = plug === 1 ? -1 : 1
  return new Stem(new CubicBezierCurve3(v(-side * 0.14 * size), v(side * 0.26 * size, 0.28 * size), v(side * 0.26 * size, 0.72 * size), v(-side * 0.14 * size, size)), 0.1 * size, stained(p, plug === 1 ? 'source' : 'chosen'), 16, 8, seed)
}

/** 推到第 index 格的網格：上方鋪好了線，下方還空著。 */
function loom(p: HeroPalette, index: number) {
  const { rows, cols } = DATA
  const grid = gridOf(rows, cols)
  const { steps } = solve()
  const step = steps[index]
  const group = new Group()
  const slab = p.carve(facet(tileGeometry(cols + 0.3, 0.2, rows + 0.3, 0.03), 7, 0, 0.18), p.shade('stone'))
  const frame = brassFrame(p, cols + 0.3, rows + 0.3, 0.26)
  const legs = feet(p, cols - 0.2, rows - 0.2, 0.34)
  slab.position.y = frame.position.y = -0.26
  legs.position.y = -0.62
  group.add(slab, frame, legs)
  const tiles = Array.from({ length: rows * cols }, (_, i) => {
    const tile = block(p, 0.93, 0.28, 0.93, i === index ? stained(p, 'current', 'stone', 0.25) : i < index ? p.pale('stone') : p.deep('stone'), i + 3)
    tile.position.set(grid.x(i % cols), i === index ? 0.06 : 0, grid.z(Math.floor(i / cols)))
    group.add(tile)
    return tile
  })
  const pipes = steps.slice(0, index + 1).flatMap((one, i) => {
    const curve = pipeOf(grid, one, 0.3)
    if (!curve) return []
    const pipe = new Stem(curve, 0.14, stained(p, 'chosen'), 14, 10, i + 2)
    group.add(pipe)
    return [pipe]
  })
  const edge = new Group()
  const corners = outline(grid, step.row, step.col, 0.24)
  corners.slice(1).forEach((corner, i) => {
    if (corners[i].distanceTo(corner) > 0.01) edge.add(rail(p, corners[i], corner, 0.07))
  })
  group.add(edge)
  const plugs = plugsAt(index).map(({ plug, k }, i) => {
    const holder = new Group()
    const seat = block(p, 0.42, 0.3, 0.42, stained(p, 'source', 'stone', 0.35), i + 4)
    const mark = bracket(p, plug, 0.66, i + 5)
    seat.position.y = 0.36
    mark.position.y = 0.52
    holder.add(seat, mark)
    holder.position.copy(plugSpot(grid, step.row, step.col, k, 0))
    group.add(holder)
    return holder
  })
  return { group, tiles, pipes, edge, plugs }
}

const posed = (parts: ReturnType<typeof loom>, index: number): Pick<Hero, 'pose' | 'seconds' | 'told'> => ({
  seconds: 5,
  told: () => true,
  pose(u, theme) {
    const { pipes, plugs, edge, tiles } = parts
    pipes.forEach((pipe, i) => pipe.grow(easeInOut(cue(u, i, pipes.length, 0, 0.72))))
    // 銅線的材質整場共用，發光只在自己的石磚上。
    edge.visible = u > 0.02
    edge.position.y = (1 - settle(phase(u, 0.56, 0.8))) * 0.5
    shine([tiles[index]], theme.accent, bump(phase(u, 0.6, 0.86)) * 0.5)
    plugs.forEach((plug, i) => {
      const t = settle(cue(u, i, plugs.length, 0.66, 1))
      plug.position.y = (1 - t) * 0.8
      plug.scale.setScalar(0.7 + 0.3 * t)
    })
  },
})

function top(p: HeroPalette): Hero {
  const parts = loom(p, DATA.top)
  return { group: parts.group, parts: [[parts.tiles[DATA.top]], parts.pipes, [parts.edge], ...parts.plugs.map((plug) => [plug])], ...posed(parts, DATA.top) }
}

function contour(p: HeroPalette): Hero {
  const parts = loom(p, DATA.contour)
  return {
    group: parts.group,
    parts: [parts.tiles.slice(0, DATA.cols), parts.tiles.slice(-DATA.cols), [parts.edge], ...parts.plugs.map((plug) => [plug])],
    ...posed(parts, DATA.contour),
  }
}

/* ---------- 一排 0/1/2：括號兩兩配對 ---------- */

function brackets(p: HeroPalette): Hero {
  const { brackets: line } = DATA
  const group = new Group()
  const unit = 1.2
  const x = (i: number) => (i - (line.length - 1) / 2) * unit
  // 輪廓線本身：一根長銅桿串起每一位。
  group.add(rail(p, v(x(0) - 0.8, -0.1), v(x(line.length - 1) + 0.8, -0.1), 0.07))
  const seats = line.map((plug, i) => {
    const holder = new Group()
    const seat = block(p, 0.94, 0.5, 0.94, plug === 0 ? p.deep('stone') : stained(p, plug === 1 ? 'source' : 'chosen', 'stone', 0.35), i + 3)
    holder.add(seat)
    const mark = plug === 0 ? null : bracket(p, plug, 1.05, i + 4)
    if (mark) {
      mark.position.y = 0.3
      holder.add(mark)
    }
    holder.position.x = x(i)
    group.add(holder)
    return { holder, mark }
  })
  const arches = pairs(line).map(([a, b], i) => {
    const arch = bow(p, v(x(a), 1.45), v(x(b), 1.45), 0.35 + (b - a) * 0.3, p.deep('bark'), 0.085, i + 3)
    group.add(arch.group)
    return arch
  })
  return {
    group,
    seconds: 3.6,
    parts: [...seats.map(({ holder }) => [holder]), ...arches.map((arch) => [arch.group])],
    told: () => true,
    pose(u, theme) {
      seats.forEach(({ mark }, i) => {
        mark?.grow(easeInOut(cue(u, i, seats.length, 0, 0.6)))
        if (mark) shine([mark], theme.accent, bump(cue(u, i, seats.length, 0.1, 0.7)) * 0.4)
      })
      arches.forEach((arch, i) => {
        const t = phase(u, 0.56 + i * 0.16, 0.8 + i * 0.16)
        arch.group.visible = t > 0
        arch.grow(easeInOut(t))
      })
    },
  }
}

export default lesson(NODES, {
  top: [top, { pitch: 0.62, yaw: -0.34 }],
  contour: [contour, { pitch: 0.72, yaw: -0.16, room: [36, 60, 34, 40] }],
  brackets: [brackets, { pitch: 0.26, yaw: -0.08, room: [16, 14, 34, 14] }],
})

