import completeHeroArt from '../../../assets/demo-art/knapsack-complete-instrument-v1.avif'

/**
 * 完全背包的裝飾 Hero：只負責課程氣質，不映射輸入、容量或播放狀態。
 * 教學資料與交互全部留在編輯器和 DPViz 中。
 */
export function KnapsackHero() {
  return (
    <figure className="knapsack-hero" data-variant="complete" data-demo-hero="complete" aria-hidden="true">
      <img
        src={completeHeroArt}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
      />
    </figure>
  )
}
