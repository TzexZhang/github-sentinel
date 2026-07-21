# GitHub Sentinel React UI 迁移设计

- 日期：2026-07-20
- 状态：已确认，待实施计划
- 范围：使用轻量 React SPA 全量重构现有 Gradio UI，并在迁移期保留 Gradio

> 路由决策更新（2026-07-21）：本文中的 HashRouter 地址已被 History 模式取代。当前 React 页面使用 `/dashboard/login`、`/dashboard/reports` 等无 `#` 地址，公开基础路由仍为 `/dashboard`。

## 1. 背景

当前可视化界面由 `app/ui/gradio_app.py` 提供，并挂载到 `/dashboard`。Gradio UI 不只负责展示，还直接调用数据库会话、repositories、`SentinelAgent` 和 `NotificationWorker`。FastAPI 已提供认证、订阅和报告 API，但尚未覆盖 Gradio 的全部交互语义，也没有为 TypeScript 客户端提供完整的强类型响应契约。

本次迁移不是像素级复刻。React 版需要完整覆盖 Gradio 的功能和行为，同时重新组织为适合日常操作的后台界面。迁移期间两个 UI 必须共存，并使用同一个公开路由 `/dashboard`。

## 2. 目标

1. 新建一个轻量 React SPA，完整替代 Gradio 的用户功能。
2. React 和 Gradio 在迁移期并行可用，业务数据和认证状态完全共享。
3. 公开路由始终为 `/dashboard`，默认显示 React，用户可手动切换 Gradio。
4. UI 版本偏好按浏览器保存，不影响其他用户、进程或容器。
5. React 只通过强类型 HTTP API 访问后端，不直接复制 Python 业务规则。
6. Gradio 与 React 复用同一服务层，保持业务行为一致。
7. React 全量验收前不删除 Gradio、相关依赖或测试。

## 3. 非目标

- 不要求 React 与 Gradio 像素级一致。
- 不引入 Umi、Next.js、SSR、微前端或 Module Federation。
- 不拆分独立 Git 仓库。
- 不增加生产 Node.js 运行时服务。
- 不在本次迁移中重写 scheduler、notification worker 或数据库架构。
- 不使用 iframe 承载 Gradio。
- 不使用进程全局变量保存 UI 版本。

## 4. 总体架构

```mermaid
flowchart LR
    B["Browser"] --> N["Nginx UI version gateway"]
    N -->|"/api/*"| F["FastAPI"]
    N -->|"/dashboard + react cookie"| R["React static assets"]
    N -->|"/dashboard + gradio cookie"| G["Internal Gradio mount"]
    F --> S["Shared services"]
    G --> S
    S --> P["Repositories"]
    P --> D["SQLite"]
```

项目保持单仓库：

```text
github-sentinel/
|-- app/                         # FastAPI、Gradio、业务服务
|-- frontend/                    # 唯一 React 工程
|   |-- src/api/                 # 类型化 API Client
|   |-- src/app/                 # 路由、认证、QueryClient
|   |-- src/components/          # 通用组件
|   |-- src/features/            # auth/subscriptions/reports/account
|   `-- src/routes/              # 页面入口
|-- deploy/nginx/
|-- tests/
`-- docker-compose.yml
```

## 5. 技术栈

React 工程采用：

- React + TypeScript
- Vite
- React Router 的 HashRouter，用 hash 表达 React 内部视图，服务器路径保持 `/dashboard`
- TanStack Query，统一管理服务端状态、缓存和 mutation
- Ant Design，提供表格、表单、抽屉、对话框和响应式布局
- `react-markdown` 与 HTML 清洗插件，安全渲染报告正文
- Vitest + Testing Library
- Playwright
- OpenAPI TypeScript 代码生成工具

不引入 Redux、Zustand 或 DVA。少量临时 UI 状态使用 React state；远端业务状态只由 TanStack Query 管理。

## 6. 公开路由与内部路由

公开路由：

```text
/             -> 307 /dashboard
/dashboard    -> 根据 UI 版本 Cookie 返回 React 或 Gradio
/api/*        -> FastAPI
/login        -> 现有后端登录页，作为 Gradio 的独立回退入口
```

React 内部导航使用 hash，不改变服务端路由：

```text
/dashboard#/login
/dashboard#/register
/dashboard#/subscriptions
/dashboard#/reports
/dashboard#/report-management
/dashboard#/account
```

内部路径不作为产品公开入口：

```text
/_ui/gradio/*       # Gradio 在 FastAPI 中的内部挂载点
/static/react/*     # React 带内容哈希的静态资源
```

Nginx 根据 UI 版本 Cookie 在内部选择 React 静态页面或 Gradio upstream。Gradio 使用 `root_path=/dashboard` 生成公共资源路径，Nginx 将 `/dashboard` 内部重写到 `/_ui/gradio`。外部请求不得直接访问 `/_ui/*`。

## 7. UI 版本 Cookie 契约

Cookie 名称：

```text
github_sentinel_ui_version
```

允许值：

```text
react
gradio
```

规则：

- Cookie 缺失时默认 `react`。
- Cookie 值非法时回退 `react`。
- Cookie 与登录会话无关，不存储用户数据。
- Cookie 使用 `Path=/`、`SameSite=Lax`、`HttpOnly=true`。
- 生产 HTTPS 环境启用 `Secure`。
- Cookie 设置长期但有限的有效期，使浏览器记住选择。
- HTML 响应设置 `Vary: Cookie` 和 `Cache-Control: private, no-store`，避免缓存串用 UI。

新增契约：

```text
POST /api/ui-version
Content-Type: application/json

{
  "version": "react" | "gradio"
}
```

成功响应返回解析后的版本并写入 Cookie：

```json
{
  "code": 200,
  "data": {"version": "react"},
  "success": true
}
```

React 和 Gradio 的版本切换控件都调用该接口，成功后执行 `location.replace("/dashboard")`。两个 UI 均显示固定的分段控件 `[React 版 | Gradio 版]`，当前版本保持选中。

## 8. 页面与导航

React 使用工作台式布局：顶部应用栏、可折叠侧边导航和主工作区。顶部应用栏包含产品名称、UI 版本切换和当前用户菜单。

### 8.1 认证

- 登录
- 注册
- 会话过期处理
- 当前用户加载
- 退出登录

React 不保存会话 Token。浏览器继续使用后端签发的 HttpOnly Cookie。

React 未登录时在 `/dashboard#/login` 展示登录页。Gradio 未登录时继续跳转现有 `/login`，确保 React 构建或静态资源故障时仍可登录并使用 Gradio。两个入口调用相同的认证 API。

### 8.2 订阅仓库

- 展示当前用户订阅列表
- 创建订阅
- 编辑订阅间隔和通知通道
- 删除订阅并确认
- 刷新列表
- 展示平台、仓库、Token 配置状态、上次运行、下次运行和启用状态

创建和编辑使用侧边抽屉。编辑时仓库地址不可修改，保持现有语义。

### 8.3 报告中心

- 选择订阅
- 查询指定时间范围内的报告
- 保留 1、3、5、7、30 天和自定义范围
- 自定义范围同时要求开始和结束日期
- 默认生成日期范围为最近一周
- 生成报告
- 可选“生成后发送通知”
- 展示报告生成时间
- 安全渲染 Markdown
- 复制报告正文

桌面端使用左右分栏，移动端使用上下布局。布局变化不得改变业务行为。

### 8.4 报告管理

- 展示当前用户全部报告
- 行选择
- 全选和取消选择
- 批量删除并确认
- 删除完成后刷新报告管理和报告中心查询

### 8.5 账号设置

- 当前用户名和显示名
- 修改密码
- 退出登录

## 9. 行为一致性清单

React 必须保持以下现有行为：

1. 同一用户不能重复订阅同一仓库。
2. 仓库访问 Token 只提交到后端，不回显明文。
3. 修改订阅时不允许修改仓库地址。
4. 通知类型、目标格式和数量限制以 Pydantic 校验为准。
5. 同订阅、同日期范围复用或更新已有报告。
6. 手动勾选通知时，即使复用历史报告且没有新事件，也创建新的通知任务。
7. 手动通知创建后立即尝试发送；未立即成功时保留队列任务。
8. 定时任务继续使用现有通知去重规则。
9. 删除订阅后刷新订阅选择器、报告中心和报告管理。
10. 报告和订阅操作始终按当前用户隔离。
11. 认证过期后跳转登录入口，不展示其他用户或残留缓存数据。
12. 后端结构化错误消息作为最终业务错误来源。

每项行为建立 Gradio/React 对照验收用例。React 通过全部用例前，Gradio 不得移除。

## 10. API 契约调整

现有 API 保持兼容。React 使用新增的强类型接口，避免破坏已有调用方。

### 10.1 UI 版本

- 新增 `UiVersionUpdate`，字段为 `Literal["react", "gradio"]`。
- 新增 `UiVersionRead`。
- 新增 `POST /api/ui-version`。

### 10.2 报告生成命令

保留现有 `POST /api/subscriptions/{id}/reports`。新增面向 UI 编排的命令接口：

```text
POST /api/subscriptions/{id}/report-runs
```

请求：

```json
{
  "start_date": "2026-07-01",
  "end_date": "2026-07-20",
  "send_notification": true
}
```

响应数据：

```json
{
  "report": {},
  "notification": {
    "requested": true,
    "status": "not_requested | not_configured | sent | queued | failed",
    "sent_count": 0,
    "queued_count": 0,
    "failed_count": 0
  }
}
```

该接口调用共享服务完成报告生成、通知任务创建和单轮立即投递。立即投递只处理本次创建的通知任务 ID，不能把队列中其他任务计入响应结果。Gradio 同步改为调用同一服务，不再单独复制编排逻辑。

### 10.3 报告读取

- 保留现有报告列表接口，确保兼容。
- 新增报告摘要列表接口，避免列表请求加载全部 Markdown 正文。
- 新增 `GET /api/reports/{report_id}`，只允许读取当前用户拥有的报告。

### 10.4 强类型响应

将 OpenAPI 中的成功响应声明为具体泛型模型，例如：

```text
ApiResponse[UserRead]
ApiResponse[list[SubscriptionRead]]
ApiResponse[ReportRunRead]
ApiResponse[ReportRead]
```

错误响应继续保持：

```json
{
  "code": 422,
  "data": {
    "message": "可读错误信息",
    "error_code": "stable_error_code"
  },
  "success": false
}
```

TypeScript API 类型从 FastAPI OpenAPI 文档生成，不手写重复 DTO。

## 11. 共享业务服务

只抽取 React/Gradio 确实需要共享的业务编排：

- 报告生成与通知编排
- UI 可用的报告摘要查询
- UI 版本 Cookie 解析与写入

路由层只处理 HTTP 契约；React 不访问 repositories；Gradio 逐步移除对数据库和 worker 的直接编排。此次重构不得改变 scheduler 或定时通知语义。

## 12. 前端数据管理

TanStack Query 使用稳定的 query key：

```text
["current-user"]
["subscriptions"]
["reports", filters]
["report", reportId]
```

mutation 成功后按资源精确失效：

- 创建或修改订阅：失效 `subscriptions`。
- 删除订阅：失效 `subscriptions`、`reports` 和相关详情。
- 生成报告：失效当前订阅报告、全部报告和新报告详情。
- 批量删除：失效报告列表并清理已删除详情缓存。
- 修改密码或退出：清空所有用户级缓存。

删除、报告生成和通知发送不使用乐观更新，避免前端状态领先于数据库实际结果。

## 13. 错误处理与安全

- API Client 统一解包 `{code, data, success}`。
- 401 清空 Query 缓存并进入登录流程。
- 409、422 和业务错误显示后端中文消息。
- 未知错误显示稳定的通用提示，并记录 request ID（如果响应提供）。
- Markdown 禁止执行原始 HTML 和脚本；链接使用安全属性。
- UI 版本 Cookie 仅接受枚举值，非法输入不进入路由选择。
- 敏感字段不写入日志、URL、localStorage 或错误提示。
- 同域部署继续使用现有 Cookie 认证，不开放无必要的 CORS。

## 14. 构建与部署

### 14.1 开发

- FastAPI 运行在 `127.0.0.1:8000`。
- Vite 开发服务器代理 `/api` 到 FastAPI。
- 完整的同路由 Cookie 分发通过本地 Nginx 网关验证。
- React 日常开发可直接使用 Vite；双版本切换和端到端测试必须经过网关。

### 14.2 生产

- Node.js 只用于 Docker 多阶段构建 React。
- React `dist` 复制到 Nginx 镜像。
- FastAPI 镜像继续包含 Gradio。
- Nginx 读取 UI 版本 Cookie，内部选择 React 静态入口或 Gradio upstream。
- React 带哈希资源可长期缓存；`/dashboard` HTML 不缓存。
- Docker Compose 仍保持应用容器和 Nginx 容器，不增加前端运行容器。

## 15. 测试策略

### 15.1 后端

- UI 版本枚举、默认值、非法值和 Set-Cookie 测试
- 报告生成与通知状态契约测试
- 报告详情用户隔离测试
- OpenAPI 响应模型测试
- 共享服务成功、无通知通道、发送失败和排队测试

### 15.2 React

- 认证守卫和会话过期
- 订阅表单校验和 CRUD
- 报告范围、自定义日期和默认日期
- 报告生成、通知状态和 Markdown 预览
- 报告选择、全选、取消选择和批量删除
- API 错误映射
- UI 版本切换

### 15.3 端到端

- 注册、登录、退出和修改密码
- React/Gradio 在 `/dashboard` 的 Cookie 切换
- 订阅完整生命周期
- 报告查询、生成、通知和预览
- 报告批量删除
- 未登录和跨用户访问拒绝
- 浏览器刷新后保持 UI 版本
- Cookie 缺失或非法时回退 React

现有 Gradio 测试全部保留。完整 Python 测试、前端单元测试、类型检查、lint、构建和 Playwright 必须进入 CI。

## 16. 迁移阶段

1. 补齐 API 契约和共享服务，使用测试锁定现有行为。
2. 创建 `frontend/`，完成 API Client、认证、应用框架和 UI 版本切换。
3. 迁移订阅仓库和账号设置。
4. 迁移报告中心和报告管理。
5. 完成 Nginx Cookie 分发、Docker 构建和端到端测试。
6. 执行 Gradio/React 功能对照验收。
7. 将缺失或非法 UI Cookie 的默认分支设置为 React。

## 17. 回滚

- React 发布失败时，回滚到上一稳定镜像；紧急情况下可在 Nginx 临时将 `/dashboard` 全部转发到 Gradio upstream。
- 已选择 React 的浏览器可通过版本切换接口改回 Gradio。
- Gradio、其依赖和测试在迁移期保留，因此回滚不需要恢复已删除代码。
- API 新增接口为兼容性扩展；回滚 React 不要求回滚数据库。

## 18. 主要决策与放弃方案

### 18.1 选择轻量 SPA

选择 React + TypeScript + Vite，而不是 Umi 或 Next.js。当前系统已有 FastAPI 后端，不需要第二套服务端渲染运行时；项目规模也不需要企业框架的完整插件体系。

### 18.2 选择 Cookie 而不是全局变量

全局变量会让一个用户的切换影响全部用户，并且在多 worker、多容器和重启场景中不一致。Cookie 能按浏览器隔离偏好，并保持无状态部署。

### 18.3 选择网关内部路由而不是公开双路径

公开 `/dashboard` 保持稳定。React 与 Gradio 使用内部资源和挂载路径隔离，由 Nginx 根据 Cookie 分发，满足用户对同一路由和手动切换的要求。

### 18.4 不使用 iframe

iframe 会增加高度、焦点、导航、可访问性和错误恢复问题，并使 Gradio 依赖 React 外壳，不适合作为可靠回退版本。

## 19. 验收标准

1. 无 UI Cookie 访问 `/dashboard` 时展示 React。
2. 在两个 UI 中均可切换版本，地址栏服务器路径保持 `/dashboard`。
3. 刷新和重新打开浏览器后保留上次 UI 选择。
4. React 覆盖现有 Gradio 的全部用户功能和行为一致性清单。
5. 两个 UI 使用相同用户、订阅、报告、通知和数据库状态。
6. React 不直接访问数据库或复制 Python 业务规则。
7. Gradio 在 React 全量验收前始终可用。
8. 所有后端、React 和端到端测试通过。
9. 生产环境不运行 Node.js 服务。
10. 切换和回滚不需要数据库迁移。
