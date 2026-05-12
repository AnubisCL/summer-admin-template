import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'
import {
  Layout as AntLayout,
  Menu,
  Drawer,
  Breadcrumb,
  Button,
  Dropdown,
  Avatar,
  message,
} from 'antd'
import {
  DashboardOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MenuOutlined,
  UserOutlined,
  LogoutOutlined,
  BulbOutlined,
} from '@ant-design/icons'
import { useAppStore, useAuthStore, useThemeStore } from '@/stores'
import { useResponsive } from '@/hooks/useResponsive'
import { authApi } from '@/api'

const { Header, Sider, Content } = AntLayout

const menuItems = [
  { key: '/', label: '仪表盘', icon: <DashboardOutlined /> },
]

const menuMap: Record<string, string> = menuItems.reduce(
  (acc, item) => ({ ...acc, [item.key]: item.label }),
  {}
)

const SIDER_WIDTH = 220
const SIDER_COLLAPSED_WIDTH = 64

function LogoBlock({ compact }: { compact: boolean }) {
  return (
    <div className="h-16 flex-center border-b border-[var(--border-color)] px-3">
      <div className="text-lg font-bold gradient-text whitespace-nowrap overflow-hidden">
        {compact ? 'SA' : 'Summer Admin'}
      </div>
    </div>
  )
}

function SidebarFooter({ compact }: { compact: boolean }) {
  return (
    <div className="absolute bottom-0 left-0 right-0 p-3 border-t border-[var(--border-color)]">
      <div className="text-xs text-gray-600 text-center truncate">
        {compact ? 'v0.1' : 'Summer Admin Template v0.1'}
      </div>
    </div>
  )
}

export default function Layout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isMobile } = useResponsive()
  const {
    sidebarCollapsed,
    toggleSidebar,
    mobileMenuOpen,
    setMobileMenuOpen,
  } = useAppStore()
  const user = useAuthStore((s) => s.user)
  const clearAuth = useAuthStore((s) => s.clear)
  const mode = useThemeStore((s) => s.mode)
  const toggleMode = useThemeStore((s) => s.toggleMode)

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [isMobile, setMobileMenuOpen])

  useEffect(() => {
    if (isMobile) setMobileMenuOpen(false)
  }, [location.pathname, isMobile, setMobileMenuOpen])

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key)
  }

  const currentLabel = menuMap[location.pathname] ?? '未知页面'

  const handleLogout = async () => {
    try {
      await authApi.logout()
    } catch {
      // 即使后端登出失败也要清理本地状态
    }
    clearAuth()
    message.success('已登出')
    navigate('/login', { replace: true })
  }

  const userMenu = {
    items: [
      { key: 'username', label: user?.username ?? '未登录', disabled: true },
      { type: 'divider' as const },
      {
        key: 'theme',
        label: mode === 'dark' ? '切换浅色' : '切换深色',
        icon: <BulbOutlined />,
        onClick: () => toggleMode(),
      },
      {
        key: 'logout',
        label: '退出登录',
        icon: <LogoutOutlined />,
        onClick: handleLogout,
      },
    ],
  }

  const menuNode = (
    <Menu
      mode="inline"
      selectedKeys={[location.pathname]}
      items={menuItems}
      onClick={handleMenuClick}
      inlineCollapsed={!isMobile && sidebarCollapsed}
      className="border-none mt-2"
      style={{ background: 'transparent' }}
      theme={mode === 'dark' ? 'dark' : 'light'}
    />
  )

  const siderWidth = sidebarCollapsed ? SIDER_COLLAPSED_WIDTH : SIDER_WIDTH

  return (
    <AntLayout className="h-screen" style={{ background: 'var(--bg-primary)' }}>
      {!isMobile && (
        <Sider
          width={SIDER_WIDTH}
          collapsedWidth={SIDER_COLLAPSED_WIDTH}
          collapsed={sidebarCollapsed}
          trigger={null}
          collapsible
          className="!fixed left-0 top-0 h-full border-r border-[var(--border-color)] z-10"
          style={{
            background: 'linear-gradient(180deg, var(--bg-secondary) 0%, var(--bg-primary) 100%)',
            transition: 'all 0.2s',
          }}
        >
          <LogoBlock compact={sidebarCollapsed} />
          {menuNode}
          <SidebarFooter compact={sidebarCollapsed} />
        </Sider>
      )}

      {isMobile && (
        <Drawer
          placement="left"
          size={SIDER_WIDTH}
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          closable={false}
          styles={{
            body: { padding: 0, position: 'relative', height: '100%' },
            section: {
              background: 'linear-gradient(180deg, var(--bg-secondary) 0%, var(--bg-primary) 100%)',
            },
            header: { display: 'none' },
          }}
        >
          <LogoBlock compact={false} />
          {menuNode}
          <SidebarFooter compact={false} />
        </Drawer>
      )}

      <AntLayout
        className="flex flex-col h-screen"
        style={{
          background: 'var(--bg-primary)',
          marginLeft: isMobile ? 0 : siderWidth,
          transition: 'margin-left 0.2s',
        }}
      >
        <Header
          className="h-14 px-4 sm:px-6 flex items-center justify-between border-b border-[var(--border-color)] flex-shrink-0 gap-3"
          style={{
            background: 'rgba(13, 13, 18, 0.8)',
            backdropFilter: 'blur(10px)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Button
              type="text"
              size="middle"
              icon={
                isMobile
                  ? <MenuOutlined />
                  : sidebarCollapsed
                    ? <MenuUnfoldOutlined />
                    : <MenuFoldOutlined />
              }
              onClick={() => {
                if (isMobile) setMobileMenuOpen(!mobileMenuOpen)
                else toggleSidebar()
              }}
              className="text-gray-400 hover:!text-cyan-400 flex-shrink-0"
              style={{ fontSize: 18 }}
              aria-label={isMobile ? '打开菜单' : '折叠菜单'}
            />
            <Breadcrumb
              className="hidden sm:block"
              items={[{ title: '首页' }, { title: currentLabel }]}
            />
            <span className="sm:hidden text-cyan-400 text-sm font-medium truncate">
              {currentLabel}
            </span>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="hidden sm:flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-gray-400 text-sm">系统运行正常</span>
            </div>
            <Dropdown menu={userMenu} placement="bottomRight" trigger={['click']}>
              <Button
                type="text"
                className="flex items-center gap-2 !px-2"
                aria-label="用户菜单"
              >
                <Avatar
                  size="small"
                  icon={<UserOutlined />}
                  style={{ backgroundColor: 'var(--accent, #06b6d4)' }}
                />
                <span className="hidden sm:inline text-gray-300 text-sm">
                  {user?.displayName ?? user?.username ?? '未登录'}
                </span>
              </Button>
            </Dropdown>
          </div>
        </Header>

        <Content className="p-3 sm:p-6 overflow-auto flex-1">
          <div className="max-w-[1600px] mx-auto min-h-full">
            <Outlet />
          </div>
        </Content>
      </AntLayout>
    </AntLayout>
  )
}
