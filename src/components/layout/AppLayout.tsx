import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import BottomNav from './BottomNav'

/** 페이지 이동 시 맨 위로 스크롤 */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

/**
 * 모바일 앱 비율(최대 480px)로 고정한 셸.
 * 데스크톱에서도 폰 화면처럼 보이게 해서 나중에 Figma 앱 디자인과 맞추기 쉽게 한다.
 */
export default function AppLayout() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col bg-paper sm:border-x sm:border-line">
      <ScrollToTop />
      <main className="flex-1 pb-20">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
