import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  Color,
  Data3DTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PMREMGenerator,
  RedFormat,
  RepeatWrapping,
  Scene,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import type { BufferGeometry, Texture, WebGLProgramParametersWithUniforms, WebGLRenderer } from 'three'
import { seeded } from './heroModels.ts'

/**
 * 紙雕的質感。所有零件共用同一支著色程式，只換參數：
 * 摺線（凸摺有磨白、凹摺有積影，摺得越深線越重）、顆粒、樹皮裂紋、黃銅與晶體。
 * 需要 `grade()` 寫進幾何的 rest／fold／bend 三個屬性。
 */
export type Finish = 'paper' | 'bark' | 'stone' | 'brass' | 'crystal' | 'leaf' | 'tile'

interface Look {
  roughness: number
  metalness: number
  /** 顆粒的疏密；三軸不同就會出現方向，例如樹皮順著枝條。 */
  grain: [number, number, number]
  /** 色斑、凹凸、磨白、墨線。 */
  look: [mottle: number, bump: number, wear: number, ink: number]
  crystal?: number
  fissure?: number
  shine?: number
}

const LOOKS: Record<Finish, Look> = {
  paper: { roughness: 0.74, metalness: 0, grain: [0.15, 0.15, 0.15], look: [0.34, 0.02, 0.8, 0.74] },
  tile: { roughness: 0.66, metalness: 0, grain: [0.13, 0.13, 0.13], look: [0.18, 0.012, 0.6, 0.5] },
  bark: { roughness: 0.82, metalness: 0, grain: [0.34, 0.05, 0.34], look: [0.5, 0.085, 0.8, 0.5], fissure: 0.75 },
  stone: { roughness: 0.9, metalness: 0, grain: [0.13, 0.13, 0.13], look: [0.5, 0.03, 0.95, 0.66], fissure: 0.16 },
  brass: { roughness: 0.3, metalness: 0.86, grain: [0.3, 0.12, 0.3], look: [0.36, 0.006, 1, 0.5], shine: 2.6 },
  crystal: { roughness: 0.14, metalness: 0, grain: [0.12, 0.12, 0.12], look: [0.26, 0.003, 0.8, 0.6], crystal: 1, shine: 2.1 },
  leaf: { roughness: 0.6, metalness: 0, grain: [0.3, 0.3, 0.3], look: [0.4, 0.012, 0.7, 0.5] },
}

const INK = new Color(0x160d06)

export class Craft extends MeshStandardMaterial {
  finish: Finish
  /** 場景裡「一個單位」有多長：表格以像素為單位，其餘場景為 1。 */
  unit: number
  private readonly tuning = {
    craftNoise: { value: null as Data3DTexture | null },
    craftGrain: { value: new Vector3() },
    craftLook: { value: new Vector4() },
    craftKind: { value: new Vector2() },
    craftUnit: { value: 1 },
    craftInk: { value: INK },
  }

  constructor(finish: Finish = 'paper', unit = 1) {
    super({ vertexColors: true, flatShading: true })
    this.finish = finish
    this.unit = unit
    this.tune()
  }

  private tune(): void {
    const { roughness, metalness, grain, look, crystal = 0, fissure = 0, shine = 1 } = LOOKS[this.finish]
    Object.assign(this, { roughness, metalness, envMapIntensity: shine })
    this.tuning.craftGrain.value.set(...grain).divideScalar(this.unit)
    this.tuning.craftLook.value.set(...look)
    this.tuning.craftKind.value.set(crystal, fissure)
    this.tuning.craftUnit.value = this.unit
  }

  override copy(source: Craft): this {
    super.copy(source)
    this.finish = source.finish
    this.unit = source.unit
    this.tune()
    return this
  }

  override customProgramCacheKey(): string {
    return 'craft'
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    this.tuning.craftNoise.value = noise()
    Object.assign(shader.uniforms, this.tuning)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 rest;
        attribute vec3 fold;
        attribute vec3 bend;
        varying vec3 vRest;
        varying vec3 vFold;
        varying vec3 vBend;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRest = rest;
        #ifdef USE_INSTANCING
          vRest += float( gl_InstanceID ) * vec3( 1.37, 0.71, 2.13 );
        #endif
        vFold = fold;
        vBend = bend;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform highp sampler3D craftNoise;
        uniform vec3 craftGrain;
        uniform vec4 craftLook;
        uniform vec2 craftKind;
        uniform float craftUnit;
        uniform vec3 craftInk;
        varying vec3 vRest;
        varying vec3 vFold;
        varying vec3 vBend;
        float most( vec3 v ) { return max( v.x, max( v.y, v.z ) ); }
        float relief( vec3 at ) {
          float wide = texture( craftNoise, at ).r;
          float mid = texture( craftNoise, at * 3.1 + 0.37 ).r;
          return wide * 0.5 + mid * 0.5 - smoothstep( 0.5, 0.34, wide * 0.4 + mid * 0.6 ) * craftKind.y * 0.9;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 craftAt = vRest * craftGrain;
        float broad = texture( craftNoise, craftAt ).r;
        float middle = texture( craftNoise, craftAt * 3.1 + 0.37 ).r;
        float fine = texture( craftNoise, craftAt * 9.7 + 0.71 ).r;
        float body = broad * 0.45 + middle * 0.33 + fine * 0.22;
        float crack = smoothstep( 0.5, 0.36, broad * 0.35 + middle * 0.65 ) * craftKind.y;

        vec3 px = max( fwidth( vFold ), vec3( 1e-6 ) );
        vec3 deep = smoothstep( 0.02, 0.6, abs( vBend ) );
        vec3 convex = step( 0.0, vBend ) * deep;
        vec3 hollowing = step( 0.0, - vBend ) * deep;
        vec3 thin = clamp( vec3( 0.011 * craftUnit ), px * 0.55, px * 1.25 );
        float ink = most( ( 1.0 - smoothstep( thin - px * 0.5, thin + px * 0.6, vFold ) ) * ( 0.12 + 0.88 * deep ) * step( 0.001, abs( vBend ) ) );
        vec3 band = clamp( vec3( 0.05 * craftUnit ), px * 1.6, px * 6.0 );
        float worn = most( ( 1.0 - smoothstep( thin, band, vFold ) ) * convex ) * smoothstep( 0.3, 0.7, middle * 0.6 + fine * 0.4 );
        float hollow = most( ( 1.0 - smoothstep( 0.0, 0.24 * craftUnit, vFold ) ) * hollowing );

        diffuseColor.rgb *= 1.0 + ( body - 0.5 ) * craftLook.x * 2.0;
        diffuseColor.rgb *= 1.0 - crack * 0.5;
        diffuseColor.rgb *= 1.0 - hollow * 0.42;
        diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.3 + 0.075, worn * craftLook.z );
        diffuseColor.rgb = mix( diffuseColor.rgb, craftInk, ink * craftLook.w );`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp( roughnessFactor + ( middle - 0.5 ) * 0.34 - worn * 0.12, 0.06, 1.0 );`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 alongX = dFdx( - vViewPosition );
          vec3 alongY = dFdy( - vViewPosition );
          vec3 r1 = cross( alongY, normal );
          vec3 r2 = cross( normal, alongX );
          float area = dot( alongX, r1 );
          // 用取樣點的位移求坡度；直接對高度取螢幕導數會變成一塊一塊的 2×2 方格。
          float here = relief( craftAt );
          float slopeX = relief( craftAt + dFdx( craftAt ) ) - here;
          float slopeY = relief( craftAt + dFdy( craftAt ) ) - here;
          vec3 slope = sign( area ) * ( slopeX * r1 + slopeY * r2 ) * craftLook.y * craftUnit;
          normal = normalize( abs( area ) * normal - slope );
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if ( craftKind.x > 0.0 ) {
          vec3 sight = normalize( vViewPosition );
          float inner = smoothstep( 0.5, 0.78, texture( craftNoise, craftAt * 1.7 - sight * 0.24 ).r );
          float rim = pow( 1.0 - saturate( dot( normal, sight ) ), 2.4 );
          totalEmissiveRadiance *= 0.3 + inner * 1.2 + rim * 0.9;
          totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * ( 0.06 + inner * 0.5 + rim * 0.4 );
        }`)
  }
}

/** 可重複的立體雜訊：一張小貼圖取代每像素的雜湊運算，並靠 mipmap 避免遠處閃爍。 */
let shared: Data3DTexture | null = null
function noise(): Data3DTexture {
  if (shared) return shared
  const size = 32
  const random = seeded(41)
  const texture = new Data3DTexture(Uint8Array.from({ length: size ** 3 }, () => random() * 256), size, size, size)
  Object.assign(texture, {
    format: RedFormat,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    wrapR: RepeatWrapping,
    magFilter: LinearFilter,
    minFilter: LinearMipmapLinearFilter,
    generateMipmaps: true,
    unpackAlignment: 1,
    needsUpdate: true,
  })
  shared = texture
  return texture
}

/* ---------------- 摺線 ---------------- */

const A = new Vector3()
const B = new Vector3()
const C = new Vector3()

/**
 * 把「離摺線多遠、摺得多深、往哪邊摺」算進頂點，摺線因此由著色程式畫出來，
 * 不必另外疊一層線段。geometry 必須已拆成獨立三角面。
 */
export function grade(geometry: BufferGeometry, seed = 0): BufferGeometry {
  const position = geometry.getAttribute('position')
  const count = position.count
  const rest = new Float32Array(count * 3)
  const fold = new Float32Array(count * 3)
  const bend = new Float32Array(count * 3)
  const key = (i: number) => `${Math.round(position.getX(i) * 2000)},${Math.round(position.getY(i) * 2000)},${Math.round(position.getZ(i) * 2000)}`
  const faces: { normal: Vector3; centre: Vector3 }[] = []
  const edges = new Map<string, number[]>()
  const names: string[] = []
  for (let i = 0; i < count; i++) names.push(key(i))
  const nameOf = (face: number, side: number) => {
    const from = names[face * 3 + ((side + 1) % 3)]
    const to = names[face * 3 + ((side + 2) % 3)]
    return from < to ? `${from}|${to}` : `${to}|${from}`
  }
  for (let face = 0; face < count / 3; face++) {
    A.fromBufferAttribute(position, face * 3)
    B.fromBufferAttribute(position, face * 3 + 1)
    C.fromBufferAttribute(position, face * 3 + 2)
    const centre = new Vector3().add(A).add(B).add(C).divideScalar(3)
    faces.push({ normal: B.sub(A).cross(C.sub(A)).clone().normalize(), centre })
    for (let side = 0; side < 3; side++) {
      const name = nameOf(face, side)
      const known = edges.get(name)
      if (known) known.push(face)
      else edges.set(name, [face])
    }
  }
  const step = 0.61803 * seed
  for (let face = 0; face < faces.length; face++) {
    const mine = faces[face]
    for (let side = 0; side < 3; side++) {
      const other = edges.get(nameOf(face, side))!.find((candidate) => candidate !== face)
      let turn = 1
      if (other !== undefined) {
        const next = faces[other]
        const angle = Math.sqrt(Math.max(0, 1 - Math.min(1, mine.normal.dot(next.normal)))) / Math.SQRT2
        turn = Math.sign(-A.subVectors(next.centre, mine.centre).dot(mine.normal)) * angle
        if (angle < 0.012) turn = 0
      }
      A.fromBufferAttribute(position, face * 3 + side)
      B.fromBufferAttribute(position, face * 3 + ((side + 1) % 3))
      C.fromBufferAttribute(position, face * 3 + ((side + 2) % 3)).sub(B)
      const length = C.length()
      const far = length === 0 ? 0 : A.sub(B).cross(C).length() / length
      for (let corner = 0; corner < 3; corner++) {
        const at = (face * 3 + corner) * 3 + side
        fold[at] = turn === 0 ? 1e4 : corner === side ? far : 0
        bend[at] = turn
      }
    }
  }
  for (let i = 0; i < count; i++) {
    rest[i * 3] = position.getX(i) + step
    rest[i * 3 + 1] = position.getY(i) + step * 1.7
    rest[i * 3 + 2] = position.getZ(i) - step * 1.3
  }
  geometry.setAttribute('rest', new BufferAttribute(rest, 3))
  geometry.setAttribute('fold', new BufferAttribute(fold, 3))
  geometry.setAttribute('bend', new BufferAttribute(bend, 3))
  return geometry
}

/* ---------------- 攝影棚反光 ---------------- */

/** 晶體與黃銅要有東西可以反射：一間只有幾片柔光板的小攝影棚，明暗主題各一間。 */
export class Studio {
  private readonly rooms = new Map<boolean, Texture>()
  private readonly renderer: WebGLRenderer

  constructor(renderer: WebGLRenderer) {
    this.renderer = renderer
  }

  room(dark: boolean): Texture {
    const known = this.rooms.get(dark)
    if (known) return known
    const scene = new Scene()
    const panel = (color: number, power: number, at: [number, number, number], size: [number, number, number]) => {
      const mesh = new Mesh(new BoxGeometry(...size), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), toneMapped: false }))
      mesh.position.set(...at)
      scene.add(mesh)
    }
    const walls = new Mesh(new BoxGeometry(20, 14, 20), new MeshBasicMaterial({ color: new Color(dark ? 0x3a342e : 0xb9b4ac), side: BackSide, toneMapped: false }))
    scene.add(walls)
    const power = dark ? 1 : 0.62
    panel(0xffe6c2, 11 * power, [-5, 6.4, 3], [7, 0.2, 5])
    panel(0xfff4e4, 7 * power, [-9.4, 1.5, 3], [0.2, 6, 3])
    panel(0xbcd4ff, 5 * power, [9.4, 2, -3], [0.2, 7, 2.4])
    panel(0xfff0dc, 4 * power, [2, 3, 9.6], [2, 6, 0.2])
    panel(0x4a3c30, dark ? 1 : 2.4, [0, -6.9, 0], [18, 0.2, 18])
    const maker = new PMREMGenerator(this.renderer)
    const { texture } = maker.fromScene(scene, 0.03)
    maker.dispose()
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return
      node.geometry.dispose()
      node.material.dispose()
    })
    this.rooms.set(dark, texture)
    return texture
  }

  /** context 遺失後貼圖已不在顯示卡上，下次重做。 */
  forget(): void {
    this.rooms.clear()
  }
}
