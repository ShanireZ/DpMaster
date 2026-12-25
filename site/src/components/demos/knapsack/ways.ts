import type { StageProp, Track, TrackPiece } from '../../stage/stageTypes.ts'

/** 量槽旁最多排這麼多種方案，再多就看不清楚了。 */
const MOST = 8

/** 每一種方案一道量槽：長條接起來正好等於容量 j。tone 標出這一步加入或退掉的方案。 */
export function waysProp(
  ways: readonly number[][],
  weights: readonly number[],
  j: number,
  tone?: (way: readonly number[], item: number) => TrackPiece['tone'],
): StageProp {
  const rows = ways.slice(0, MOST).map((way): Track => ({
    key: way.join('+'),
    length: j,
    pieces: way.map((item) => ({ id: item, w: weights[item], text: `${weights[item]}`, tone: tone?.(way, item) })),
  }))
  return { kind: 'tracks', rows: rows.length > 0 ? rows : [{ key: 'none', length: Math.max(1, j), pieces: [] }] }
}
