import { IcosahedronGeometry } from 'three'
import type { BufferGeometry } from 'three'
import { facet, loft } from '../kit.ts'

/** 上下收尖的寶石，既有插畫裡「狀態」的共同造型。 */
export const gemGeometry = (radius: number, seed: number, stretch = 1.35): BufferGeometry =>
  facet(loft([[-radius * stretch, 0.001, 0.001], [0, radius, radius], [radius * stretch, 0.001, 0.001]], 6, Math.PI / 6), seed, 0, 0.26)

/** 切割過的晶體：上緣有平台、腰線一圈、下緣收尖。 */
export const jewelGeometry = (radius: number, seed: number, stretch = 1.2): BufferGeometry =>
  facet(loft([
    [-radius * stretch, 0.001, 0.001],
    [-radius * stretch * 0.06, radius * 0.97, radius * 0.97],
    [radius * stretch * 0.08, radius * 0.97, radius * 0.97],
    [radius * stretch * 0.56, radius * 0.52, radius * 0.52],
  ], 6, Math.PI / 6), seed, radius * 0.03, 0.5)

/** 原礦般的晶簇：大而少的刻面，每面明暗差很多。 */
export function crystalGeometry(radius: number, seed: number, stretch = 1.25): BufferGeometry {
  return facet(new IcosahedronGeometry(radius, 0).rotateX(0.55).scale(1, stretch, 1), seed, radius * 0.24, 0.5)
}
