import { Button, Result } from 'antd'
import { useNavigate } from 'react-router'

export default function NotFound() {
  const navigate = useNavigate()

  return (
    <div
      className="flex-center min-h-screen"
      style={{ background: 'var(--bg-primary)' }}
    >
      <Result
        status="404"
        title={<span style={{ color: 'var(--text-primary)' }}>404</span>}
        subTitle={
          <span style={{ color: 'var(--text-secondary)' }}>
            抱歉，您访问的页面不存在
          </span>
        }
        extra={
          <Button type="primary" onClick={() => navigate('/')}>
            返回首页
          </Button>
        }
      />
    </div>
  )
}
