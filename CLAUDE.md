# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

Summer Admin Template — 前后端分离的管理后台模版,基于 [summer-rs](https://github.com/summer-rs/summer-rs)(Rust 版 Spring Boot)+ React 19 + Ant Design 6 + PostgreSQL 构建的全栈骨架。

**当前状态**: 仅包含用户表 + 鉴权登录 + 健康检查 + 三个外部组件(OSS/MeiliSearch/RocketMQ)骨架。业务表/页面留给使用者按 README 末尾的「接业务建议顺序」追加。

## 常用命令

后端(项目根目录):
```bash
just dev               # cargo watch -x run,需先 `cargo install cargo-watch`
just migrate           # cd migration && cargo run -- up
just migrate-new NAME  # 新建一个迁移
just migrate-down      # 回滚最后一次迁移
just test              # cargo test(集成测试 tests/health.rs 标了 #[ignore],需 --ignored)
just build             # cargo build --release
just container         # podman build -f Containerfile
```

前端(`frontend/` 目录):
```bash
cd frontend && pnpm install
pnpm dev               # vite :5174,代理 /api → :8000
pnpm build             # tsc -b && vite build,输出 dist/
pnpm lint              # eslint
```

一把梭打包:`just frontend-build && just build`(前端产物落到 `./static/`)。

## 关键版本约束(不要随便升)

⚠️ Cargo.toml 里的几个精确锁版本是有原因的,改之前看下面:

- `summer-sea-orm = "=0.5.0-rc.1"` — 没有 stable 版本,只能用 rc
- `sea-orm = "=2.0.0-rc.37"` — 匹配 summer-sea-orm rc
- `sa-token-* = "=0.1.12"`(5 个 crate)— summer-sa-token 0.5.1 的 prelude 引用 `sa_token_plugin_axum::adapter::*` 和 `::layer::*`。0.1.14+ 重构成 `v08::adapter` 破坏了路径,默认 `^0.1.12` 会解析到 0.1.15 直接编译失败

升级 summer-sa-token 时,先去 docs.rs 看新版 prelude 是否还引用 `adapter`/`layer` 根模块。

## 架构(big picture)

### 启动流程(`src/main.rs`)

```
App::new()
  .add_plugin(SeaOrmPlugin)        → 注册 DbConn 组件
  .add_plugin(SaTokenPlugin)       → 注册 SaTokenState 组件
  .add_plugin(WebPlugin)           → 准备 axum router + 中间件
  .sa_token_configure(SaTokenConfig)  → 注册路径白名单
  .run()                           → 触发副作用,见下
```

`run()` 时发生:
1. 所有 `#[component]` 工厂运行 — 顺序由依赖图决定
2. `admin_bootstrap` 工厂(`src/services/auth_service.rs`)在 `tokio::spawn` 中跑迁移 + 插入 admin
3. `mq_consumer` 工厂启动一个 `tokio::spawn` 后台 task(目前是 stub)
4. `#[auto_config(WebConfigurator)]` 扫描所有 `#[get]/#[post]` 注册到 axum
5. 监听 `[web].port`(默认 8000)

**`#[component]` 工厂不能是 `async fn`**。需要异步初始化(如跑迁移)时,工厂体内用 `tokio::spawn`,返回一个 marker struct。

### 鉴权链路(`/api/auth/login`)

```
请求 → sa-token middleware
       ├ 路径在 SaTokenConfig::configure_path_auth 的 exclude 列表 → 放行
       └ 否则解析 Authorization header → 401 if 无效
↓
handlers::auth::login
  ├ Component<AuthService> 注入(其内部含 #[inject(component)] DbConn)
  └ Json<LoginRequest>
↓
AuthService::login:
  ├ SeaORM 查 users 表
  ├ bcrypt::verify
  ├ StpUtil::login(&user_id_str) → 写 sa-token storage → 返 token
  ├ StpUtil::set_roles / set_permissions(每次登录刷新,DB 里的角色变了立即生效)
  └ 返回 LoginResponse
```

需登录的 handler 用 `LoginIdExtractor(user_id): LoginIdExtractor` 提取当前用户 ID。

### 组件依赖图(关键点)

| 组件 | 来源 | 依赖注入方式 |
|------|------|---------|
| `DbConn` | `SeaOrmPlugin` 自动注册 | `Component<DbConn>` |
| `SaTokenState` | `SaTokenPlugin` 自动注册 | `Component<SaTokenState>`(handler 内直接用 `StpUtil` 即可) |
| `AuthService` | `#[derive(Service)]` + `#[inject(component)] db: DbConn` | `Component<AuthService>` |
| `OssClient` | `#[component] fn oss_client(Config<OssConfig>)` | `Component<OssClient>` |
| `MeilisearchClient` | `#[component] fn meilisearch_client(...)` | `Component<MeilisearchClient>` |
| `MqProducer` | `#[component] fn mq_producer(...)` | `Component<MqProducer>` |

业务 service 一律走 `#[derive(Service)]` 自动注入,handler 走 `Component<T>` 注入。

### Sa-Token 路径鉴权

`src/sa_token_config.rs::SaTokenConfig::configure_path_auth` 维护:
- `.include("/api/**")` — 所有 API 默认要求登录
- `.exclude("/api/health")` / `.exclude("/api/auth/login")` — 白名单

handler 上的 `#[sa_check_role("admin")]` / `#[sa_check_permission("...")]` 宏在路径鉴权之后,handler body 之前执行。

存储后端目前是 sa-token 自带内存存储(重启即失效)。migration 已经预建了 `sa_token_storage` 表 — 真要持久化时把 `configure_storage` 返 `Some(lazy_storage::<SeaOrmStorage>())`,参考 [summer-rs sa-token-example 的 sea_orm_storage.rs](https://github.com/summer-rs/summer-rs/blob/master/examples/sa-token-example/src/sea_orm_storage.rs)。

### 数据库迁移

`migration/` 是独立 crate(workspace 成员)。新迁移文件命名 `m<YYYYMMDD>_<seq>_<name>.rs`,在 `migration/src/lib.rs::Migrator::migrations()` 注册。

启动时迁移由 `services::auth_service::admin_bootstrap` 工厂的 spawn 任务自动跑(`Migrator::up(&db, None).await`)。手动跑用 `just migrate`。

### 外部服务集成

- **OSS**: `OssClient`(`src/components/oss_client.rs`)用 reqwest 调 [s3-rust](file:///Users/anubis/404net/feimai/s3-rust) 网关 `/api/v1/*`。首次调用用 AK/SK 换 JWT,JWT 缓存到内存,401 时清空重换
- **Meilisearch**: `MeilisearchClient = Arc<meilisearch_sdk::Client>`
- **RocketMQ**: ⚠️ 目前是**纯骨架**,Cargo.toml 没有 rocketmq-* 依赖。`MqProducer.send` 是日志 stub,`mq_consumer` 后台 task 不连 broker。原因:`rocketmq-rust 0.8` 要 nightly,Apache `rocketmq 5.0.0` 在新版 `time` crate 下编译失败。真要发消息时按需切回任一上游 crate(等其修复)或直接调 RocketMQ HTTP Proxy

## 配置(`config/app.toml`)

summer-rs 标准 TOML,环境变量覆盖前缀 `SUMMER_<SECTION>__<KEY>`(双下划线分隔嵌套字段)。

自定义 section:`[admin]`、`[oss]`、`[meilisearch]`、`[rocketmq]`,各自对应 `src/config_models.rs` 里 `#[config_prefix = "..."]` 的 Configurable struct。

启动时 `[admin]` 用于 bootstrap 首个用户(角色 `admin`,权限 `*`)。

## 加业务的常见任务路径

| 想做什么 | 改哪 |
|---------|------|
| 加新表 | `migration/src/m<date>_<name>.rs` + 在 `lib.rs::migrations()` 注册 |
| 加新实体 | `src/entities/<name>.rs` + `src/entities/mod.rs` |
| 加请求/响应类型 | `src/dto/<feature>.rs` |
| 加业务 service | `src/services/<name>.rs`,用 `#[derive(Service)]` + `#[inject(component)]` |
| 加 HTTP handler | `src/handlers/<feature>.rs`,加宏 `#[get]/#[post]`,然后在 `handlers/mod.rs` 加 `pub mod feature;` |
| 改路径鉴权 | `src/sa_token_config.rs::configure_path_auth` |
| 加前端页面 | `frontend/src/pages/<feature>/index.tsx` |
| 加菜单项 | `frontend/src/pages/layout/index.tsx::menuItems` |
| 加前端 API 调用 | `frontend/src/api/<feature>.ts`,统一通过 `request` 用拦截器加 JWT |

## 前端约定

- **状态**: Zustand,`stores/auth.ts` 持久化到 localStorage,`stores/theme.ts` 持久化到 `theme-store` key
- **主题**: `ThemeProvider` 支持暗黑/浅色 + 5 种主色(cyan/purple/green/orange/red)。CSS 用 `var(--bg-primary)` / `var(--accent)` 等
- **鉴权**: `<RequireAuth>` 包裹保护路由;Axios 拦截器自动注入 token,401 清 store 跳 `/login`
- **响应式**: `useResponsive()` 在 <992px 切到移动端布局(抽屉式菜单)

## 仍然空白的位置

- 业务表/实体/handler — 模版只含用户表和鉴权
- RocketMQ 实际客户端(见 mq.rs 骨架注释)
- 单元测试(只有 `tests/health.rs` 烟雾测试,且 `#[ignore]`)
- CI/CD(没有 `.github/` 或 `.gitea/` workflow)
