// G 部分（狀壓 DP）講解用插圖：on-brand SVG，隨強調色變色。
// 核心是可重複使用的「位元點陣」BitLattice——多頁共用：n 個方塊，亮=1 / 滅=0，附二進位標註。

/** 可重複使用位元點陣：把一個集合畫成 n 個方塊（亮=在集合內 / 滅=不在），下方標出二進位串。
 *  bits[0] 是最低位（右起第 1 個格），與程式碼裡 `mask & (1<<i)` 的 i 對應；繪製時最高位在左，符合書寫習慣。 */
export function BitLattice({
  bits,
  labels,
  cell = 34,
  gap = 7,
  showBinary = true,
  highlight,
}: {
  bits: number[] // 每位 0/1，bits[i] 對應第 i 位（i=0 最低位）
  labels?: string[] // 每格頂端可選標註（如元素名 / 城市號），按位 i 給
  cell?: number
  gap?: number
  showBinary?: boolean
  highlight?: number[] // 要描邊強調的位下標
}) {
  const n = bits.length
  const hl = new Set(highlight ?? [])
  const totalW = n * cell + (n - 1) * gap
  const topPad = labels ? 20 : 6
  const botPad = showBinary ? 26 : 6
  const H = topPad + cell + botPad
  // 視覺最高位在左：位 i 畫在第 (n-1-i) 列
  const colX = (i: number) => (n - 1 - i) * (cell + gap)
  return (
    <svg viewBox={`0 0 ${Math.max(totalW, 40)} ${H}`} width={totalW} height={H} role="img" aria-label="比特点阵">
      {bits.map((b, i) => {
        const on = b === 1
        const emph = hl.has(i)
        return (
          <g key={i} transform={`translate(${colX(i)},${topPad})`}>
            {labels && labels[i] != null && (
              <text x={cell / 2} y={-7} textAnchor="middle" fontSize="10.5" className="mono" fill="var(--text-3)">
                {labels[i]}
              </text>
            )}
            <rect
              width={cell}
              height={cell}
              rx="7"
              fill={on ? 'color-mix(in srgb, var(--accent-1) 30%, var(--surface-3))' : 'var(--surface-3)'}
              stroke={emph ? 'var(--viz-current)' : on ? 'var(--accent-2)' : 'var(--border-strong)'}
              strokeWidth={emph ? 2.6 : 1.6}
            />
            <text
              x={cell / 2}
              y={cell / 2 + 6}
              textAnchor="middle"
              fontSize="16"
              fontWeight="700"
              className="mono"
              fill={on ? 'var(--accent-1)' : 'var(--text-3)'}
            >
              {b}
            </text>
            {showBinary && (
              <text x={cell / 2} y={cell + 18} textAnchor="middle" fontSize="10" className="mono" fill="var(--text-3)">
                {`2^${i}`}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

// ============ board 頁：棋盤 / 輪廓狀壓 ============

// 一行棋盤 → 二進位串：把「哪些列放了棋子」壓成一個整數。
export function RowToMaskFigure() {
  const row = [1, 0, 1, 0, 0] // 列 1、3 放王（從左到右展示）
  const cell = 46
  const gap = 8
  const x0 = 40
  const y0 = 26
  const bx = 40
  const by = 128
  return (
    <svg viewBox="0 0 520 210" role="img" aria-label="一行棋盘压成二进制 mask">
      <defs>
        <marker id="b-r2m" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="var(--text-3)" />
        </marker>
      </defs>
      <text x={x0} y={16} fontSize="12" fill="var(--text-2)">
        棋盘的一行（放 / 不放）
      </text>
      {row.map((v, c) => (
        <g key={c} transform={`translate(${x0 + c * (cell + gap)},${y0})`}>
          <rect
            width={cell}
            height={cell}
            rx="9"
            fill={v ? 'color-mix(in srgb, var(--accent-1) 26%, var(--surface-3))' : 'var(--surface-3)'}
            stroke={v ? 'var(--accent-2)' : 'var(--border-strong)'}
            strokeWidth="1.6"
          />
          {v === 1 && <circle cx={cell / 2} cy={cell / 2} r="12" fill="var(--accent-1)" />}
        </g>
      ))}
      <path d={`M ${x0 + 130} 96 L ${x0 + 130} ${by - 8}`} stroke="var(--text-3)" strokeWidth="2" markerEnd="url(#b-r2m)" />
      <text x={x0 + 150} y={112} fontSize="12" fill="var(--text-2)">
        压成一个整数 mask
      </text>
      {/* 二進位串：最高位在左 → 列 5..1；這裡列 1、3 有子 */}
      {[0, 0, 1, 0, 1].map((b, k) => (
        <g key={k} transform={`translate(${bx + k * (cell + gap)},${by})`}>
          <rect width={cell} height={cell} rx="9" fill="var(--surface-3)" stroke="var(--border-strong)" strokeWidth="1.4" />
          <text x={cell / 2} y={cell / 2 + 7} textAnchor="middle" fontSize="19" fontWeight="700" className="mono" fill={b ? 'var(--accent-1)' : 'var(--text-3)'}>
            {b}
          </text>
        </g>
      ))}
      <text x={bx + 270} y={by + 30} fontSize="14" className="mono" fill="var(--text-1)">
        00101₂ = 5
      </text>
    </svg>
  )
}

// 行內 / 行間合法性判定：x&(x<<1) 查同行相鄰、x&y 查上下相鄰。
export function BoardCheckFigure() {
  const cell = 40
  const gap = 7
  const rowY = 44
  const nextY = 44 + cell + 30
  const x0 = 250
  const mid = (c: number) => x0 + c * (cell + gap) + cell / 2
  const draw = (bits: number[], y: number, lit: string, dark: string) =>
    bits.map((b, c) => (
      <g key={`${y}-${c}`} transform={`translate(${x0 + c * (cell + gap)},${y})`}>
        <rect
          width={cell}
          height={cell}
          rx="8"
          fill={b ? lit : dark}
          stroke={b ? 'var(--accent-2)' : 'var(--border-strong)'}
          strokeWidth="1.5"
        />
        {b === 1 && <circle cx={cell / 2} cy={cell / 2} r="10" fill="var(--accent-1)" />}
      </g>
    ))
  return (
    <svg viewBox="0 0 560 168" role="img" aria-label="行内相邻与行间相邻的位运算判定">
      {/* 上一行 y=01010（列 2、4）：行內合法 */}
      <text x="20" y={rowY + 18} fontSize="13" fontWeight="600" fill="var(--viz-chosen)">
        行内 ✓
      </text>
      <text x="20" y={rowY + 36} fontSize="11" className="mono" fill="var(--text-3)">
        y&amp;(y&lt;&lt;1)=0
      </text>
      {draw([0, 1, 0, 1, 0], rowY, 'color-mix(in srgb, var(--accent-1) 26%, var(--surface-3))', 'var(--surface-3)')}
      {/* 本行 x=10010（列 2、5）：正上方與左上方都有王 */}
      <text x="20" y={nextY + 18} fontSize="13" fontWeight="600" fill="var(--viz-invalid)">
        行间 ✗
      </text>
      <text x="20" y={nextY + 36} fontSize="11" className="mono" fill="var(--viz-invalid)">
        x&amp;y≠0
      </text>
      {draw([0, 1, 0, 0, 1], nextY, 'color-mix(in srgb, var(--viz-invalid) 22%, var(--surface-3))', 'var(--surface-3)')}
      {/* 衝突連線：列 2 對列 2（正上方）、列 4 對列 5（左上方） */}
      {[[1, 1], [3, 4]].map(([above, below]) => (
        <line
          key={below}
          x1={mid(above)}
          y1={rowY + cell}
          x2={mid(below)}
          y2={nextY}
          stroke="var(--viz-invalid)"
          strokeWidth="2"
          strokeDasharray="3 3"
        />
      ))}
      <text x={x0} y={rowY - 6} fontSize="11" fill="var(--text-3)">
        上一行 y
      </text>
      <text x={x0} y={nextY - 6} fontSize="11" fill="var(--text-3)">
        本行 x（同列或斜角都算冲突）
      </text>
    </svg>
  )
}

// 炮兵：攻擊隔兩格 → 狀態必須同時記住「前兩行」。
export function CannonTwoRowFigure() {
  const cell = 30
  const gap = 5
  const x0 = 60
  const rows = [
    { y: 22, label: 'i−2 行', bits: [1, 0, 0, 0, 1, 0], dim: false },
    { y: 74, label: 'i−1 行', bits: [0, 0, 1, 0, 0, 0], dim: false },
    { y: 126, label: 'i 行 (?)', bits: [0, 1, 0, 0, 0, 1], dim: true },
  ]
  return (
    <svg viewBox="0 0 470 176" role="img" aria-label="炮兵阵地需要记住前两行状态">
      {rows.map((r, ri) => (
        <g key={ri}>
          <text x="10" y={r.y + cell / 2 + 5} fontSize="11" className="mono" fill={r.dim ? 'var(--accent-1)' : 'var(--text-3)'}>
            {r.label}
          </text>
          {r.bits.map((b, c) => (
            <g key={c} transform={`translate(${x0 + c * (cell + gap)},${r.y})`}>
              <rect
                width={cell}
                height={cell}
                rx="6"
                fill={b ? 'color-mix(in srgb, var(--accent-1) 26%, var(--surface-3))' : 'var(--surface-3)'}
                stroke={r.dim ? 'var(--viz-current)' : b ? 'var(--accent-2)' : 'var(--border-strong)'}
                strokeWidth={r.dim ? 2 : 1.4}
                strokeDasharray={r.dim ? '4 3' : undefined}
              />
              {b === 1 && <circle cx={cell / 2} cy={cell / 2} r="8" fill="var(--accent-1)" />}
            </g>
          ))}
        </g>
      ))}
      <text x={x0 + 210} y={48} fontSize="11.5" fill="var(--text-2)">
        新行要同时避开
      </text>
      <text x={x0 + 210} y={90} fontSize="11.5" fill="var(--text-2)">
        i−1 与 i−2 两行
      </text>
      <text x={x0 + 210} y={140} fontSize="11" className="mono" fill="var(--text-3)">
        状态 = 最近两行的 mask
      </text>
    </svg>
  )
}

// ============ tsp 頁：集合狀壓 / TSP ============

// TSP 狀態 dp[S][i]：已訪問集合 S（點陣）+ 當前停在點 i（旗標）。
export function TspStateFigure() {
  return (
    <svg viewBox="0 0 560 150" role="img" aria-label="TSP 状态 dp[S][i] 的两个维度">
      <g transform="translate(20,20)">
        <text x="0" y="0" fontSize="12.5" fill="var(--text-2)">
          维度一：已访问集合 S（用点阵表示）
        </text>
        {/* 顯示順序：最高位在左 → 點 3、2、1、0；S=1011 故點 0、1、3 亮 */}
        {[1, 0, 1, 1].map((bit, k) => (
          <g key={k} transform={`translate(${k * 44},14)`}>
            <rect
              width="38"
              height="38"
              rx="8"
              fill={bit ? 'color-mix(in srgb, var(--accent-1) 28%, var(--surface-3))' : 'var(--surface-3)'}
              stroke={bit ? 'var(--accent-2)' : 'var(--border-strong)'}
              strokeWidth="1.5"
            />
            <text x="19" y="25" textAnchor="middle" fontSize="16" fontWeight="700" className="mono" fill={bit ? 'var(--accent-1)' : 'var(--text-3)'}>
              {bit}
            </text>
            <text x="19" y="52" textAnchor="middle" fontSize="9.5" className="mono" fill="var(--text-3)">
              {3 - k}
            </text>
          </g>
        ))}
        <text x="0" y="82" fontSize="12" className="mono" fill="var(--text-1)">
          S = 1011 → 走过点 0、1、3
        </text>
      </g>
      <line x1="290" y1="24" x2="290" y2="118" stroke="var(--border)" strokeWidth="1.5" />
      <g transform="translate(320,20)">
        <text x="0" y="0" fontSize="12.5" fill="var(--text-2)">
          维度二：当前停在点 i
        </text>
        <g transform="translate(60,20)">
          <circle cx="0" cy="20" r="18" fill="var(--accent-1)" stroke="var(--accent-2)" strokeWidth="1.5" />
          <text x="0" y="25" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--text-on-accent)">
            i=3
          </text>
        </g>
        <text x="0" y="82" fontSize="12" className="mono" fill="var(--text-1)">
          dp[1011][3] = 12
        </text>
      </g>
    </svg>
  )
}

// TSP 轉移：從 dp[S][i] 走向未訪問點 j，S 裡點亮第 j 位。
export function TspTransFigure() {
  const dot = (x: number, y: number, id: number, on: boolean, cur = false) => (
    <g transform={`translate(${x},${y})`}>
      <circle
        r="19"
        fill={cur ? 'var(--accent-1)' : on ? 'color-mix(in srgb, var(--accent-1) 22%, var(--surface-3))' : 'var(--surface-3)'}
        stroke={cur ? 'var(--accent-2)' : on ? 'var(--accent-2)' : 'var(--border-strong)'}
        strokeWidth={cur ? 2.2 : 1.5}
      />
      <text y="5" textAnchor="middle" fontSize="14" fontWeight="700" fill={cur ? 'var(--text-on-accent)' : on ? 'var(--accent-1)' : 'var(--text-3)'}>
        {id}
      </text>
    </g>
  )
  return (
    <svg viewBox="0 0 560 190" role="img" aria-label="TSP 从当前点走向未访问点的转移">
      <defs>
        <marker id="tsp-ar" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="var(--viz-chosen)" />
        </marker>
      </defs>
      <text x="20" y="20" fontSize="12.5" fill="var(--text-2)">
        走过点 0、1，停在点 1；下一步可以去点 2 或点 3
      </text>
      {/* 已訪問 0,1（點亮），當前 1 */}
      {dot(70, 90, 0, true)}
      {dot(160, 60, 1, false, true)}
      {/* 候選 2,3 */}
      {dot(320, 60, 2, false)}
      {dot(360, 140, 3, false)}
      <line x1="178" y1="66" x2="300" y2="62" stroke="var(--viz-chosen)" strokeWidth="2.4" markerEnd="url(#tsp-ar)" />
      <line x1="176" y1="76" x2="342" y2="132" stroke="var(--viz-source)" strokeWidth="1.8" strokeDasharray="4 3" markerEnd="url(#tsp-ar)" />
      <text x="230" y="48" fontSize="11" className="mono" fill="var(--viz-chosen)">
        +dist(1,2)
      </text>
      <g transform="translate(400,54)">
        <rect width="150" height="80" rx="10" fill="var(--surface-2)" stroke="var(--border-strong)" strokeWidth="1.4" />
        <text x="12" y="24" fontSize="11.5" className="mono" fill="var(--text-1)">
          新状态：
        </text>
        <text x="12" y="46" fontSize="11.5" className="mono" fill="var(--text-1)">
          S ∪ {'{2}'} = 0111
        </text>
        <text x="12" y="66" fontSize="11.5" className="mono" fill="var(--accent-1)">
          dp[0111][2]
        </text>
      </g>
    </svg>
  )
}

// 開環 vs 閉環 TSP：Hamilton 路徑不回起點；售貨員必須回到起點。
export function OpenClosedFigure() {
  // 同一批點、位置固定；開環與閉環的最優次序不同
  const ring = (cx: number, cy: number, route: number[], close: boolean) => {
    const pts = [
      [cx - 30, cy + 28],
      [cx + 30, cy + 28],
      [cx + 30, cy - 28],
      [cx - 30, cy - 28],
    ]
    const stops = close ? [...route, route[0]] : route
    const lines = stops.slice(1).map((to, k) => {
      const a = pts[stops[k]]
      const b = pts[to]
      const back = close && k === route.length - 1
      return (
        <line
          key={k}
          x1={a[0]}
          y1={a[1]}
          x2={b[0]}
          y2={b[1]}
          stroke={back ? 'var(--viz-chosen)' : 'var(--accent-2)'}
          strokeWidth={back ? 2.8 : 2}
          strokeDasharray={back ? '5 3' : undefined}
        />
      )
    })
    return (
      <g>
        {lines}
        {pts.map((p, k) => (
          <g key={k} transform={`translate(${p[0]},${p[1]})`}>
            <circle r="13" fill={k === 0 ? 'var(--accent-1)' : 'var(--surface-3)'} stroke="var(--accent-2)" strokeWidth="1.6" />
            <text y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill={k === 0 ? 'var(--text-on-accent)' : 'var(--text-1)'}>
              {k}
            </text>
          </g>
        ))}
      </g>
    )
  }
  return (
    <svg viewBox="0 0 460 190" role="img" aria-label="开环 Hamilton 路径与闭环售货员回路的区别">
      <text x="70" y="20" textAnchor="middle" fontSize="12.5" fontWeight="600" fill="var(--text-2)">
        开环：Hamilton 路径
      </text>
      <g transform="translate(0,20)">{ring(90, 90, [0, 3, 2, 1], false)}</g>
      <text x="90" y="185" textAnchor="middle" fontSize="11" fill="var(--text-3)">
        min dp[1111][i]
      </text>
      <line x1="230" y1="30" x2="230" y2="160" stroke="var(--border)" strokeWidth="1.5" />
      <text x="350" y="20" textAnchor="middle" fontSize="12.5" fontWeight="600" fill="var(--text-2)">
        闭环：售货员回路
      </text>
      <g transform="translate(270,20)">{ring(90, 90, [0, 1, 2, 3], true)}</g>
      <text x="360" y="185" textAnchor="middle" fontSize="11" fill="var(--viz-chosen)">
        min(dp[1111][i] + dist(i,0))
      </text>
    </svg>
  )
}

// ============ cover 頁：狀壓 + 覆蓋 ============

// 每個「選擇」覆蓋一批元素 → 壓成一個 mask；若干 mask 並起來填滿全集。
export function CoverMaskFigure() {
  const universe = 5
  const choices = [
    { name: '选择 A', bits: [0, 0, 1, 1, 1] }, // 00111：元素 0、1、2
    { name: '选择 B', bits: [0, 1, 1, 1, 0] }, // 01110：元素 1、2、3
    { name: '选择 C', bits: [1, 1, 0, 0, 0] }, // 11000：元素 3、4
  ]
  const cell = 30
  const gap = 6
  const x0 = 96
  // 與二進位寫法一致：最高位（元素 4）在左
  const draw = (bits: number[], y: number, strong: boolean) =>
    bits.map((b, k) => (
      <g key={k} transform={`translate(${x0 + k * (cell + gap)},${y})`}>
        <rect
          width={cell}
          height={cell}
          rx="6"
          fill={b ? 'color-mix(in srgb, var(--accent-1) 26%, var(--surface-3))' : 'var(--surface-3)'}
          stroke={b ? (strong ? 'var(--viz-chosen)' : 'var(--accent-2)') : 'var(--border-strong)'}
          strokeWidth="1.5"
        />
        <text x={cell / 2} y={cell / 2 + 5} textAnchor="middle" fontSize="13" fontWeight="700" className="mono" fill={b ? 'var(--accent-1)' : 'var(--text-3)'}>
          {b}
        </text>
      </g>
    ))
  return (
    <svg viewBox="0 0 400 226" role="img" aria-label="每个选择盖住的元素压成 mask，A 与 C 按位或填满全集">
      {choices.map((c, ci) => (
        <g key={ci}>
          <text x="16" y={22 + ci * 44 + cell / 2 + 5} fontSize="12" fill="var(--text-2)">
            {c.name}
          </text>
          {draw(c.bits, 22 + ci * 44, false)}
        </g>
      ))}
      <line x1={x0 - 6} y1={22 + 3 * 44 - 4} x2={x0 + universe * (cell + gap) - gap + 2} y2={22 + 3 * 44 - 4} stroke="var(--border-strong)" strokeWidth="1.4" />
      <text x="16" y={22 + 3 * 44 + cell / 2 + 8} fontSize="12" className="mono" fill="var(--viz-chosen)">
        A | C
      </text>
      {draw([1, 1, 1, 1, 1], 22 + 3 * 44 + 4, true)}
      <text x={x0} y={22 + 4 * 44 + 24} fontSize="11.5" className="mono" fill="var(--text-1)">
        = 11111，全集，盖满了
      </text>
    </svg>
  )
}

// ============ subset 頁：枚舉子集 / 計數變形 ============

// 子集枚舉：for(T=S;T;T=(T-1)&S) 依次跳過 S 的所有非空子集。
export function SubsetEnumFigure() {
  // S = 1011（元素 0,1,3）。它的非空子集按枚舉順序：
  const S = [1, 1, 0, 1]
  const subs = [
    [1, 1, 0, 1],
    [0, 1, 0, 1],
    [1, 0, 0, 1],
    [0, 0, 0, 1],
    [1, 1, 0, 0],
    [0, 1, 0, 0],
    [1, 0, 0, 0],
  ]
  const cell = 22
  const gap = 4
  const rowH = 30
  const bx = 130
  const drawMini = (bits: number[], x: number, y: number, dimZero: boolean) =>
    // 繪製列 k 從左到右顯示高位→低位；列 k 對應位下標 i = n-1-k
    Array.from({ length: bits.length }, (_, k) => {
      const i = bits.length - 1 - k
      const bit = bits[i]
      return (
        <g key={k} transform={`translate(${x + k * (cell + gap)},${y})`}>
          <rect
            width={cell}
            height={cell}
            rx="5"
            fill={bit ? 'color-mix(in srgb, var(--accent-1) 28%, var(--surface-3))' : 'var(--surface-3)'}
            stroke={bit ? 'var(--accent-2)' : 'var(--border-strong)'}
            strokeWidth="1.2"
            opacity={dimZero && S[i] === 0 ? 0.35 : 1}
          />
          <text x={cell / 2} y={cell / 2 + 4} textAnchor="middle" fontSize="11" fontWeight="700" className="mono" fill={bit ? 'var(--accent-1)' : 'var(--text-3)'}>
            {bit}
          </text>
        </g>
      )
    })
  return (
    <svg viewBox="0 0 400 306" role="img" aria-label="枚举集合 S 的所有非空子集">
      <text x="16" y="20" fontSize="12.5" fill="var(--text-2)">
        母集 S = 1011（元素 0、1、3）
      </text>
      <g transform="translate(0,6)">
        <text x="16" y={38} fontSize="12" className="mono" fill="var(--text-1)">
          S
        </text>
        {drawMini(S, bx, 26, false)}
      </g>
      <line x1="16" y1="60" x2="384" y2="60" stroke="var(--border)" strokeWidth="1" />
      {subs.map((sub, si) => (
        <g key={si}>
          <text x="16" y={78 + si * rowH + cell / 2} fontSize="11" className="mono" fill="var(--text-3)">
            {si + 1}
          </text>
          {drawMini(sub, bx, 76 + si * rowH, true)}
        </g>
      ))}
      <text x="16" y={78 + subs.length * rowH + 4} fontSize="11" className="mono" fill="var(--text-2)">
        T = (T−1) &amp; S，3 个元素有 2³ − 1 = 7 个非空子集
      </text>
    </svg>
  )
}

// 計數變形：dp[mask][餘數] —— 位掩碼之外再掛一維（如模 d 的餘數）。
export function CountVariantFigure() {
  return (
    <svg viewBox="0 0 440 168" role="img" aria-label="位掩码加附加维的计数状态">
      <g transform="translate(30,30)">
        <text x="0" y="0" fontSize="12.5" fill="var(--text-2)">
          主维：已用数字集合 mask
        </text>
        {/* 顯示列 k：最高位在左（位 2..0）；mask=011 → 數字 1、2 已用 */}
        {[0, 1, 1].map((bit, k) => (
          <g key={k} transform={`translate(${k * 40},14)`}>
            <rect width="34" height="34" rx="7" fill={bit ? 'color-mix(in srgb, var(--accent-1) 28%, var(--surface-3))' : 'var(--surface-3)'} stroke={bit ? 'var(--accent-2)' : 'var(--border-strong)'} strokeWidth="1.5" />
            <text x="17" y="23" textAnchor="middle" fontSize="15" fontWeight="700" className="mono" fill={bit ? 'var(--accent-1)' : 'var(--text-3)'}>
              {bit}
            </text>
          </g>
        ))}
      </g>
      <text x="40" y="118" fontSize="12" className="mono" fill="var(--text-1)">
        mask = 011：用过 1、2
      </text>
      <line x1="240" y1="24" x2="240" y2="140" stroke="var(--border)" strokeWidth="1.5" />
      <g transform="translate(270,30)">
        <text x="0" y="0" fontSize="12.5" fill="var(--text-2)">
          附加维：除以 4 的余数
        </text>
        <g transform="translate(20,16)">
          <rect width="120" height="40" rx="9" fill="color-mix(in srgb, var(--accent-1) 14%, var(--surface-2))" stroke="var(--accent-2)" strokeWidth="1.5" />
          <text x="60" y="26" textAnchor="middle" fontSize="14" className="mono" fill="var(--text-1)">
            余 0 或余 1
          </text>
        </g>
        <text x="-18" y="100" fontSize="11" className="mono" fill="var(--accent-1)">
          dp[011][0] = dp[011][1] = 1
        </text>
      </g>
    </svg>
  )
}

// ============ plug 頁：插頭 DP / 輪廓線 ============

// 輪廓線：處理到某格時，已決區與未決區之間的一條折線，線上每格掛「插頭」連通訊息。
export function ContourFigure() {
  const cols = 4
  const rows = 4
  const cell = 34
  const x0 = 40
  const y0 = 30
  // 處理到第 2 行第 2 列（r=1,c=2）：其上方與左側為已決
  const cutR = 1
  const cutC = 2
  const decided = (r: number, c: number) => r < cutR || (r === cutR && c <= cutC)
  return (
    <svg viewBox="0 0 300 200" role="img" aria-label="轮廓线把网格分成已决与未决两区">
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => {
          const dec = decided(r, c)
          const isCur = r === cutR && c === cutC
          return (
            <g key={`${r}-${c}`} transform={`translate(${x0 + c * cell},${y0 + r * cell})`}>
              <rect
                width={cell - 3}
                height={cell - 3}
                rx="5"
                fill={isCur ? 'color-mix(in srgb, var(--viz-current) 24%, var(--surface-3))' : dec ? 'color-mix(in srgb, var(--accent-1) 16%, var(--surface-3))' : 'var(--surface-3)'}
                stroke={isCur ? 'var(--viz-current)' : dec ? 'var(--accent-2)' : 'var(--border-strong)'}
                strokeWidth={isCur ? 2.2 : 1.3}
              />
            </g>
          )
        }),
      )}
      {/* 輪廓折線 */}
      <polyline
        points={`${x0},${y0 + (cutR + 1) * cell - 1.5} ${x0 + (cutC + 1) * cell - 1.5},${y0 + (cutR + 1) * cell - 1.5} ${x0 + (cutC + 1) * cell - 1.5},${y0 + cutR * cell - 1.5} ${x0 + cols * cell - 1.5},${y0 + cutR * cell - 1.5}`}
        fill="none"
        stroke="var(--viz-source)"
        strokeWidth="3"
      />
      <text x={x0} y={y0 - 10} fontSize="11" fill="var(--accent-1)">
        已决区
      </text>
      <text x={x0 + cols * cell - 70} y={y0 + rows * cell + 16} fontSize="11" fill="var(--text-3)">
        未决区
      </text>
      <text x={x0 + cols * cell - 4} y={y0 + cutR * cell - 8} textAnchor="end" fontSize="10.5" className="mono" fill="var(--viz-source)">
        轮廓线
      </text>
    </svg>
  )
}
