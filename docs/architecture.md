# 架构总览

## 模块图

```
┌──────────────────────────────────────────────────────────────┐
│                       浏览器 (React SPA)                       │
│   pages/login → pages/layout → pages/dashboard               │
│           │             │                                    │
│           ▼             ▼                                    │
│      stores/auth   stores/app + stores/theme                 │
│           │                                                  │
│           └── api/request (Axios) ──── token 拦截 ─┐         │
└────────────────────────────────────────────────────│─────────┘
                                                    │
                            HTTP /api/**            │
                                                    ▼
┌──────────────────────────────────────────────────────────────┐
│                  summer-web (axum 0.8)                       │
│   #[auto_config] discovered handlers:                        │
│     handlers::health::health                                 │
│     handlers::auth::{login, logout, me, ping}                │
│                                                              │
│         ┌── SaTokenLayer (path-auth, JWT 解析) ──┐           │
│         ▼                                       ▼            │
│   sa-token-plugin-axum   summer-sa-token::SaTokenConfig      │
│         │                                                    │
│         └── StpUtil → roles/permissions (内存 storage)      │
│                                                              │
│   #[component] 工厂注册的 components:                         │
│     services::auth_service::AuthService(#[derive(Service)])  │
│     services::auth_service::AdminBootstrap (tokio::spawn)    │
│     components::oss_client::OssClient                        │
│     components::search_client::MeilisearchClient             │
│     components::mq::MqProducer + MqConsumerHandle            │
│                                                              │
│         ▼                                                    │
│   summer-sea-orm → DatabaseConnection (DbConn)              │
└──────────────────────────────────────────────────────────────┘
                            │             │             │
                            ▼             ▼             ▼
                        PostgreSQL    s3-rust gw    MeiliSearch
```

## 启动流程

1. `App::new()` 创建 builder
2. `.add_plugin(SeaOrmPlugin)` — 解析 `[sea-orm].uri`,建立连接池,注册 `DbConn` 组件
3. `.add_plugin(SaTokenPlugin)` — 加载 `[sa-token]` 配置,初始化 storage,注册 `SaTokenState`
4. `.add_plugin(WebPlugin)` — 加载 `[web]`,准备 axum router 和中间件
5. `.sa_token_configure(SaTokenConfig)` — 注册路径白名单
6. `.run().await` — 触发以下副作用:
   - 所有 `#[component]` 工厂运行:
     - `oss_client(Config<OssConfig>) -> OssClient`
     - `meilisearch_client(Config<MeilisearchConfig>) -> Arc<Client>`
     - `mq_producer(Config<RocketMqConfig>) -> MqProducer`
     - `mq_consumer(Config<RocketMqConfig>) -> MqConsumerHandle` (spawn 后台任务)
     - `admin_bootstrap(Component<DbConn>, Config<AdminConfig>) -> AdminBootstrap` (spawn:跑迁移 → 插 admin)
   - `#[auto_config(WebConfigurator)]` 扫描所有 `#[get]` / `#[post]` 注册到 axum
   - 监听 `[web].port`(默认 8000),通过 `[web.middlewares]` 启用 logger/cors/compression/timeout/catch_panic
7. graceful shutdown 由 `[web].graceful = true` 处理 — 注意 `tokio::spawn` 的后台 task 不会等待

## 请求生命周期(以 `POST /api/auth/login` 为例)

```
1. axum 接收请求 → 走 sa-token middleware
2. sa-token 看路径在 exclude 列表(`/api/auth/login`),放行
3. handlers::auth::login 触发:
   ├ Component<AuthService> 由 summer 注入(其内部含 #[inject(component)] DbConn)
   └ Json<LoginRequest> 反序列化
4. AuthService::login:
   ├ SeaORM 查 users 表
   ├ bcrypt::verify
   ├ StpUtil::login(&user_id) → 写 sa-token 内存 storage → 返 token
   ├ StpUtil::set_roles / set_permissions
   └ 返回 LoginResponse { token, user }
5. axum 序列化 Json 响应
6. logger 中间件记录访问日志(`tower_http::trace::TraceLayer`)
```

需登录路由(如 `/api/auth/me`)在第 2 步会被 sa-token middleware 拦截:从 `Authorization: Bearer <token>` 头解析,失败返 401。handler 内的 `LoginIdExtractor` 提供用户 ID。

## 组件依赖关系

| 组件 | 依赖 | 备注 |
|------|------|------|
| `DbConn` | PostgreSQL | 由 `SeaOrmPlugin` 提供 |
| `SaTokenState` | sa-token storage | 由 `SaTokenPlugin` 提供 |
| `AuthService` | `DbConn` | `#[derive(Service)]` |
| `AdminBootstrap` | `DbConn`, `AdminConfig` | spawn:迁移 + 插 admin |
| `OssClient` | `OssConfig` | reqwest + 内存 JWT 缓存 |
| `MeilisearchClient` | `MeilisearchConfig` | `Arc<meilisearch_sdk::Client>` |
| `MqProducer` | `RocketMqConfig` | 当前为骨架,无外部依赖 |
| `MqConsumerHandle` | `RocketMqConfig` | 当前为骨架后台 task |

## 配置加载

- TOML 文件:`config/app.toml`(默认路径,可被 `SUMMER_CONFIG_PATH` 覆盖)
- 环境变量覆盖:`SUMMER_<SECTION>__<KEY>` — 双下划线分隔嵌套
- 每个 `#[config_prefix = "section"]` 的 struct 自动绑定到 `[section]`

## 扩展指南

### 加业务 handler

```rust
// src/handlers/example.rs
#[get("/example")]
#[sa_check_login]
async fn list(
    Component(db): Component<DbConn>,
    LoginIdExtractor(user_id): LoginIdExtractor,
) -> AppResult<Json<PageResponse<ExampleItem>>> {
    // ...
}
```

然后在 `src/handlers/mod.rs` 加 `pub mod example;`,在 `src/main.rs` 顶部加 `#[allow(unused_imports)] use crate::handlers::example;` 即可被 `#[auto_config]` 发现。

### 加自定义组件

```rust
// src/components/notification.rs
#[component]
fn notification_service(
    Component(mq): Component<MqProducer>,
    Component(meili): Component<MeilisearchClient>,
) -> NotificationService {
    NotificationService { mq, meili }
}
```

依赖会按声明顺序解析。

### 切换 sa-token 到 SeaORM 持久化

把 `src/sa_token_config.rs::configure_storage` 返回 `Some(lazy_storage::<SeaOrmStorage>())`(参考 summer-rs `examples/sa-token-example/src/sea_orm_storage.rs`)。migration 中已经预留了 `sa_token_storage` 表。
