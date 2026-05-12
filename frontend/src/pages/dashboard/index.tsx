import { useEffect, useState } from 'react'
import { Card, Row, Col, Statistic, Typography, Space, Tag } from 'antd'
import {
  ClockCircleOutlined,
  FileTextOutlined,
  TeamOutlined,
  CheckCircleOutlined,
  HeartOutlined,
} from '@ant-design/icons'
import { useAuthStore } from '@/stores'
import './dashboard.css'

const { Title, Paragraph } = Typography

const TECH_STACK = [
  { name: 'React 19', color: 'cyan' },
  { name: 'TypeScript', color: 'blue' },
  { name: 'Vite', color: 'purple' },
  { name: 'Ant Design 6', color: 'magenta' },
  { name: 'summer-rs', color: 'green' },
  { name: 'PostgreSQL', color: 'volcano' },
  { name: 'sa-token', color: 'gold' },
  { name: 'MeiliSearch', color: 'pink' },
]

export default function Dashboard() {
  const user = useAuthStore((s) => s.user)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const today = now.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })
  const time = now.toLocaleTimeString('zh-CN', { hour12: false })

  return (
    <div className="dashboard">
      <Card className="welcome-card mb-4 sm:mb-6">
        <Space direction="vertical" size={4} className="w-full">
          <Title level={4} style={{ color: 'var(--text-primary)', margin: 0 }}>
            👋 欢迎回来，{user?.displayName ?? user?.username ?? '伙伴'}
          </Title>
          <Paragraph style={{ color: 'var(--text-secondary)', margin: 0 }}>
            {today} · {time}
          </Paragraph>
        </Space>
      </Card>

      <Row gutter={[16, 16]} className="mb-4 sm:mb-6">
        <Col xs={12} sm={12} lg={6}>
          <Card className="stat-card stat-card-cyan">
            <Statistic
              title={<span className="text-gray-400">今日访问</span>}
              value={0}
              prefix={<FileTextOutlined />}
              styles={{ content: { color: 'var(--accent, #06b6d4)' } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={6}>
          <Card className="stat-card stat-card-purple">
            <Statistic
              title={<span className="text-gray-400">待办任务</span>}
              value={0}
              prefix={<ClockCircleOutlined />}
              styles={{ content: { color: '#8b5cf6' } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={6}>
          <Card className="stat-card stat-card-green">
            <Statistic
              title={<span className="text-gray-400">已处理</span>}
              value={0}
              prefix={<CheckCircleOutlined />}
              styles={{ content: { color: '#10b981' } }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={12} lg={6}>
          <Card className="stat-card stat-card-orange">
            <Statistic
              title={<span className="text-gray-400">在线用户</span>}
              value={1}
              prefix={<TeamOutlined />}
              styles={{ content: { color: '#f59e0b' } }}
            />
          </Card>
        </Col>
      </Row>

      <Card className="chart-card" title={<span className="text-gray-300">技术栈</span>}>
        <Space size={[8, 12]} wrap>
          {TECH_STACK.map((item) => (
            <Tag key={item.name} color={item.color}>
              {item.name}
            </Tag>
          ))}
        </Space>
        <div className="mt-4 text-gray-500 text-sm flex items-center gap-2">
          <HeartOutlined /> 模版骨架已就绪,在此基础上扩展业务模块即可。
        </div>
      </Card>
    </div>
  )
}
