import { createBrowserRouter, type RouteObject } from 'react-router'
import { lazy, Suspense, type ComponentType } from 'react'
import { Spin } from 'antd'
import RequireAuth from './RequireAuth'

const Layout = lazy(() => import('@/pages/layout'))
const Dashboard = lazy(() => import('@/pages/dashboard'))
const Login = lazy(() => import('@/pages/login'))
const NotFound = lazy(() => import('@/pages/not-found'))

const LoadingFallback = () => (
  <div className="flex-center min-h-screen" style={{ background: 'var(--bg-primary)' }}>
    <Spin size="large" />
  </div>
)

const withSuspense = (Component: React.LazyExoticComponent<ComponentType>) => (
  <Suspense fallback={<LoadingFallback />}>
    <Component />
  </Suspense>
)

const routes: RouteObject[] = [
  {
    path: '/login',
    element: withSuspense(Login),
  },
  {
    path: '/',
    element: <RequireAuth>{withSuspense(Layout)}</RequireAuth>,
    children: [
      { index: true, element: withSuspense(Dashboard) },
    ],
  },
  {
    path: '*',
    element: withSuspense(NotFound),
  },
]

export const router = createBrowserRouter(routes, {
  basename: '/',
})

export default router
