import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useTheme } from '../theme/ThemeContext'
import ShaderField from '../components/notfound/ShaderField'
import GridSolver from '../components/notfound/GridSolver'
import './notfound.css'

/**
 * 404 · 越界的狀態。
 * 把「頁面不存在」雙關成 DP 的「狀態不可達」。
 * 背景 WebGL 流場 + Canvas DP 填表與斷裂路徑（往返播放：正放填表→斷裂→倒放收回）。
 */
export default function NotFound() {
  const { theme } = useTheme()
  return (
    <div className="nf">
      <ShaderField key={theme} theme={theme} />
      <GridSolver theme={theme} />

      <div className="nf__stage">
        <span className="nf__badge">HTTP 404 · Out of Bounds</span>

        <div className="nf__code" aria-hidden="true">
          <span>4</span>
          <span>0</span>
          <span>4</span>
        </div>

        <div className="nf__eq" aria-hidden="true">
          <span>
            <i>f</i>[<i>page</i>]&nbsp;=&nbsp;<b>−∞</b>
          </span>
          <span>
            <i>state</i>&nbsp;∉&nbsp;reachable
          </span>
        </div>

        <h1 className="nf__title">状态不可达 · 页面越界</h1>

        <p className="nf__desc">你请求的状态不在 DP 表的可达集合里。</p>

        <div className="nf__cta">
          <Link to="/" className="nf-btn nf-btn--primary">
            <ArrowLeft size={18} /> 回到 dp[0][0]
          </Link>
        </div>
      </div>
    </div>
  )
}
