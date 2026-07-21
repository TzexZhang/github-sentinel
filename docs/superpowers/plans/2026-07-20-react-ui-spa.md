# React UI SPA Implementation Plan

> 路由决策更新（2026-07-21）：原 HashRouter 实施步骤仅保留为历史记录；当前实现使用 `BrowserRouter` 和 `/dashboard/*` Nginx SPA fallback。

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build one lightweight React SPA that fully reproduces the authenticated Gradio workflows while improving the operational layout and interaction model.

**Architecture:** The SPA lives in `frontend/`, uses hash routing under `/dashboard`, and talks only to generated FastAPI contracts. TanStack Query owns all server state; feature folders own forms and presentation; no second client-state framework is introduced.

**Tech Stack:** React, TypeScript, Vite, React Router HashRouter, TanStack Query, Ant Design, react-markdown, Vitest, Testing Library, Playwright, pnpm

**Prerequisite:** Complete `2026-07-20-react-ui-backend-foundation.md` so OpenAPI exposes the UI version, report-run, summary, and detail contracts.

---

## File Map

- Create `frontend/package.json`, `pnpm-lock.yaml`, TypeScript and Vite configuration.
- Create `frontend/src/api/client.ts`: response envelope and error handling.
- Create `frontend/src/api/schema.d.ts`: generated OpenAPI types.
- Create `frontend/src/app/App.tsx`: top-level providers and hash routes.
- Create `frontend/src/app/queryClient.ts`: QueryClient defaults.
- Create `frontend/src/app/AuthGuard.tsx`: current-user gate.
- Create `frontend/src/components/AppShell.tsx`: header, navigation, user menu, version switch.
- Create `frontend/src/components/UiVersionSwitch.tsx`: Cookie switch mutation.
- Create `frontend/src/features/auth/`: login, register, account, auth API hooks.
- Create `frontend/src/features/subscriptions/`: list, create/edit drawer, delete workflow.
- Create `frontend/src/features/reports/`: report center, preview, report management.
- Create `frontend/src/styles/`: responsive application styles and Ant Design token overrides.
- Create `frontend/src/test/render.tsx`: shared QueryClient and user-event render helper.
- Create `frontend/src/test/setup.ts`: jest-dom and deterministic test cleanup.
- Create `frontend/src/app/navigation.ts`: testable full-page dashboard replacement.
- Create `scripts/export_openapi.py`: deterministic schema export for TypeScript generation.
- Modify `pyproject.toml`: no runtime dependency change; only expose a documented export command if the project uses scripts later.

### Task 1: Scaffold the React TypeScript workspace

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/pnpm-lock.yaml`
- Create: `frontend/tsconfig.json`
- Create: `frontend/tsconfig.app.json`
- Create: `frontend/vite.config.ts`
- Create: `frontend/index.html`
- Create: `frontend/src/main.tsx`
- Create: `frontend/src/app/App.tsx`
- Create: `frontend/src/styles/global.css`

- [ ] **Step 1: Create the Vite project**

Run from the repository root:

```bash
pnpm create vite frontend --template react-ts
cd frontend
pnpm add react-router-dom @tanstack/react-query antd @ant-design/icons react-markdown rehype-sanitize openapi-fetch
pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom openapi-typescript @playwright/test
```

Expected: `frontend/package.json` and `frontend/pnpm-lock.yaml` exist and dependency installation succeeds.

- [ ] **Step 2: Replace the starter application with the project shell**

```tsx
// frontend/src/app/App.tsx
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<div>登录</div>} />
        <Route path="/register" element={<div>注册</div>} />
        <Route path="/subscriptions" element={<div>订阅仓库</div>} />
        <Route path="/reports" element={<div>报告中心</div>} />
        <Route path="/report-management" element={<div>报告管理</div>} />
        <Route path="/account" element={<div>账号设置</div>} />
        <Route path="*" element={<Navigate to="/subscriptions" replace />} />
      </Routes>
    </HashRouter>
  );
}
```

```tsx
// frontend/src/main.tsx
import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./app/App";
import "./styles/global.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

- [ ] **Step 3: Configure the `/dashboard` build base and API proxy**

```ts
// frontend/vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/dashboard/",
  plugins: [react()],
  build: {
    assetsDir: "react-assets",
  },
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8000",
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
  },
});
```

- [ ] **Step 4: Verify typecheck and production build**

Create the shared test helper before feature tests:

```tsx
// frontend/src/test/render.tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider } from "antd";
import { render, type ReactElement } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

export function renderWithProviders(ui: ReactElement) {
  const queryClient = createTestQueryClient();
  return {
    queryClient,
    user: userEvent.setup(),
    ...render(
      <ConfigProvider>
        <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
      </ConfigProvider>,
    ),
  };
}
```

```ts
// frontend/src/test/setup.ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => cleanup());
```

Run: `pnpm --dir frontend exec tsc --noEmit && pnpm --dir frontend build`

Expected: PASS and `frontend/dist/index.html` references `/dashboard/react-assets/`.

- [ ] **Step 5: Commit the frontend workspace**

```bash
git add frontend
git commit -m "feat(frontend): scaffold React dashboard"
```

### Task 2: Generate and wrap the FastAPI client

**Files:**
- Create: `scripts/export_openapi.py`
- Create: `frontend/src/api/schema.d.ts`
- Create: `frontend/src/api/client.ts`
- Create: `frontend/src/api/client.test.ts`
- Modify: `frontend/package.json`

- [ ] **Step 1: Write failing API envelope tests**

```ts
// frontend/src/api/client.test.ts
import { describe, expect, it } from "vitest";
import { unwrapResponse } from "./client";

describe("unwrapResponse", () => {
  it("returns data from a successful response", () => {
    expect(unwrapResponse({ code: 200, data: { id: 1 }, success: true })).toEqual({ id: 1 });
  });

  it("throws a structured API error", () => {
    expect(() =>
      unwrapResponse({
        code: 409,
        data: { message: "用户名已存在。", error_code: "username_conflict" },
        success: false,
      }),
    ).toThrow("用户名已存在。");
  });
});
```

- [ ] **Step 2: Run the test and verify the missing module failure**

Run: `pnpm --dir frontend vitest run src/api/client.test.ts`

Expected: FAIL because `frontend/src/api/client.ts` does not exist.

- [ ] **Step 3: Add deterministic OpenAPI export and generation scripts**

```python
# scripts/export_openapi.py
import json
from pathlib import Path

from app.main import create_app

OUTPUT = Path(__file__).resolve().parent.parent / "frontend" / "openapi.json"


def main() -> None:
    OUTPUT.write_text(
        json.dumps(create_app().openapi(), ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
```

Add package scripts:

```json
{
  "scripts": {
    "api:export": "uv run --project .. python ../scripts/export_openapi.py",
    "api:generate": "openapi-typescript openapi.json -o src/api/schema.d.ts",
    "api:sync": "pnpm api:export && pnpm api:generate"
  }
}
```

Run: `pnpm --dir frontend api:sync`

Expected: `frontend/openapi.json` and `frontend/src/api/schema.d.ts` are generated.

- [ ] **Step 4: Implement the API client**

```ts
// frontend/src/api/client.ts
import createClient from "openapi-fetch";
import type { paths } from "./schema";

export type ErrorData = { message: string; error_code: string };
export type ApiEnvelope<T> = { code: number; data: T | ErrorData | null; success: boolean };

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errorCode: string,
  ) {
    super(message);
  }
}

export function unwrapResponse<T>(response: ApiEnvelope<T>): T {
  if (!response.success) {
    const data = response.data as ErrorData;
    throw new ApiClientError(data.message, response.code, data.error_code);
  }
  return response.data as T;
}

export const api = createClient<paths>();
```

- [ ] **Step 5: Run client tests and typecheck**

Run: `pnpm --dir frontend vitest run src/api/client.test.ts && pnpm --dir frontend exec tsc --noEmit`

Expected: PASS.

- [ ] **Step 6: Commit generated contracts and client**

```bash
git add scripts/export_openapi.py frontend/openapi.json frontend/src/api frontend/package.json frontend/pnpm-lock.yaml
git commit -m "feat(frontend): add generated FastAPI client"
```

### Task 3: Implement authentication and cache isolation

**Files:**
- Create: `frontend/src/app/queryClient.ts`
- Create: `frontend/src/app/AuthGuard.tsx`
- Create: `frontend/src/features/auth/api.ts`
- Create: `frontend/src/features/auth/LoginPage.tsx`
- Create: `frontend/src/features/auth/RegisterPage.tsx`
- Create: `frontend/src/features/auth/auth.test.tsx`
- Modify: `frontend/src/app/App.tsx`
- Modify: `frontend/src/main.tsx`

- [ ] **Step 1: Write failing authentication tests**

```tsx
import { ApiClientError } from "../../api/client";
import { App } from "../../app/App";
import { renderWithProviders } from "../../test/render";
import * as authApi from "./api";

it("redirects an unauthenticated dashboard request to the React login view", async () => {
  vi.spyOn(authApi, "getCurrentUser").mockRejectedValue(
    new ApiClientError("请先登录。", 401, "authentication_required"),
  );
  renderWithProviders(<App />);
  expect(await screen.findByRole("heading", { name: "登录" })).toBeInTheDocument();
});

it("clears user queries after logout", async () => {
  vi.spyOn(authApi, "logout").mockResolvedValue(undefined);
  const { queryClient, user } = renderWithProviders(<AccountPage />);
  queryClient.setQueryData(["current-user"], { id: 1, username: "admin" });
  await user.click(screen.getByRole("button", { name: "退出登录" }));
  expect(queryClient.getQueryData(["current-user"])).toBeUndefined();
});
```

- [ ] **Step 2: Run tests and verify missing component failures**

Run: `pnpm --dir frontend vitest run src/features/auth/auth.test.tsx`

Expected: FAIL because authentication components and test helpers do not exist.

- [ ] **Step 3: Configure QueryClient**

```ts
// frontend/src/app/queryClient.ts
import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});
```

Wrap `App` with `QueryClientProvider` and Ant Design `ConfigProvider` in `main.tsx`.

- [ ] **Step 4: Implement auth API hooks and guarded routes**

Use `/api/auth/me`, `/api/auth/login`, `/api/auth/register`, `/api/auth/logout`, and `/api/auth/change-password`. `AuthGuard` renders a stable loading state, redirects 401 to `#/login`, and never retains another user's cached queries after logout.

Login fields must preserve current limits: username required, password required. Registration keeps the `[A-Za-z0-9_]{2,18}` username rule and password length 6-12.

- [ ] **Step 5: Run auth tests and typecheck**

Run: `pnpm --dir frontend vitest run src/features/auth/auth.test.tsx && pnpm --dir frontend exec tsc --noEmit`

Expected: PASS.

- [ ] **Step 6: Commit authentication**

```bash
git add frontend/src/app frontend/src/features/auth frontend/src/main.tsx
git commit -m "feat(frontend): add cookie authentication flows"
```

### Task 4: Build the application shell and UI version switch

**Files:**
- Create: `frontend/src/components/AppShell.tsx`
- Create: `frontend/src/components/UiVersionSwitch.tsx`
- Create: `frontend/src/components/UiVersionSwitch.test.tsx`
- Create: `frontend/src/app/navigation.ts`
- Create: `frontend/src/features/ui/api.ts`
- Create: `frontend/src/styles/tokens.ts`
- Modify: `frontend/src/app/App.tsx`
- Modify: `frontend/src/styles/global.css`

- [ ] **Step 1: Write the failing version-switch test**

```tsx
import { renderWithProviders } from "../test/render";
import * as navigation from "../app/navigation";
import * as uiApi from "../features/ui/api";

it("switches to Gradio and reloads the stable dashboard route", async () => {
  const setVersion = vi.spyOn(uiApi, "setUiVersion").mockResolvedValue({ version: "gradio" });
  const replace = vi.spyOn(navigation, "replaceDashboard").mockImplementation(() => undefined);
  const { user } = renderWithProviders(<UiVersionSwitch current="react" />);

  await user.click(screen.getByRole("radio", { name: "Gradio 版" }));

  expect(setVersion).toHaveBeenCalledWith("gradio");
  expect(replace).toHaveBeenCalledOnce();
});
```

```ts
// frontend/src/app/navigation.ts
export function replaceDashboard(): void {
  window.location.replace("/dashboard");
}
```

```ts
// frontend/src/features/ui/api.ts
import { api, unwrapResponse } from "../../api/client";

export async function setUiVersion(version: "react" | "gradio") {
  const { data, error } = await api.POST("/api/ui-version", { body: { version } });
  if (error) throw error;
  return unwrapResponse(data);
}
```

- [ ] **Step 2: Run the test and verify the missing component failure**

Run: `pnpm --dir frontend vitest run src/components/UiVersionSwitch.test.tsx`

Expected: FAIL because `UiVersionSwitch` is absent.

- [ ] **Step 3: Implement the switch and shell**

Use Ant Design `Segmented` for `[React 版 | Gradio 版]`. Disable the control during mutation, show a structured error notification on failure, and call `window.location.replace("/dashboard")` only after the API confirms the Cookie write.

`AppShell` contains:

```tsx
const navigation = [
  { key: "/subscriptions", label: "订阅仓库" },
  { key: "/reports", label: "报告中心" },
  { key: "/report-management", label: "报告管理" },
  { key: "/account", label: "账号设置" },
];
```

Use a fixed header, compact sidebar, responsive collapsed menu, and stable content dimensions. Do not use decorative hero sections or nested cards.

- [ ] **Step 4: Run shell tests and build**

Run: `pnpm --dir frontend vitest run src/components && pnpm --dir frontend build`

Expected: PASS.

- [ ] **Step 5: Commit the shell**

```bash
git add frontend/src/components frontend/src/styles frontend/src/app/App.tsx
git commit -m "feat(frontend): add dashboard shell and UI switch"
```

### Task 5: Implement subscription management

**Files:**
- Create: `frontend/src/features/subscriptions/api.ts`
- Create: `frontend/src/features/subscriptions/SubscriptionsPage.tsx`
- Create: `frontend/src/features/subscriptions/SubscriptionDrawer.tsx`
- Create: `frontend/src/features/subscriptions/subscriptions.test.tsx`

- [ ] **Step 1: Write failing behavior tests**

Test all of these behaviors with explicit API assertions:

```tsx
import { MemoryRouter } from "react-router-dom";
import { renderWithProviders } from "../../test/render";
import * as subscriptionApi from "./api";

it("creates a public subscription without an access token", async () => {
  const createSubscription = vi
    .spyOn(subscriptionApi, "createSubscription")
    .mockResolvedValue({ id: 1, repository_url: "https://github.com/acme/sentinel" });
  const { user } = renderWithProviders(
    <MemoryRouter><SubscriptionsPage /></MemoryRouter>,
  );
  await user.type(screen.getByLabelText("仓库地址"), "https://github.com/acme/sentinel");
  await user.click(screen.getByRole("button", { name: "创建订阅" }));
  expect(createSubscription).toHaveBeenCalledWith({
    repository_url: "https://github.com/acme/sentinel",
    interval_seconds: 86400,
    notification_channels: [],
  });
});

it("keeps the repository address read-only while editing", async () => {
  renderWithProviders(
    <SubscriptionDrawer
      open
      subscription={{
        id: 7,
        repository_url: "https://github.com/acme/sentinel",
        interval_seconds: 86400,
        notification_channels: [],
      }}
      onClose={() => undefined}
    />,
  );
  expect(screen.getByLabelText("仓库地址")).toBeDisabled();
});
```

Also test SMTP email validation, WeCom target handling, delete confirmation, query invalidation, and structured 409 errors.

- [ ] **Step 2: Run tests and verify missing feature failures**

Run: `pnpm --dir frontend vitest run src/features/subscriptions/subscriptions.test.tsx`

Expected: FAIL because the subscription feature is absent.

- [ ] **Step 3: Implement query and mutation hooks**

Use `queryKey: ["subscriptions"]`. On create, update, or delete success, invalidate that key and report keys. Never store access tokens in query data, URL state, or localStorage.

- [ ] **Step 4: Implement the page and drawer**

The table columns are platform, repository, interval, Token configured, last run, next run, status, and actions. Create mode accepts repository URL, optional Token, interval, notification type, and target. Edit mode allows only interval and notification configuration. Delete uses `Modal.confirm`.

- [ ] **Step 5: Run tests, typecheck, and build**

Run: `pnpm --dir frontend vitest run src/features/subscriptions && pnpm --dir frontend exec tsc --noEmit && pnpm --dir frontend build`

Expected: PASS.

- [ ] **Step 6: Commit subscriptions**

```bash
git add frontend/src/features/subscriptions
git commit -m "feat(frontend): migrate subscription management"
```

### Task 6: Implement the report center

**Files:**
- Create: `frontend/src/features/reports/api.ts`
- Create: `frontend/src/features/reports/ReportCenterPage.tsx`
- Create: `frontend/src/features/reports/ReportFilters.tsx`
- Create: `frontend/src/features/reports/ReportPreview.tsx`
- Create: `frontend/src/features/reports/reportCenter.test.tsx`

- [ ] **Step 1: Write failing date and notification tests**

```tsx
it("defaults report generation to the most recent seven-day range", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-07-20T08:00:00+08:00"));
  renderWithProviders(<ReportCenterPage />);
  expect(screen.getByLabelText("生成开始日期")).toHaveValue("2026-07-14");
  expect(screen.getByLabelText("生成结束日期")).toHaveValue("2026-07-20");
  vi.useRealTimers();
});

it("requests immediate notification when selected", async () => {
  const runReport = vi.spyOn(reportApi, "runReport").mockResolvedValue({
    report: {
      id: 9,
      subscription_id: 1,
      name: "acme_sentinel_2026-07-14_2026-07-20",
      generated_at: "2026-07-20 12:00:00",
      period_start_date: "2026-07-14",
      period_end_date: "2026-07-20",
      content_markdown: "# report",
    },
    notification: {
      requested: true,
      status: "sent",
      sent_count: 1,
      queued_count: 0,
      failed_count: 0,
    },
  });
  const { user } = renderWithProviders(<ReportCenterPage />);
  await user.click(screen.getByLabelText("生成后发送通知"));
  await user.click(screen.getByRole("button", { name: "生成报告" }));
  expect(runReport).toHaveBeenCalledWith(expect.objectContaining({ send_notification: true }));
});
```

Add tests for 1/3/5/7/30-day filters, custom dates, invalid ranges, sent/queued/failed/not-configured messages, report selection, and copy behavior.

- [ ] **Step 2: Run tests and verify failures**

Run: `pnpm --dir frontend vitest run src/features/reports/reportCenter.test.tsx`

Expected: FAIL because report components are absent.

- [ ] **Step 3: Implement report queries and generation mutation**

Use keys `["reports", subscriptionId, filters]` and `["report", reportId]`. Generate through `/subscriptions/{id}/report-runs`; invalidate report lists and seed the returned detail into `["report", report.id]`.

- [ ] **Step 4: Implement responsive controls and safe Markdown preview**

Desktop uses fixed left controls and flexible right preview. Mobile stacks controls above preview. Render Markdown with `react-markdown` and `rehype-sanitize`; do not enable raw HTML. Copy uses the Clipboard API and reports success or failure.

- [ ] **Step 5: Run report tests and build**

Run: `pnpm --dir frontend vitest run src/features/reports/reportCenter.test.tsx && pnpm --dir frontend build`

Expected: PASS.

- [ ] **Step 6: Commit the report center**

```bash
git add frontend/src/features/reports
git commit -m "feat(frontend): migrate report center"
```

### Task 7: Implement report management and account settings

**Files:**
- Create: `frontend/src/features/reports/ReportManagementPage.tsx`
- Create: `frontend/src/features/reports/reportManagement.test.tsx`
- Create: `frontend/src/features/auth/AccountPage.tsx`
- Create: `frontend/src/features/auth/account.test.tsx`

- [ ] **Step 1: Write failing report selection tests**

```tsx
it("selects and clears all visible reports", async () => {
  vi.spyOn(reportApi, "listReportSummaries").mockResolvedValue([
    { id: 7, subscription_id: 1, name: "first", generated_at: "2026-07-20 10:00:00" },
    { id: 8, subscription_id: 1, name: "second", generated_at: "2026-07-20 11:00:00" },
  ]);
  const { user } = renderWithProviders(<ReportManagementPage />);
  await screen.findByText("first");
  await user.click(screen.getByRole("button", { name: "全部勾选" }));
  expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(3);
  await user.click(screen.getByRole("button", { name: "取消勾选" }));
  expect(screen.queryAllByRole("checkbox", { checked: true })).toHaveLength(0);
});
```

Test delete confirmation, cross-user 404 handling, and report query invalidation.

- [ ] **Step 2: Write failing account tests**

Test current-password failure, 6-12 character new-password validation, successful password change, and logout cache clearing.

- [ ] **Step 3: Run tests and verify missing component failures**

Run: `pnpm --dir frontend vitest run src/features/reports/reportManagement.test.tsx src/features/auth/account.test.tsx`

Expected: FAIL because both pages are absent.

- [ ] **Step 4: Implement report management**

Use Ant Design row selection with explicit `selectedRowKeys`. “全部勾选” selects IDs returned by the current user-scoped query; “取消勾选” clears them. Batch delete requires confirmation and refreshes all report queries.

- [ ] **Step 5: Implement account settings**

Display immutable identity fields, provide a change-password form, and expose logout. Never display password hashes, session IDs, or access tokens.

- [ ] **Step 6: Run feature tests and commit**

Run: `pnpm --dir frontend vitest run src/features/reports src/features/auth && pnpm --dir frontend build`

Expected: PASS.

```bash
git add frontend/src/features/reports frontend/src/features/auth
git commit -m "feat(frontend): add report management and account settings"
```

### Task 8: Complete accessibility and responsive verification

**Files:**
- Modify: `frontend/src/styles/global.css`
- Modify: React components with failed accessibility assertions
- Create: `frontend/src/app/App.test.tsx`

- [ ] **Step 1: Add application-level tests**

Assert keyboard-accessible navigation, visible focus states, non-overlapping loading states, mobile menu behavior, and route fallback to subscriptions.

- [ ] **Step 2: Run all frontend tests**

Run: `pnpm --dir frontend vitest run`

Expected: PASS.

- [ ] **Step 3: Run typecheck, lint, and build**

Run: `pnpm --dir frontend exec tsc --noEmit && pnpm --dir frontend build`

Expected: PASS and no text overflow in the generated application shell.

- [ ] **Step 4: Commit frontend hardening**

```bash
git add frontend
git commit -m "test(frontend): verify dashboard accessibility and layout"
```
