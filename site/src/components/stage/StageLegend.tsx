/** 狀態圖例：顏色與線型固定，說法由各演示決定；用不到的傳 null。 */
export function StageLegend({
  current = '当前计算',
  source = '依赖来源',
  chosen = '被选转移',
  settled = '已确定',
}: { current?: string | null; source?: string | null; chosen?: string | null; settled?: string | null }) {
  return (
    <div className="stage-bar__legend">
      {current && <span><i data-role="current" /> {current}</span>}
      {source && <span><i data-role="source" /> {source}</span>}
      {chosen && <span><i data-role="chosen" /> {chosen}</span>}
      {settled && <span><i /> {settled}</span>}
    </div>
  )
}
