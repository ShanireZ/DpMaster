import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import Magnet from '../components/motion/Magnet'
import { useHeroStage } from '../components/stage/useHeroStage.tsx'
import { loadHomeScene } from '../components/stage/heroScenes.ts'
import HomeMotionController from './HomeMotionController'
import type { AtlasMotion } from './HomeMotionController'
import { StateAtlas } from './StateAtlas.tsx'
import './home.css'

type HeroTheme = 'dark' | 'light'

function readHeroTheme(): HeroTheme {
  if (typeof document === 'undefined') return 'dark'
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

function useHeroTheme() {
  const [theme, setTheme] = useState<HeroTheme>(readHeroTheme)

  useEffect(() => {
    const root = document.documentElement
    const syncTheme = () => setTheme(readHeroTheme())
    const observer = new MutationObserver(syncTheme)
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    syncTheme()
    return () => observer.disconnect()
  }, [])

  return theme
}

/** 立體地形起不來時才用的底圖：兩套主題是兩份不同的美術處理，不能靠濾鏡合成一張。 */
function HeroImage({ theme }: { theme: HeroTheme }) {
  const base = theme === 'light' ? '/og/dpmaster-social-light' : '/og/dpmaster-social'
  return (
    <picture>
      <source
        type="image/avif"
        srcSet={`${base}-760.avif 760w, ${base}.avif 1200w`}
        sizes="100vw"
      />
      <source
        type="image/webp"
        srcSet={`${base}-760.webp 760w, ${base}.webp 1200w`}
        sizes="100vw"
      />
      <img
        className="home-hero__image"
        src={`${base}.jpg`}
        alt=""
        width="1200"
        height="630"
        decoding="async"
      />
    </picture>
  )
}

export default function Home() {
  const rootRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const heroTheme = useHeroTheme()
  const hero = useHeroStage(loadHomeScene, { target: heroRef })
  const atlasMotion = useRef<AtlasMotion>(null)

  return (
    <div ref={rootRef} className="home">
      <HomeMotionController rootRef={rootRef} atlasRef={atlasMotion} />

      <section ref={heroRef} className="home-hero" data-stage={hero.status} aria-labelledby="home-hero-title">
        {hero.status === 'failed' && <HeroImage theme={heroTheme} />}
        <div className="home-hero__stage">{hero.canvas}</div>
        <div className="home-hero__shade" aria-hidden="true" />
        <div className="home-hero__frame">
          <div className="home-hero__content">
            <h1 id="home-hero-title">
              <span className="home-hero__line">
                <span data-home-line>把 DP 变成</span>
              </span>
              {/* 兩行各自成塊；沒有空白的話，讀純文字的搜尋引擎會把兩行黏成一個詞。 */}
              {' '}
              <span className="home-hero__line">
                <span data-home-line>看得见的推演</span>
              </span>
            </h1>
            <p className="home-hero__lead">
              从状态定义到模型迁移，用可改值演示和手算过程建立直觉。
            </p>
            <div className="home-hero__actions">
              <Magnet>
                <Link to="/part/a" className="home-hero__primary">
                  从背包 DP 开始 <ArrowRight size={18} />
                </Link>
              </Magnet>
              <Link to="/method" className="home-hero__secondary">
                先读方法论 <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
        </div>
        {hero.tools}
      </section>

      <StateAtlas motion={atlasMotion} />
    </div>
  )
}
