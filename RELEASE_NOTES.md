# Git Sentinel Release Notes

## v2.0.0

发布日期：2026-07-22

### 主要更新

- `/dashboard` 默认提供全量重构的 React 单页应用，覆盖登录注册、订阅管理、报告生成与管理、账号设置等原 Gradio 交互。
- 保留 Gradio 版本；两版使用相同公开路由，通过 HttpOnly `github_sentinel_ui_version` Cookie 手动切换。
- 新增类型化报告接口、共享手动报告服务与 OpenAPI 生成客户端，React 和 Gradio 共用业务语义。
- 新增生产 Nginx 分流配置、开发 Vite 直连代理、前端多阶段镜像、桌面与移动端 Playwright E2E，以及后端/前端/浏览器 CI 矩阵。
- React Dashboard 使用 History 路由，支持直接访问或刷新 `/dashboard/login`、`/dashboard/subscriptions`、`/dashboard/reports` 等嵌套页面。
- 回退时无需更改路由或重新部署；将界面版本切换为 `gradio` 后重新访问 `/dashboard` 即可。

