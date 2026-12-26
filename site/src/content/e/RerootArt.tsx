// E 換根 DP 講解用插圖（on-brand SVG，隨 [data-part='e'] 的灰紫強調色變色）。
// 畫法仿 KnapsackArt：節點=circle、邊=line，顏色只用設計權杖。

// —— 小工具：一個樹節點圓 ——
function Node({
  x,
  y,
  label,
  sub,
  variant = 'plain',
  r = 19,
}: {
  x: number
  y: number
  label: string
  sub?: string
  variant?: 'plain' | 'root' | 'in' | 'out' | 'best'
  r?: number
}) {
  const style = {
    plain: { fill: 'var(--surface-3)', stroke: 'var(--border-strong)', sw: 1.5, tx: 'var(--text-1)' },
    root: { fill: 'var(--accent-1)', stroke: 'var(--accent-1)', sw: 2.5, tx: 'var(--text-on-accent)' },
    in: {
      fill: 'color-mix(in srgb, var(--viz-source) 16%, var(--surface-3))',
      stroke: 'var(--viz-source)',
      sw: 2,
      tx: 'var(--text-1)',
    },
    out: {
      fill: 'color-mix(in srgb, var(--accent-1) 12%, var(--surface-3))',
      stroke: 'color-mix(in srgb, var(--accent-1) 55%, var(--border-strong))',
      sw: 1.8,
      tx: 'var(--text-1)',
    },
    best: {
      fill: 'color-mix(in srgb, var(--viz-chosen) 18%, var(--surface-3))',
      stroke: 'var(--viz-chosen)',
      sw: 2.4,
      tx: 'var(--text-1)',
    },
  }[variant]
  return (
    <g transform={`translate(${x},${y})`}>
      <circle r={r} fill={style.fill} stroke={style.stroke} strokeWidth={style.sw} />
      <text y={sub ? -3 : 5} textAnchor="middle" fontSize="13.5" fontWeight="700" fill={style.tx}>
        {label}
      </text>
      {sub && (
        <text y="13" textAnchor="middle" fontSize="9" className="mono" fill={style.tx}>
          {sub}
        </text>
      )}
    </g>
  )
}

function Edge({ x1, y1, x2, y2, on = false }: { x1: number; y1: number; x2: number; y2: number; on?: boolean }) {
  return (
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke={on ? 'var(--accent-1)' : 'var(--border-strong)'}
      strokeWidth={on ? 3 : 1.8}
      strokeLinecap="round"
    />
  )
}

// ============ 圖 1：為什麼暴力 O(n²)——每個點各跑一遍 BFS ============
export function BruteFigure() {
  // 三份「同一棵小樹、不同根」的縮略圖，示意「每個點都從頭算一遍」
  const mini = (ox: number, rootIdx: number, label: string) => {
    const pos = [
      { x: 40, y: 16 },
      { x: 16, y: 54 },
      { x: 64, y: 54 },
    ]
    const edges = [
      [0, 1],
      [0, 2],
    ]
    return (
      <g transform={`translate(${ox},0)`}>
        {edges.map(([a, b], i) => (
          <Edge key={i} x1={pos[a].x} y1={pos[a].y} x2={pos[b].x} y2={pos[b].y} />
        ))}
        {pos.map((p, i) => (
          <Node key={i} x={p.x} y={p.y} label={`${i + 1}`} variant={i === rootIdx ? 'root' : 'plain'} r={13} />
        ))}
        <text x="40" y="92" textAnchor="middle" fontSize="11" fill="var(--text-2)">
          {label}
        </text>
      </g>
    )
  }
  return (
    <svg viewBox="0 0 560 130" role="img" aria-label="暴力：每个点各自从头跑一遍，共 n 遍">
      {mini(30, 0, '以 1 为根：BFS')}
      {mini(190, 1, '以 2 为根：再 BFS')}
      {mini(350, 2, '以 3 为根：又 BFS')}
      <g transform="translate(470,50)">
        <text x="0" y="0" fontSize="13" fill="var(--text-2)">
          …共 n 遍
        </text>
        <text x="0" y="22" fontSize="15" className="mono" fill="var(--viz-invalid)">
          O(n²)
        </text>
      </g>
    </svg>
  )
}

// ============ 圖 2：兩遍掃描骨架（Pass1 後序求 sz、Pass2 前序換根） ============
// inOut：同一副骨架用在「子樹內外合併」時，兩遍算的是 down 與 up。
export function TwoPassFigure({ inOut = false }: { inOut?: boolean }) {
  // 一棵 7 點樹的座標（根在上）
  const pos = [
    { x: 210, y: 30 }, // 1 (root)
    { x: 120, y: 96 }, // 2
    { x: 300, y: 96 }, // 3
    { x: 70, y: 162 }, // 4
    { x: 168, y: 162 }, // 5
    { x: 252, y: 162 }, // 6
    { x: 348, y: 162 }, // 7
  ]
  const edges = [
    [0, 1],
    [0, 2],
    [1, 3],
    [1, 4],
    [2, 5],
    [2, 6],
  ]
  return (
    <svg viewBox="0 0 640 214" role="img" aria-label={inOut ? '两遍 DFS：第一遍后序求 down，第二遍前序传 up' : '换根两遍 DFS：第一遍后序求子树大小，第二遍前序换根'}>
      <defs>
        <marker id="rr-up" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="var(--viz-source)" />
        </marker>
        <marker id="rr-dn" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="var(--accent-1)" />
        </marker>
      </defs>
      {edges.map(([a, b], i) => (
        <Edge key={i} x1={pos[a].x} y1={pos[a].y} x2={pos[b].x} y2={pos[b].y} />
      ))}
      {pos.map((p, i) => (
        <Node key={i} x={p.x} y={p.y} label={`${i + 1}`} variant={i === 0 ? 'root' : 'plain'} />
      ))}
      {/* Pass1 上行箭頭（葉→根） */}
      <path d="M92 150 Q60 124 108 104" fill="none" stroke="var(--viz-source)" strokeWidth="2" markerEnd="url(#rr-up)" />
      <text x="44" y="128" fontSize="11" fill="var(--viz-source)">
        第一遍
      </text>
      <text x="44" y="142" fontSize="10" fill="var(--viz-source)">
        {inOut ? '后序求 down' : '后序求 sz'}
      </text>
      {/* Pass2 下行箭頭（根→子換根） */}
      <path d="M300 116 Q340 138 322 150" fill="none" stroke="var(--accent-1)" strokeWidth="2" markerEnd="url(#rr-dn)" />
      <text x="470" y="80" fontSize="11" fill="var(--accent-1)">
        第二遍
      </text>
      <text x="470" y="94" fontSize="10" fill="var(--accent-1)">
        {inOut ? '前序传 up' : '前序换根'}
      </text>
      <text x="470" y="120" fontSize="10.5" className="mono" fill="var(--viz-chosen)">
        合计 O(n)
      </text>
    </svg>
  )
}

// ============ 圖 3：換根系數 = n − 2·sz（子樹內近 1、子樹外遠 1） ============
// weighted：點權、邊權都有時，人數與路長各自換成 sz[v]、W − sz[v] 與 w。
export function CoefFigure({ weighted = false }: { weighted?: boolean }) {
  return (
    <svg viewBox="0 0 620 264" role="img" aria-label={weighted ? '根沿长 w 的边从 u 挪到 v：v 那侧每人近 w，其余每人远 w' : '根从 u 挪到子 v：子树内每点近 1，子树外每点远 1'}>
      <defs>
        <marker id="rr-mv" markerWidth="9" markerHeight="9" refX="7" refY="3.2" orient="auto">
          <path d="M0,0 L7,3.2 L0,6.4 Z" fill="var(--accent-1)" />
        </marker>
      </defs>
      {/* u 與 v 兩點 + 邊 */}
      <Edge x1={200} y1={60} x2={200} y2={140} on />
      <Node x={200} y={60} label="u" variant="plain" r={22} />
      <Node x={200} y={140} label="v" variant="root" r={22} />
      <path d="M240 100 L286 100" stroke="var(--accent-1)" strokeWidth="2.4" markerEnd="url(#rr-mv)" />
      <text x="263" y="90" textAnchor="middle" fontSize="11" fill="var(--accent-1)">
        根 u→v
      </text>

      {/* 子樹內（v 一側）氣泡：近 1 */}
      <g transform="translate(120,150)">
        <ellipse
          cx="80"
          cy="34"
          rx="96"
          ry="44"
          fill="color-mix(in srgb, var(--viz-source) 10%, transparent)"
          stroke="var(--viz-source)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <text x="80" y="30" textAnchor="middle" fontSize="12.5" fill="var(--viz-source)">
          {weighted ? 'v 的子树 · sz[v] 个人' : 'v 的子树 · sz[v] 个点'}
        </text>
        <text x="80" y="50" textAnchor="middle" fontSize="12" className="mono" fill="var(--viz-source)">
          {weighted ? '每人 −w（更近）' : '每点 −1（更近）'}
        </text>
      </g>

      {/* 子樹外（u 一側）氣泡：遠 1 */}
      <g transform="translate(330,20)">
        <ellipse
          cx="120"
          cy="40"
          rx="128"
          ry="46"
          fill="color-mix(in srgb, var(--accent-1) 8%, transparent)"
          stroke="color-mix(in srgb, var(--accent-1) 55%, var(--border-strong))"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <text x="120" y="34" textAnchor="middle" fontSize="12.5" fill="var(--accent-1)">
          {weighted ? '其余 W − sz[v] 个人' : '其余 n − sz[v] 个点'}
        </text>
        <text x="120" y="54" textAnchor="middle" fontSize="12" className="mono" fill="var(--accent-1)">
          {weighted ? '每人 +w（更远）' : '每点 +1（更远）'}
        </text>
      </g>

      {/* 結論條 */}
      <g transform="translate(66,238)">
        <rect
          width="428"
          height="20"
          rx="10"
          fill="color-mix(in srgb, var(--viz-chosen) 12%, var(--surface-2))"
          stroke="color-mix(in srgb, var(--viz-chosen) 40%, transparent)"
          strokeWidth="1"
        />
        <text x="214" y="14" textAnchor="middle" fontSize="12" className="mono" fill="var(--text-1)">
          {weighted ? 'f[v] = f[u] + w·(W − 2·sz[v])' : 'f[v] = f[u] + (n − sz[v]) − sz[v] = f[u] + n − 2·sz[v]'}
        </text>
      </g>
    </svg>
  )
}

// ============ 圖 4：距離和場景（帶權，會議/奶牛聚會） ============
export function DistSetupFigure() {
  const pos = [
    { x: 100, y: 40, w: 2 },
    { x: 250, y: 40, w: 5 },
    { x: 400, y: 40, w: 1 },
    { x: 175, y: 130, w: 3 },
    { x: 325, y: 130, w: 4 },
  ]
  const edges = [
    [0, 3],
    [1, 3],
    [1, 4],
    [2, 4],
  ]
  return (
    <svg viewBox="0 0 520 180" role="img" aria-label="带点权的树：每个村庄有人数，求集合点使总距离最小">
      {edges.map(([a, b], i) => (
        <Edge key={i} x1={pos[a].x} y1={pos[a].y} x2={pos[b].x} y2={pos[b].y} />
      ))}
      {pos.map((p, i) => (
        <Node key={i} x={p.x} y={p.y} label={`${i + 1}`} sub={`×${p.w}`} variant={i === 1 ? 'best' : 'plain'} r={21} />
      ))}
      <text x="250" y="172" textAnchor="middle" fontSize="11.5" fill="var(--viz-chosen)">
        绿圈是最优集合点：人数 × 距离的总和最小
      </text>
      <text x="512" y="24" textAnchor="end" fontSize="11" fill="var(--text-3)">
        ×w 是该点
      </text>
      <text x="512" y="39" textAnchor="end" fontSize="11" fill="var(--text-3)">
        的人数
      </text>
    </svg>
  )
}

// ============ 圖 5：子樹內 down + 子樹外 up ============
// mode='max'：偏心距也拆成同樣兩段，只是合併時取較大的一支。
export function InOutFigure({ mode = 'sum' }: { mode?: 'sum' | 'max' }) {
  const max = mode === 'max'
  return (
    <svg viewBox="0 0 560 222" role="img" aria-label={max ? '偏心距取向下最长链与向上最长链中较大的' : '每点距离和 = 子树内 down 加子树外 up'}>
      {/* 中心點 u */}
      <Node x={280} y={104} label="u" variant="root" r={24} />
      {/* 向下（子樹內）三叉 */}
      <Edge x1={280} y1={104} x2={210} y2={170} on />
      <Edge x1={280} y1={104} x2={280} y2={178} on />
      <Edge x1={280} y1={104} x2={350} y2={170} on />
      <Node x={210} y={176} label="" variant="in" r={12} />
      <Node x={280} y={184} label="" variant="in" r={12} />
      <Node x={350} y={176} label="" variant="in" r={12} />
      {/* 向上（子樹外）父方向 */}
      <Edge x1={280} y1={104} x2={280} y2={40} />
      <Node x={280} y={32} label="p" variant="out" r={16} />
      {/* down 氣泡 */}
      <g transform="translate(150,150)">
        <ellipse
          cx="130"
          cy="30"
          rx="140"
          ry="42"
          fill="color-mix(in srgb, var(--viz-source) 8%, transparent)"
          stroke="var(--viz-source)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <text x="130" y="66" textAnchor="middle" fontSize="12" fill="var(--viz-source)">
          {max ? '向下最长链 down[u]' : '子树内 down[u]'}
        </text>
      </g>
      {/* up 標註 */}
      <g transform="translate(300,20)">
        <text x="0" y="10" fontSize="12" fill="var(--accent-1)">
          {max ? '向上最长链 up[u]（父亲方向）' : '子树外 up[u]（父亲方向）'}
        </text>
        <text x="0" y="27" fontSize="11" fill="var(--text-2)">
          {max ? '父亲的最长链，避开自己这一支' : '父亲的全部，减去自己子树那一份'}
        </text>
        <text x="0" y="44" fontSize="11" fill="var(--text-2)">
          第二遍前序由父亲传给孩子
        </text>
      </g>
      {/* 合併條 */}
      <g transform="translate(70,2)">
        <rect
          width="200"
          height="20"
          rx="10"
          fill="color-mix(in srgb, var(--viz-chosen) 12%, var(--surface-2))"
          stroke="color-mix(in srgb, var(--viz-chosen) 40%, transparent)"
          strokeWidth="1"
        />
        <text x="100" y="14" textAnchor="middle" fontSize="11.5" className="mono" fill="var(--text-1)">
          {max ? 'ecc[u] = max(down[u], up[u])' : 'dist[u] = down[u] + up[u]'}
        </text>
      </g>
    </svg>
  )
}

// ============ 圖 6：偏心距 / 樹的中心（每點到最遠點） ============
export function EccentricityFigure() {
  // 一條主鏈 + 一個分支，標出每點「到最遠點距離」= 偏心距
  const pos = [
    { x: 60, y: 100 },
    { x: 160, y: 100 },
    { x: 260, y: 100 },
    { x: 360, y: 100 },
    { x: 460, y: 100 },
    { x: 260, y: 40 }, // 分支
  ]
  const edges = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [2, 5],
  ]
  const ecc = [4, 3, 2, 3, 4, 3] // 每點偏心距（到最遠點邊數）
  return (
    <svg viewBox="0 0 540 170" role="img" aria-label="每个点的偏心距是它到最远点的距离，最小者是树的中心">
      {edges.map(([a, b], i) => (
        <Edge key={i} x1={pos[a].x} y1={pos[a].y} x2={pos[b].x} y2={pos[b].y} />
      ))}
      {pos.map((p, i) => (
        <Node
          key={i}
          x={p.x}
          y={p.y}
          label={`${i + 1}`}
          sub={`e${ecc[i]}`}
          variant={ecc[i] === 2 ? 'best' : 'plain'}
          r={20}
        />
      ))}
      <text x="215" y="150" fontSize="11.5" fill="var(--viz-chosen)">
        绿圈是树的中心：偏心距最小，为 2
      </text>
      <text x="512" y="150" textAnchor="end" fontSize="10.5" className="mono" fill="var(--text-3)">
        e = 偏心距
      </text>
      {/* 直徑標註：1↔5 長度 4 */}
      <path
        d="M60 128 Q260 152 460 128"
        fill="none"
        stroke="var(--accent-1)"
        strokeWidth="1.5"
        strokeDasharray="5 4"
      />
      <text x="70" y="150" fontSize="10.5" fill="var(--accent-1)">
        直径从 1 到 5，长 4
      </text>
    </svg>
  )
}
