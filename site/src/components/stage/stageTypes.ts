import type { CellState } from '../dp-engine/types.ts'

export const PART_IDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const
export type StagePart = (typeof PART_IDS)[number]

/** 量槽裡的一段；id 是它屬於哪件物品，null 表示不能選。 */
export interface TrackPiece {
  id: number | null
  w: number
  text: string
  tone?: 'current' | 'chosen' | 'bad' | 'ghost' | 'plain'
}

/** 一道長 length 的量槽，長條由左往右接著擺。 */
export interface Track {
  length: number
  pieces: TrackPiece[]
  label?: string
  /** 同一個 key 的量槽在前後兩步之間視為同一道。 */
  key?: string
}

export type BarTone = 'current' | 'chosen' | 'source' | 'bad' | 'ghost'

/** 石樑上的一格：high 是柱高（負的往下掛，0 只有磚面），text 是柱頂或磚面上的字，note 寫在前緣。 */
export interface Bar {
  text: string
  high: number
  tone?: BarTone
  note?: string
}

/** 舞台旁的情境道具：由教學 Adapter 依領域事件填入，場景只負責畫。 */
export type StageProp =
  | {
      kind: 'pack'
      items: { w: number; v: number }[]
      /** 這個狀態的容量 j（不是背包總容量）。 */
      capacity: number
      /** 目前狀態實際裝了哪些物品（下標，可重複，順推 bug 會重複）。 */
      taken: number[]
      /** 正在決定取捨的物品；null 表示沒有。 */
      considering: number | null
      /** 重複裝入是錯的（01 順推的 bug）：分身標成錯誤色。 */
      wrong?: boolean
    }
  | {
      kind: 'tracks'
      rows: Track[]
    }
  | {
      kind: 'beads'
      first: string
      second: string
      /** 正在比較的一對（0-based）；null 表示沒有。 */
      pair: [number, number] | null
      /** 到這一步為止比到相等的配對。 */
      matches: [number, number][]
      /** 回溯選出的一條 LCS；填表途中為空。 */
      chosen: [number, number][]
    }
  | {
      kind: 'piles'
      piles: number[]
      merge: { left: number; split: number; right: number } | null
    }
  | {
      kind: 'field'
      /** 各列長度可以不同（數字三角形）。 */
      cells: number[][]
      /** true：0 畫成空洞（最大正方形）；false：每格畫權值。 */
      holes: boolean
      square: { bottom: number; right: number; side: number } | null
      walkers: [[number, number], [number, number]] | null
      /** 連成一條路的格子，整條升起。 */
      path?: [number, number][]
    }
  | {
      kind: 'bars'
      items: Bar[]
      links?: { from: number; to: number; tone: 'chosen' | 'source' }[]
      /** 每一格比前一格高一階。 */
      stairs?: boolean
    }
  | {
      kind: 'map'
      /** 8×8 街區上的點；第 0 個是起點。 */
      points: { x: number; y: number }[]
      /** 已經走過的順序。 */
      route: number[]
      /** 正要走去的下一個點；better 表示這一步更新了表。 */
      next: { to: number; better: boolean } | null
    }

/** 可點選的主視覺：選了哪個節點、第幾次重播，都由網頁這一側決定。 */
export interface HeroProps {
  selected: number | null
  replay: number
  /** 還沒讀到這張圖：停在起點，等看得見再播。 */
  waiting?: boolean
}

export type StageStatus = 'pending' | 'ready' | 'failed'

/** 一格：畫面與資料表共用同一份文字與狀態。 */
export interface TableStageCell {
  r: number
  c: number
  text: string
  state: CellState
}

export interface TableStageArc {
  from: { r: number; c: number }
  to: { r: number; c: number }
  chosen: boolean
  /** 來源在下方的上一層表。 */
  below: boolean
}

export interface TableStage {
  rows: number
  cols: number
  cells: TableStageCell[]
  below: string[][] | null
  arcs: TableStageArc[]
  active: { r: number; c: number } | null
}

export interface TreeStageNode {
  id: number
  label: string
  parent: number
  /** 佈局：x 為 0..1，depth 為層。 */
  x: number
  depth: number
  state: CellState
  root: boolean
  lines: string[]
}

export interface TreeStage {
  nodes: TreeStageNode[]
  /** 樹下方的長條：預設第 i 格正對中序第 i 個節點；有 face 時是立起來的字磚，text 寫在前緣。 */
  order?: { text: string; on: boolean; face?: string }[]
  maxDepth: number
  /** flow：這一步有值沿此邊流動（from → to）。 */
  edges: { a: number; b: number; flow: [number, number] | null; chosen: boolean; /** 掛在邊上的數。 */ tag?: string }[]
}

/** 每一步的動畫只佔播放間隔的這個比例，連續播放時才有停頓可讀。 */
export const STEP_SHARE = 0.86

/** 情境道具場景的輸入。 */
export interface PropSceneProps<K extends StageProp['kind']> {
  prop: Extract<StageProp, { kind: K }>
  /** 參數台選中的零件（物品、石堆、字元、格子），畫面同步圈出來。 */
  selected: number | null
  step: number
  stepMs: number
}

/** 字珠零件的編號：第一串從 0 起，第二串從這裡起。 */
export const SECOND_STRING = 12
