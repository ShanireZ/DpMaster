import {
  AdditiveBlending,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Fog,
  InstancedMesh,
  BufferGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Raycaster,
  Scene,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import { bestInto, bestPathFrom, bestPathTo, homeGraph } from '../heroModels.ts'
import type { HeroProps } from '../stageTypes.ts'
import { approach, clamp, disposeTree, easeInOut, facet, lightRig, loft, paper, Rod } from '../kit.ts'
import type { SceneFactory, StageTheme } from '../kit.ts'
import { crystalGeometry } from './gems.ts'

const TUBE_SEGMENTS = 160

/** 首頁地形：真的分層狀態圖。光落在起點，沿 DP 算出的最優路徑走到底；點任何一格，光改走「怎麼到這裡」。 */
const createHomeScene: SceneFactory<HeroProps> = (context) => {
  const graph = homeGraph()
  const states = bestInto(graph)
  const scene = new Scene()
  const camera = new PerspectiveCamera(30, 1, 1, 90)
  const rig = lightRig(scene, 13, 2048)
  // 地形幾乎不動，影子只在格子升降時重算。
  rig.key.shadow.autoUpdate = false
  const ray = new Raycaster()
  let theme!: StageTheme

  // 地形由近到遠微微起伏；高度只影響外觀，不影響路徑。
  const height = (x: number, z: number) => Math.sin(x * 0.42 + 0.6) * 0.42 + Math.cos(z * 0.55 - x * 0.2) * 0.36
  const spots = graph.nodes.map((node) => new Vector3(node.x, height(node.x, node.z), node.z))

  const tiles = new InstancedMesh(
    facet(loft([[-0.42, 0.7, 0.7], [-0.3, 0.98, 0.98], [-0.06, 1, 1], [0, 0.94, 0.94], [0, 0.86, 0.86], [0.12, 0.84, 0.84], [0.17, 0.77, 0.77]], 8, Math.PI / 8), 4, 0, 0.2),
    paper('stone'),
    graph.nodes.length,
  )
  // 每一格是一座石礎：銅箍一圈，中央鑲一顆晶體；光到了，晶體才立起來。
  const hoops = new InstancedMesh(
    facet(loft([[-0.02, 0.88, 0.88], [0.0, 0.97, 0.97], [0.05, 0.97, 0.97], [0.07, 0.9, 0.9], [0.05, 0.85, 0.85]], 8, Math.PI / 8), 3, 0, 0.06),
    paper('brass'),
    graph.nodes.length,
  )
  const seats = new InstancedMesh(
    facet(loft([[0.15, 0.4, 0.4], [0.2, 0.42, 0.42], [0.23, 0.36, 0.36], [0.18, 0.3, 0.3]], 8, Math.PI / 8), 2, 0, 0.06),
    hoops.material,
    graph.nodes.length,
  )
  const gems = new InstancedMesh(crystalGeometry(0.34, 5, 1.2), paper('crystal'), graph.nodes.length)
  for (const mesh of [tiles, hoops, seats, gems]) {
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
  }
  const lifts = graph.nodes.map(() => 0)
  /** 標題後方的格子退到底色裡：0 不變、1 最淡。 */
  const veils = graph.nodes.map(() => 0)
  const glows = graph.nodes.map(() => 0)

  // 格與格之間是細銅桿，埋在石礎下緣。
  const threads = new InstancedMesh(facet(new CylinderGeometry(0.028, 0.028, 1, 5), 2, 0, 0.06), paper('brass'), graph.edges.length)
  threads.frustumCulled = false

  const core = new Mesh(new BufferGeometry(), new MeshBasicMaterial())
  const halo = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ transparent: true, depthWrite: false }))
  const lamp = new PointLight(0xffffff, 0, 9, 1.6)
  const lead = new PointLight(0xffffff, 0, 7, 1.6)
  const beam = new Mesh(new PlaneGeometry(2.6, 17), new MeshBasicMaterial({ map: beamTexture(), transparent: true, depthWrite: false }))
  const rings = [0.95, 1.35, 1.85].map((radius) => {
    const ring = new Mesh(new TorusGeometry(radius, 0.018, 4, 64), new MeshBasicMaterial({ transparent: true, depthWrite: false }))
    ring.rotation.x = Math.PI / 2
    return ring
  })
  const winner = paper()
  const other = paper()
  const incoming = Array.from({ length: 8 }, () => new Rod(other, 0.045, 5))
  scene.add(tiles, hoops, seats, gems, threads, core, halo, lamp, lead, beam, ...rings, ...incoming)
  scene.fog = new Fog(0x000000, 25, 48)

  let start = graph.start
  let path = bestPathFrom(graph, start)
  let curve = trace(path)
  let run = context.reduced() ? 1 : 0
  let clock = 0
  let hovered: number | null = null
  let selected: number | null = null
  let replays = 0
  /** 正在展示來源的那一格：指著的優先，其次是選中的。 */
  const focus = () => hovered ?? selected
  let aspect = 1.6
  const lean = { x: 0, y: 0, goalX: 0, goalY: 0 }
  const origin = spots[start].clone()
  const tint = new Color()
  const bead = new Color()
  const at = new Vector3()
  const size = new Vector3()
  const up = new Vector3()
  const still = new Quaternion()
  const matrix = new Matrix4()
  graph.edges.forEach((edge, i) => {
    const [a, b] = [spots[edge.from], spots[edge.to]]
    at.subVectors(b, a)
    const length = at.length()
    still.setFromUnitVectors(up.set(0, 1, 0), at.divideScalar(length))
    threads.setMatrixAt(i, matrix.compose(at.copy(a).add(b).multiplyScalar(0.5).setY(at.y - 0.1), still, size.set(1, length, 1)))
  })
  still.identity()
  /** 銅桿與銅件在標題後方一樣要退淡。 */
  const fade = () => graph.edges.forEach((edge, i) => threads.setColorAt(i, tint.copy(metal).lerp(theme.canvas, Math.max(veils[edge.from], veils[edge.to]) * 1.2 + 0.18)))
  const metal = new Color()

  function trace(nodes: number[]): CatmullRomCurve3 | null {
    if (nodes.length < 2) return null
    return new CatmullRomCurve3(nodes.map((id) => spots[id].clone().setY(spots[id].y + 0.42)), false, 'catmullrom', 0.6)
  }

  function lay(): void {
    curve = trace(path)
    core.geometry.dispose()
    halo.geometry.dispose()
    core.geometry = curve ? new TubeGeometry(curve, TUBE_SEGMENTS, 0.045, 6) : new BufferGeometry()
    halo.geometry = curve ? new TubeGeometry(curve, TUBE_SEGMENTS, 0.16, 8) : new BufferGeometry()
  }

  /** 讓起點那一格落在原圖光束的位置，標題那一側才留得出空白。 */
  function aim(): void {
    const narrow = aspect < 1
    camera.aspect = aspect
    camera.fov = narrow ? 38 : 30
    camera.rotation.set(-0.56 + lean.y * 0.012, lean.x * -0.02, 0, 'YXZ')
    camera.position.set(lean.x * 0.25, 13, 20)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const want = narrow ? { x: -0.28, y: 0.34 } : { x: -0.62, y: 0.1 }
    const home = at.copy(spots[graph.start]).applyMatrix4(camera.matrixWorldInverse)
    const half = Math.tan((camera.fov * Math.PI) / 360)
    const right = home.x - want.x * half * aspect * -home.z
    const rise = home.y - want.y * half * -home.z
    camera.translateX(right)
    camera.translateY(rise)
    camera.updateMatrixWorld()
    const title = narrow ? { x: 0, y: -0.3, w: 1.3, h: 0.62 } : { x: 0.36, y: 0, w: 0.62, h: 0.52 }
    spots.forEach((spot, i) => {
      at.copy(spot).project(camera)
      const away = Math.hypot((at.x - title.x) / title.w, (at.y - title.y) / title.h)
      veils[i] = clamp((1.15 - away) / 0.5) * 0.62
    })
    if (theme) fade()
    if (threads.instanceColor) threads.instanceColor.needsUpdate = true
  }

  lay()
  return {
    scene,
    camera,
    update({ selected: next, replay }) {
      if (next !== selected) {
        selected = next
        path = next === null ? bestPathFrom(graph, graph.start) : bestPathTo(states, next)
        start = path[0]
        // 取消選取時直接回到完成的樣子，不重演。
        run = next === null || context.reduced() ? 1 : 0
        glows.fill(0)
        lay()
      }
      if (replay !== replays) {
        replays = replay
        if (!context.reduced()) run = 0
      }
    },
    resize(width, high) {
      aspect = width / high
      aim()
    },
    lean(point) {
      // 讀卡片的時候地形不跟著游標晃。
      if (selected !== null) return
      lean.goalX = point?.x ?? 0
      lean.goalY = point?.y ?? 0
    },
    tick(delta) {
      const reduced = context.reduced()
      clock += delta
      const running = run < 1
      run = reduced ? 1 : Math.min(1, run + delta / ((0.6 + path.length * 0.26) * (selected === null ? 1 : 0.4)))
      const travel = easeInOut(run)
      const nextX = approach(lean.x, reduced ? 0 : lean.goalX, delta, 3)
      const nextY = approach(lean.y, reduced ? 0 : lean.goalY, delta, 3)
      const leaning = nextX !== lean.x || nextY !== lean.y
      if (leaning) {
        lean.x = nextX
        lean.y = nextY
        aim()
      }

      const shown = Math.round(TUBE_SEGMENTS * travel)
      core.geometry.setDrawRange(0, shown * 36)
      halo.geometry.setDrawRange(0, shown * 48)
      const target = spots[start]
      let moving = running || leaning
      if (origin.distanceToSquared(target) > 1e-5) {
        origin.lerp(target, reduced ? 1 : 1 - Math.exp(-6 * delta))
        moving = true
      }
      // 光束沿畫面的上方向立起，鏡頭平移後仍是垂直的一道。
      beam.quaternion.copy(camera.quaternion)
      beam.position.copy(origin).addScaledVector(up.set(0, 1, 0).applyQuaternion(camera.quaternion), 8.1)
      lamp.position.set(origin.x, origin.y + 1.5, origin.z)
      if (curve) lead.position.copy(curve.getPointAt(travel)).setY(lead.position.y + 0.9)
      const breath = context.idle() ? Math.sin(clock * 1.3) * 0.5 + 0.5 : 0.5
      lamp.intensity = theme.dark ? 6 + breath * 2 : 6
      lead.intensity = (theme.dark ? 11 : 6) * (curve ? 1 : 0)
      rings.forEach((ring, i) => {
        ring.position.set(origin.x, origin.y + 0.2, origin.z)
        ring.material.opacity = (0.5 - i * 0.13) * (0.75 + breath * 0.25)
      })

      const reach = travel * (path.length - 1) + 0.25
      const shownAt = focus()
      const sources = shownAt === null ? [] : states[shownAt].sources
      let stirred = false
      graph.nodes.forEach((node, i) => {
        const step = path.indexOf(i)
        const lit = step >= 0 && step <= reach ? 1 : 0
        const source = sources.find((candidate) => candidate.from === i)
        const lift = shownAt === i ? 0.2 : source ? 0.1 : 0
        const nextLift = reduced ? lift : approach(lifts[i], lift, delta, 10)
        const nextGlow = reduced ? lit : approach(glows[i], lit, delta, 5)
        if (nextLift !== lifts[i] || nextGlow !== glows[i]) stirred = true
        lifts[i] = nextLift
        glows[i] = nextGlow
        at.copy(spots[i])
        at.y += lifts[i]
        tiles.setMatrixAt(i, matrix.compose(at, still, size.set(node.size * 0.74, 0.85, node.size * 0.74)))
        tint.copy(theme.family[node.family]).lerp(theme.canvas, theme.dark ? 0.5 : 0.12)
        tint.lerp(theme.canvas, veils[i])
        tint.lerp(theme.gold, glows[i] * 0.55 * (1 - veils[i]))
        if (shownAt === i) tint.lerp(theme.text, 0.3)
        else if (source) tint.lerp(source.chosen ? theme.gold : theme.source, 0.6)
        tiles.setColorAt(i, tint)
        hoops.setMatrixAt(i, matrix)
        seats.setMatrixAt(i, matrix)
        hoops.setColorAt(i, bead.copy(metal).lerp(theme.canvas, veils[i] * 1.1))
        seats.setColorAt(i, bead)
        // 晶體平時嵌在座裡，只露一點；被光走過或被指到才立起。
        const risen = Math.max(glows[i], lifts[i] * 4)
        const full = node.size * 0.74 * (0.62 + risen * 0.62)
        at.y += 0.16 + risen * 0.16
        gems.setMatrixAt(i, matrix.compose(at, still, size.set(full, full, full)))
        gems.setColorAt(i, bead.copy(theme.family[node.family]).lerp(theme.gold, glows[i] * 0.85).lerp(theme.canvas, veils[i]))
      })
      for (const mesh of [hoops, seats, gems]) {
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
      if (stirred) rig.key.shadow.needsUpdate = moving = true
      tiles.instanceMatrix.needsUpdate = true
      if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true
      incoming.forEach((rod, i) => {
        const source = sources[i]
        rod.visible = source !== undefined
        if (!source) return
        rod.material = source.chosen ? winner : other
        rod.place(at.copy(spots[source.from]).setY(spots[source.from].y + 0.42), size.copy(spots[shownAt!]).setY(spots[shownAt!].y + 0.56))
      })
      return moving || (context.idle() && 'idle')
    },
    paint(next) {
      theme = next
      rig.paint(next)
      rig.key.intensity *= next.dark ? 0.42 : 0.9
      rig.key.shadow.needsUpdate = true
      ;(scene.fog as Fog).color.copy(next.canvas)
      const blending = next.dark ? AdditiveBlending : NormalBlending
      // 光暈是疊加上去的，芯線自己不能太亮，否則紅色先飽和、整條偏綠。
      core.material.color.copy(next.gold).multiplyScalar(next.dark ? 1.12 : 1)
      for (const mesh of [halo, beam, ...rings]) {
        mesh.material.color.copy(next.gold)
        mesh.material.blending = blending
        mesh.material.needsUpdate = true
      }
      halo.material.opacity = 0.2
      beam.material.opacity = next.dark ? 0.85 : 0.6
      metal.copy(next.gold).lerp(next.text, next.dark ? 0.22 : 0.06)
      fade()
      if (threads.instanceColor) threads.instanceColor.needsUpdate = true
      lamp.color.copy(next.gold)
      lead.color.copy(next.gold)
      winner.color.copy(next.gold)
      winner.emissive.copy(next.gold)
      winner.emissiveIntensity = 0.5
      other.color.copy(next.source)
    },
    pick(x, y) {
      ray.setFromCamera(new Vector2(x, y), camera)
      return ray.intersectObject(tiles)[0]?.instanceId ?? null
    },
    hover(id) {
      hovered = id
    },
    spot(id) {
      const on = at.copy(spots[id]).setY(spots[id].y + lifts[id]).project(camera)
      return { x: on.x, y: on.y, w: 0.05, h: 0.05 }
    },
    dispose() {
      beam.material.map?.dispose()
      disposeTree(scene)
    },
  }
}

function beamTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 512
  const context = canvas.getContext('2d')!
  const image = context.createImageData(128, 512)
  for (let y = 0; y < 512; y++) {
    const down = y / 511
    for (let x = 0; x < 128; x++) {
      const off = Math.abs(x - 63.5) / 63.5
      const width = 0.05 + down ** 3 * 0.14
      const line = Math.exp(-((off / width) ** 2)) + Math.exp(-((off / (width * 5)) ** 2)) * 0.22
      const at = (y * 128 + x) * 4
      image.data.fill(255, at, at + 3)
      image.data[at + 3] = Math.min(255, line * 255 * down ** 1.4 * Math.min(1, (1 - down) * 22))
    }
  }
  context.putImageData(image, 0, 0)
  return new CanvasTexture(canvas)
}

export default createHomeScene
