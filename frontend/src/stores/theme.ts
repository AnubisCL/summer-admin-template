import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

export type ThemeMode = 'dark' | 'light'
export type PrimaryColor = 'cyan' | 'purple' | 'green' | 'orange' | 'red'

export interface PrimaryPalette {
  /** 主色（用于 colorPrimary 与 CSS var --accent） */
  main: string
  /** 浅色变体（hover 等） */
  light: string
  /** 深色变体（active 等） */
  dark: string
  /** RGB 数值字符串（用于 rgba 合成） */
  rgb: string
  /** 中文显示名 */
  label: string
}

export const PRIMARY_COLORS: Record<PrimaryColor, PrimaryPalette> = {
  cyan: {
    main: '#06b6d4',
    light: '#22d3ee',
    dark: '#0891b2',
    rgb: '6, 182, 212',
    label: '青',
  },
  purple: {
    main: '#8b5cf6',
    light: '#a78bfa',
    dark: '#7c3aed',
    rgb: '139, 92, 246',
    label: '紫',
  },
  green: {
    main: '#10b981',
    light: '#34d399',
    dark: '#059669',
    rgb: '16, 185, 129',
    label: '绿',
  },
  orange: {
    main: '#f59e0b',
    light: '#fbbf24',
    dark: '#d97706',
    rgb: '245, 158, 11',
    label: '橙',
  },
  red: {
    main: '#ef4444',
    light: '#f87171',
    dark: '#dc2626',
    rgb: '239, 68, 68',
    label: '红',
  },
}

interface ThemeState {
  mode: ThemeMode
  primary: PrimaryColor
  setMode: (mode: ThemeMode) => void
  toggleMode: () => void
  setPrimary: (primary: PrimaryColor) => void
}

export const useThemeStore = create<ThemeState>()(
  devtools(
    persist(
      (set) => ({
        mode: 'dark',
        primary: 'cyan',
        setMode: (mode) => set({ mode }),
        toggleMode: () => set((s) => ({ mode: s.mode === 'dark' ? 'light' : 'dark' })),
        setPrimary: (primary) => set({ primary }),
      }),
      { name: 'theme-store' }
    ),
    { name: 'theme-store' }
  )
)
