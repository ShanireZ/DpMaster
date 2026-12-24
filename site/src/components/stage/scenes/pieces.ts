import { BoxGeometry, Color, CylinderGeometry, Group, IcosahedronGeometry, LineBasicMaterial, MeshLambertMaterial, OctahedronGeometry, TorusGeometry } from 'three'
import type { BufferGeometry, Mesh } from 'three'
import { carve, creaseMaterial, facet, loft, paper } from '../kit.ts'

/** 一組共用材質；紙雕零件都從這裡取色，換主題只改這幾個。 */
export class Palette {
  readonly crease: LineBasicMaterial = creaseMaterial()
  private readonly papers: { material: MeshLambertMaterial; mix: (out: Color) => void }[] = []
  paper(mix: (out: Color) => void): MeshLambertMaterial {
    const material = paper()
    this.papers.push({ material, mix })
    return material
  }
  repaint(): void {
    for (const { material, mix } of this.papers) mix(material.color)
  }
  carve(geometry: BufferGeometry, material: MeshLambertMaterial): Mesh {
    return carve(geometry, material, this.crease)
  }
}

/** 物品的形狀輪流取自既有插畫：方塊、八面體、圓石、角柱。 */
export function itemGeometry(index: number, size: number): BufferGeometry {
  switch (index % 4) {
    case 0: return facet(new BoxGeometry(size * 1.5, size * 1.5, size * 1.5), index + 1)
    case 1: return facet(new OctahedronGeometry(size * 1.12), index + 1)
    case 2: return facet(new IcosahedronGeometry(size, 1), index + 1)
    default: return facet(new CylinderGeometry(size * 0.85, size, size * 1.6, 6), index + 1)
  }
}

/** 摺紙背包：開口朝上，前袋、扣帶與提把都是獨立紙片。 */
export function backpack(palette: Palette, body: MeshLambertMaterial, trim: MeshLambertMaterial, inside: MeshLambertMaterial): Group {
  const bag = new Group()
  const shell = palette.carve(
    facet(loft([[0, 0.78, 0.58], [0.22, 0.98, 0.72], [0.95, 1.02, 0.74], [1.62, 0.88, 0.62], [1.86, 0.82, 0.56]], 8, Math.PI / 8), 5, 0.05),
    body,
  )
  const mouth = palette.carve(facet(loft([[1.74, 0.68, 0.44], [1.875, 0.7, 0.46]], 8, Math.PI / 8), 6), inside)
  const pocket = palette.carve(facet(loft([[0, 0.5, 0.2], [0.12, 0.56, 0.26], [0.56, 0.54, 0.25], [0.68, 0.48, 0.2]], 6), 7, 0.03), body)
  pocket.position.set(0, 0.26, 0.6)
  bag.add(shell, mouth, pocket)
  for (const side of [-1, 1]) {
    const strap = palette.carve(facet(new BoxGeometry(0.11, 0.62, 0.07), 8), trim)
    strap.position.set(side * 0.24, 0.72, 0.87)
    const loop = palette.carve(facet(new TorusGeometry(0.4, 0.075, 5, 8, Math.PI), 9), trim)
    loop.rotation.set(0, Math.PI / 2, side > 0 ? -Math.PI / 2 : Math.PI / 2)
    loop.rotation.order = 'ZYX'
    loop.position.set(side * 0.98, 0.9, -0.12)
    bag.add(strap, loop)
  }
  const handle = palette.carve(facet(new TorusGeometry(0.27, 0.06, 5, 8, Math.PI), 10), trim)
  handle.position.set(0, 1.84, -0.52)
  bag.add(handle)
  return bag
}

export function tray(palette: Palette, material: MeshLambertMaterial, halfWidth: number, halfDepth: number): Mesh {
  return palette.carve(
    facet(loft([[0, halfWidth * 0.94, halfDepth * 0.9], [0.13, halfWidth, halfDepth], [0.2, halfWidth * 0.97, halfDepth * 0.94]], 8, Math.PI / 8), 21),
    material,
  )
}
