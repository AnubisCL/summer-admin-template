import { useEffect, useState } from 'react'

/** 移动端断点阈值 (px)：lg 以下视为移动端 */
const MOBILE_BREAKPOINT = 992

/**
 * 响应式断点 hook
 * - isMobile: 视口宽度 < 992px
 */
export function useResponsive() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window === 'undefined' ? false : window.innerWidth < MOBILE_BREAKPOINT
  )

  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [])

  return { isMobile }
}
