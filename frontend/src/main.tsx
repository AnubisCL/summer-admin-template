import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import '@unocss/reset/tailwind-compat.css'
import 'virtual:uno.css'
import './index.css'
import ThemeProvider from '@/providers/ThemeProvider'
import { useAuthStore } from '@/stores'
import router from './router'

dayjs.locale('zh-cn')

// Restore token from localStorage before mounting the router so the first
// render of protected routes sees the persisted auth state.
useAuthStore.getState().restore()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  </StrictMode>,
)
