import { useState } from 'react'
import { Form, Input, Button, Card, message, Typography } from 'antd'
import { UserOutlined, LockOutlined } from '@ant-design/icons'
import { useLocation, useNavigate, type Location } from 'react-router'
import { authApi } from '@/api'
import { useAuthStore } from '@/stores'
import './login.css'

const { Title, Paragraph } = Typography

interface LocationState {
  from?: Location
}

export default function Login() {
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const setSession = useAuthStore((s) => s.setSession)

  const handleSubmit = async (values: { username: string; password: string }) => {
    setLoading(true)
    try {
      const { token, user } = await authApi.login(values)
      setSession(token, user)
      message.success(`欢迎，${user.displayName || user.username}`)
      const state = location.state as LocationState | null
      const target = state?.from?.pathname ?? '/'
      navigate(target, { replace: true })
    } catch (err) {
      // 拦截器已显示错误提示
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-bg" />
      <div className="login-content">
        <Card className="login-card">
          <div className="login-header">
            <Title level={2} style={{ margin: 0 }}>
              <span className="gradient-text">Summer Admin Template</span>
            </Title>
            <Paragraph type="secondary" style={{ marginTop: 8 }}>
              请登录后继续使用
            </Paragraph>
          </div>

          <Form
            name="login"
            layout="vertical"
            initialValues={{ username: 'admin', password: '' }}
            onFinish={handleSubmit}
            size="large"
            autoComplete="off"
          >
            <Form.Item
              name="username"
              rules={[{ required: true, message: '请输入用户名' }]}
            >
              <Input
                prefix={<UserOutlined />}
                placeholder="用户名"
                autoComplete="username"
              />
            </Form.Item>

            <Form.Item
              name="password"
              rules={[{ required: true, message: '请输入密码' }]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="密码"
                autoComplete="current-password"
              />
            </Form.Item>

            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                block
                loading={loading}
                size="large"
              >
                登录
              </Button>
            </Form.Item>
          </Form>

          <div className="login-footer">
            <Paragraph type="secondary" style={{ fontSize: 12, textAlign: 'center', margin: 0 }}>
              初次启动请使用 config/app.toml 中的 admin 账号
            </Paragraph>
          </div>
        </Card>
      </div>
    </div>
  )
}
