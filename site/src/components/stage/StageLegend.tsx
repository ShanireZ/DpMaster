/** 狀態圖例：顏色與線型固定，說法由各演示決定。 */
export function StageLegend({
  current = '当前计算',
  source = '依赖来源',
  chosen = '被选转移',
  settled = '已确定',
}: { current?: string; source?: string; chosen?: string; settled?: string }) {
  return (
    <div className="stage-bar__legend">
      <span><i data-role="current" /> {current}</span>
      <span><i data-role="source" /> {source}</span>
      <span><i data-role="chosen" /> {chosen}</span>
      <span><i /> {settled}</span>
    </div>
  )
}
