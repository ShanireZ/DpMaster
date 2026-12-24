import { BoxGeometry, Color, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, TorusGeometry } from 'three'
import type { BufferGeometry, Vector3 } from 'three'
import type { Craft, Finish } from '../craft.ts'
import { carve, facet, loft, paper } from '../kit.ts'
import type { StageTheme } from '../kit.ts'
import { jewelGeometry } from './gems.ts'

/** 一組共用材質；紙雕零件都從這裡取色，換主題只改這幾個。 */
export class Palette {
  private readonly papers: { material: Craft; mix: (out: Color) => void }[] = []
  paper(mix: (out: Color) => void, finish?: Finish): Craft {
    const material = paper(finish)
    this.papers.push({ material, mix })
    // 上色之後才做的零件（例如改了尺寸重做的銅框）也要立刻有顏色。
    if (this.theme) mix(material.color)
    return material
  }
  declare theme: StageTheme
  /** 接頭、箍與鉚釘：所有場景共用的一種黃銅。 */
  protected readonly alloy = (out: Color): void => {
    out.copy(this.theme.gold).lerp(this.theme.text, this.theme.dark ? 0.22 : 0.06)
  }
  private metal: Craft | null = null
  brass = (): Craft => (this.metal ??= this.paper(this.alloy, 'brass'))
  repaint(theme: StageTheme): void {
    this.theme = theme
    for (const { material, mix } of this.papers) mix(material.color)
  }
  carve(geometry: BufferGeometry, material: Craft): Mesh<BufferGeometry, Craft> {
    return carve(geometry, material)
  }
}

/** 物品的形狀輪流取自既有插畫：木箱、切割寶石、圓石、角柱；各有自己的銅件。 */
export function itemPiece(palette: Palette, index: number, size: number, tone: (finish: Finish) => Craft, brass: Craft): Group {
  const piece = new Group()
  const band = (y: number, half: number) => {
    const mesh = palette.carve(facet(loft([[y - 0.03, half, half], [y + 0.03, half, half]], index % 4 === 0 ? 4 : 6, index % 4 === 0 ? Math.PI / 4 : 0), 2, 0, 0.08), brass)
    piece.add(mesh)
  }
  switch (index % 4) {
    case 0:
      piece.add(palette.carve(facet(new BoxGeometry(size * 1.5, size * 1.5, size * 1.5), index + 1, 0, 0.24), tone('bark')))
      for (const y of [-0.6, 0.6]) band(y * size, size * 1.12)
      break
    case 1:
      piece.add(palette.carve(jewelGeometry(size * 1.05, index + 1, 1.15), tone('crystal')))
      break
    case 2:
      piece.add(palette.carve(facet(new IcosahedronGeometry(size, 1).scale(1, 0.9, 1), index + 1, size * 0.16, 0.34), tone('stone')))
      break
    default:
      piece.add(palette.carve(facet(new CylinderGeometry(size * 0.85, size * 0.95, size * 1.6, 6), index + 1, 0, 0.26), tone('stone')))
      for (const y of [-0.62, 0.62]) band(y * size, size * 1)
  }
  return piece
}

/** 圓牌：朝向鏡頭的厚片，正面平整留給文字；銅框另外一件，兩者一起移動。 */
export const medalGeometry = (radius: number, thick: number, sides = 12): BufferGeometry =>
  facet(loft([[-thick / 2, radius * 0.9, radius * 0.9], [thick * 0.2, radius * 0.94, radius * 0.94], [thick / 2, radius * 0.84, radius * 0.84]], sides, Math.PI / sides).rotateX(Math.PI / 2), 5, 0, 0.05)

export const medalRim = (radius: number, thick: number, sides = 12): BufferGeometry =>
  facet(loft([
    [-thick * 0.6, radius * 0.86, radius * 0.86], [-thick * 0.6, radius, radius], [thick * 0.36, radius * 1.04, radius * 1.04],
    [thick * 0.52, radius, radius], [thick * 0.46, radius * 0.9, radius * 0.9], [-thick * 0.1, radius * 0.88, radius * 0.88],
  ], sides, Math.PI / sides).rotateX(Math.PI / 2), 3, 0, 0.08)

/** 參數台選中某一件時套在它身上的圈。 */
export class Halo extends Mesh<TorusGeometry, MeshBasicMaterial> {
  constructor(radius: number, flat: boolean) {
    super(new TorusGeometry(radius, 0.04, 6, 40), new MeshBasicMaterial({ toneMapped: false }))
    if (flat) this.rotation.x = -Math.PI / 2
    this.visible = false
  }

  /** 換了位置才需要再畫一影格。 */
  ring(at: Vector3 | null): void {
    this.visible = at !== null
    if (at) this.position.copy(at)
  }
}
