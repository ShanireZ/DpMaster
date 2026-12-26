import { useLocation, useOutlet } from 'react-router-dom'

export default function RouteStage() {
  const location = useLocation()
  const outlet = useOutlet()

  // 換頁時整頁重新掛載，上一頁的捲動、展開狀態不會留到下一頁。
  return <div className="route-stage" key={location.pathname}>{outlet}</div>
}
