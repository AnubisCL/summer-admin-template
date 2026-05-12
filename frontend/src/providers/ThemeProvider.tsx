import { useEffect, type ReactNode } from 'react'
import { ConfigProvider, theme as antdTheme } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { PRIMARY_COLORS, useThemeStore } from '@/stores'

const DARK_TOKENS = {
  colorBgContainer: '#0d0d12',
  colorBgElevated: '#0d0d12',
  colorBgLayout: '#0a0a0f',
  colorBorder: '#1a1a2e',
  colorBorderSecondary: '#2a2a3e',
  colorText: '#ffffff',
  colorTextSecondary: '#8b8b9a',
  colorTextTertiary: '#6b7280',
}

const LIGHT_TOKENS = {
  colorBgContainer: '#ffffff',
  colorBgElevated: '#ffffff',
  colorBgLayout: '#f8f9fb',
  colorBorder: '#e4e7ec',
  colorBorderSecondary: '#f0f1f5',
  colorText: '#1a1a2e',
  colorTextSecondary: '#5b6479',
  colorTextTertiary: '#8b8b9a',
}

export default function ThemeProvider({ children }: { children: ReactNode }) {
  const mode = useThemeStore((s) => s.mode)
  const primary = useThemeStore((s) => s.primary)
  const palette = PRIMARY_COLORS[primary]

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = mode
    root.dataset.primary = primary
    root.style.setProperty('--accent', palette.main)
    root.style.setProperty('--accent-light', palette.light)
    root.style.setProperty('--accent-dark', palette.dark)
    root.style.setProperty('--accent-rgb', palette.rgb)
  }, [mode, primary, palette])

  const isDark = mode === 'dark'
  const tokens = isDark ? DARK_TOKENS : LIGHT_TOKENS

  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
        token: {
          colorPrimary: palette.main,
          ...tokens,
          borderRadius: 8,
        },
      }}
    >
      {children}
    </ConfigProvider>
  )
}
