import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface AppState {
  /** 桌面端侧边栏是否折叠为图标模式 */
  sidebarCollapsed: boolean
  /** 移动端抽屉式菜单是否打开 */
  mobileMenuOpen: boolean
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
  setMobileMenuOpen: (open: boolean) => void
}

export const useAppStore = create<AppState>()(
  devtools(
    (set) => ({
      sidebarCollapsed: false,
      mobileMenuOpen: false,
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
    }),
    { name: 'app-store' }
  )
)
