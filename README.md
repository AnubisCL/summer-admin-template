# Summer Admin Template

前后端分离的 Rust 全栈管理后台模版。fork 即用,加表加页就能上业务。

| 层级 | 技术 |
|------|------|
| 后端框架 | [summer-rs](https://github.com/summer-rs/summer-rs) 0.5(Rust 版 Spring Boot,基于 axum) |
| 数据库 | PostgreSQL via `summer-sea-orm` + `sea-orm` 2.0-rc |
| 鉴权 | `summer-sa-token`(sa-token-rust 0.1.12)JWT + 角色/权限 |
| 前端 | React 19 + TypeScript 5.9 + Vite 8 + Ant Design 6 + UnoCSS + Zustand 5 |
| OSS | HTTP 调用 [s3-rust](https://github.com/feimai/s3-rust) 网关(可换 aws-sdk-s3 直连) |
| 搜索 | Meilisearch via `meilisearch-sdk` 0.33 |
| MQ | RocketMQ(目前是骨架,见下) |
| 调度 | 按需接入 `summer-job`(cron / fix_delay / fix_rate) |

## 模版包含什么

- ✅ 用户表(roles + permissions Postgres TEXT[])+ admin bootstrap
- ✅ 登录 / 登出 / me / ping 接口,sa-token JWT 鉴权
- ✅ 路径白名单 + `#[sa_check_role]` / `#[sa_check_permission]` 宏
- ✅ 数据库迁移(独立 `migration/` crate,启动自动跑)
- ✅ OSS 客户端骨架(reqwest + JWT 缓存)
- ✅ Meilisearch 客户端注入
- ✅ RocketMQ 生产/消费骨架(等上游 crate 稳定后接入)
- ✅ 前端登录页 + 路由守卫 + Axios 拦截器(token 注入 / 401 跳登录)
- ✅ 暗黑/浅色主题 + 5 色主色切换
- ✅ Containerfile 5 阶段构建(pnpm → cargo-chef → cargo build → debian runtime)
- ✅ justfile 任务、烟雾测试、架构文档

## 模版不含什么

- ❌ 业务表/实体/handler — 留给你按业务加
- ❌ RocketMQ 实际 broker 连接 — `rocketmq-rust` 0.8 要 nightly,Apache `rocketmq` 5.0.0 在新版 `time` crate 下编译失败。骨架代码留了 `MqProducer.send` / `MqConsumerHandle` 签名,上游修好后替换即可
- ❌ CI/CD — 无 `.github/workflows` 或 `.gitea/workflows`

## 目录结构

```
summer-admin-template/
├── Cargo.toml              # workspace: members = [".", "migration"]
├── config/app.toml         # summer-rs 配置(含 [oss]/[meilisearch]/[rocketmq]/[admin])
├── migration/              # sea-orm-migration 独立 crate
│   └── src/m20260512_000001_create_users.rs
├── src/
│   ├── main.rs             # plugins 装配 + auto_config
│   ├── error.rs            # 统一 AppError -> HTTP 响应
│   ├── config_models.rs    # [admin]/[oss]/[meilisearch]/[rocketmq] Configurable
│   ├── sa_token_config.rs  # 路径白名单/黑名单
│   ├── entities/user.rs    # SeaORM 实体
│   ├── dto/                # 入参/出参 DTO
│   ├── handlers/           # health + auth(login/logout/me/ping)
│   ├── services/           # crypto(bcrypt) + auth_service(登录 + migrate + admin bootstrap)
│   └── components/         # oss_client / search_client / mq (#[component] 工厂)
├── frontend/
│   └── src/
│       ├── pages/login     # 登录页(暗黑科技风背景)
│       ├── pages/layout    # 侧边栏 + Header(用户菜单 + 主题切换)
│       ├── pages/dashboard # 欢迎卡片 + 统计占位
│       ├── pages/not-found
│       ├── stores/auth.ts  # JWT + 用户信息(localStorage 持久化)
│       ├── api/request.ts  # Axios 拦截器(token 注入 + 401 跳登录)
│       └── api/auth.ts     # login/logout/me
├── tests/health.rs         # 烟雾测试(需运行中后端)
├── justfile                # dev/migrate/test/build/container 任务
├── Containerfile           # 5 阶段构建
├── docs/architecture.md
└── CLAUDE.md               # 给 Claude Code 的项目导览
```

## 五分钟跑通

### 0. 环境

| 工具 | 版本 |
|------|------|
| Rust | 1.89+ |
| Node | 22+ |
| pnpm | 10+ |
| just | 1.30+ (`cargo install just`) |
| PostgreSQL | 14+ |

### 1. 启依赖

```bash
podman run -d --name sa-pg -p 5432:5432 \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=summer_admin \
  postgres:16

# 可选 — 搜索不用可跳过
podman run -d --name sa-meili -p 7700:7700 \
  -e MEILI_NO_ANALYTICS=true \
  getmeili/meilisearch:v1.10
```

### 2. 调配置

复制 `.env.example` 为 `.env`(可选)。生产环境务必改:
- `[admin].password`
- `[sa-token].jwt_secret_key`

所有键支持 `SUMMER_<SECTION>__<KEY>` 环境变量覆盖(双下划线分隔嵌套)。

### 3. 跑

```bash
just dev    # 后端 :8000(迁移和 admin bootstrap 自动跑)

# 另开一个终端
cd frontend && pnpm install && pnpm dev
# 前端 :5174,代理 /api → :8000
```

浏览器打开 `http://localhost:5174`,用 `admin / change-me-in-production` 登录。

### 4. 烟雾测试

```bash
curl http://localhost:8000/api/health
# → {"status":"ok","service":"summer-admin-template","version":"0.1.0"}

curl -X POST http://localhost:8000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"change-me-in-production"}'
# → {"token":"...","user":{...}}
```

## 路由约定

| 方法 | 路径 | 鉴权 | 说明 |
|------|------|------|------|
| GET | `/api/health` | 公开 | 健康检查 |
| POST | `/api/auth/login` | 公开 | 登录,返回 JWT + 用户信息 |
| POST | `/api/auth/logout` | 需登录 | 失效当前 token |
| GET | `/api/auth/me` | 需登录 | 当前用户档案 |
| GET | `/api/auth/ping` | 需登录 | 鉴权 sanity 检查 |

所有 `/api/**` 默认要求登录,白名单在 `src/sa_token_config.rs::SaTokenConfig::configure_path_auth`。

## 接业务的建议顺序

1. 改库名:`config/app.toml` 的 `[sea-orm].uri`、`[sa-token].jwt_issuer/audience`
2. 改 UI 文案:`frontend/index.html` 标题、`pages/layout` 侧边栏 logo、`pages/login` 标题
3. 加新表:`migration/src/m<date>_<seq>_<name>.rs`,在 `migration/src/lib.rs::Migrator::migrations()` 注册
4. 加 entity:`src/entities/<name>.rs` + `mod.rs`
5. 加 DTO:`src/dto/<feature>.rs`
6. 加 service:`src/services/<name>.rs`,用 `#[derive(Service)]` + `#[inject(component)]` 自动注入 DbConn
7. 加 handler:`src/handlers/<feature>.rs`,加宏 `#[get]/#[post]`,然后 `pub mod feature;` 注册到 `handlers/mod.rs`
8. 加路径白名单或 handler 上加 `#[sa_check_role("...")]` / `#[sa_check_permission("...")]`
9. 前端 `src/api/<feature>.ts` 写 API 包装,`src/pages/<feature>/` 写页面,菜单在 `src/pages/layout/index.tsx::menuItems` 加一项

## 生产部署

```bash
just frontend-build    # 输出到 ./static
just build             # 后端 release 二进制
# 或一把梭
just container         # podman build -t summer-admin-template .
```

容器默认监听 `8000`,前端构建产物随容器打包,被 axum 静态文件 fallback 提供。

## 关键版本约束

⚠️ Cargo.toml 里有几个精确锁版本,改之前先看 [CLAUDE.md](./CLAUDE.md) 的「关键版本约束」小节:

- `summer-sea-orm = "=0.5.0-rc.1"` 没有 stable 版本
- `sa-token-* = "=0.1.12"` summer-sa-token 0.5.1 的 prelude 引用 0.1.12 的内部路径,0.1.14+ 重构破坏 API

## 许可证

MIT
