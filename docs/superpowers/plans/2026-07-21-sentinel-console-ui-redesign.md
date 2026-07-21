# Sentinel Console UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the React dashboard presentation as the approved Sentinel Console while preserving all existing routes, API behavior, authentication, Cookie semantics, and Gradio compatibility.

**Architecture:** Keep business state inside the existing feature pages and introduce only two shared presentation boundaries: `PageHeader` for authenticated page framing and `AuthLayout` for public authentication screens. `AppShell` owns responsive navigation and the presentation-only collapsed preference; feature CSS owns page-specific layout and overflow containment.

**Tech Stack:** React 19, TypeScript 5.9, Ant Design 6, React Router 7, TanStack Query 5, Vitest, Testing Library, Playwright, Vite 8.

## Global Constraints

- Public React and Gradio route remains `/dashboard`.
- UI version selection remains the existing HttpOnly Cookie workflow.
- No FastAPI, OpenAPI, database, authentication, or Gradio changes.
- No new runtime dependency.
- Desktop sidebar is approximately `232px` expanded and `68px` collapsed.
- Mobile navigation switches to a drawer at `900px` and below.
- Report controls use an approximately `320px` column with `minmax(0, 1fr)` report content.
- Colors, radii, typography, focus visibility, and responsive behavior follow `2026-07-21-sentinel-console-ui-redesign-design.md`.

---

### Task 1: Shared Console Shell And Navigation

**Files:**
- Create: `frontend/src/components/PageHeader.tsx`
- Modify: `frontend/src/components/AppShell.tsx`
- Modify: `frontend/src/components/UiVersionSwitch.tsx`
- Modify: `frontend/src/app/App.test.tsx`
- Modify: `frontend/src/components/UiVersionSwitch.test.tsx`
- Modify: `frontend/src/styles/tokens.ts`
- Modify: `frontend/src/styles/global.css`

**Interfaces:**
- Produces: `PageHeader({ title, description?, actions? })` for feature pages.
- Produces: `UiVersionSwitch({ compact?: boolean })` for expanded and collapsed navigation.
- Persists: `github_sentinel_sidebar_collapsed` with string values `true` or `false` in `localStorage`.

- [ ] **Step 1: Write failing shell tests**

Add tests that click `收起主导航`, assert the shell exposes `展开主导航`, verify `localStorage.getItem("github_sentinel_sidebar_collapsed") === "true"`, remount, and assert the collapsed state is restored. Add a compact UI-version test that opens `切换界面版本` and selects Gradio through the existing mutation.

- [ ] **Step 2: Run focused tests and verify failure**

Run: `pnpm --dir frontend exec vitest run src/app/App.test.tsx src/components/UiVersionSwitch.test.tsx`

Expected: FAIL because collapse controls and compact version selection do not exist.

- [ ] **Step 3: Implement the shell and shared header**

Implement typed props:

```tsx
type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
};

type UiVersionSwitchProps = {
  compact?: boolean;
};
```

Use an initializer that treats only the exact stored string `"true"` as collapsed, persist on toggle, add accessible tooltips to collapsed links, and render the compact version selector without duplicating mutation logic. Update tokens and shell CSS to the approved palette and stable widths.

- [ ] **Step 4: Run focused tests and verify success**

Run: `pnpm --dir frontend exec vitest run src/app/App.test.tsx src/components/UiVersionSwitch.test.tsx`

Expected: all focused tests pass.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/PageHeader.tsx frontend/src/components/AppShell.tsx frontend/src/components/UiVersionSwitch.tsx frontend/src/app/App.test.tsx frontend/src/components/UiVersionSwitch.test.tsx frontend/src/styles/tokens.ts frontend/src/styles/global.css
git commit -m "feat(frontend): redesign dashboard shell"
```

### Task 2: Centered Authentication Experience

**Files:**
- Create: `frontend/src/components/AuthLayout.tsx`
- Modify: `frontend/src/features/auth/LoginPage.tsx`
- Modify: `frontend/src/features/auth/RegisterPage.tsx`
- Modify: `frontend/src/features/auth/auth.test.tsx`
- Modify: `frontend/src/styles/global.css`

**Interfaces:**
- Produces: `AuthLayout({ title, alternateText, alternateLinkText, alternateTo, children })`.
- Consumes: existing login/register forms and API mutations without contract changes.

- [ ] **Step 1: Write failing authentication layout tests**

Assert login and registration render a named form region, the correct alternate route link, and the product label inside a centered authentication surface. Retain existing validation and navigation assertions.

- [ ] **Step 2: Run authentication tests and verify failure**

Run: `pnpm --dir frontend exec vitest run src/features/auth/auth.test.tsx`

Expected: FAIL because the shared named authentication surface does not exist.

- [ ] **Step 3: Implement `AuthLayout` and migrate forms**

Move product/title/link framing into `AuthLayout`, remove inline max-width styles, make the primary action full width, and keep all field names, validation, autocomplete values, mutation handling, and redirects unchanged.

- [ ] **Step 4: Run authentication tests and verify success**

Run: `pnpm --dir frontend exec vitest run src/features/auth/auth.test.tsx`

Expected: all authentication tests pass.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/AuthLayout.tsx frontend/src/features/auth/LoginPage.tsx frontend/src/features/auth/RegisterPage.tsx frontend/src/features/auth/auth.test.tsx frontend/src/styles/global.css
git commit -m "refactor(frontend): center authentication workspace"
```

### Task 3: Operational Feature Pages And Report Containment

**Files:**
- Modify: `frontend/src/features/subscriptions/SubscriptionsPage.tsx`
- Modify: `frontend/src/features/reports/ReportCenterPage.tsx`
- Modify: `frontend/src/features/reports/ReportFilters.tsx`
- Modify: `frontend/src/features/reports/ReportPreview.tsx`
- Modify: `frontend/src/features/reports/ReportManagementPage.tsx`
- Modify: `frontend/src/features/auth/AccountPage.tsx`
- Modify: `frontend/src/features/reports/reportCenter.test.tsx`
- Modify: `frontend/src/features/reports/reportManagement.test.tsx`
- Modify: `frontend/src/features/auth/account.test.tsx`
- Modify: `frontend/src/styles/global.css`

**Interfaces:**
- Consumes: `PageHeader` from Task 1.
- Preserves: every existing field label, accessible command name, API call, query key, and mutation.

- [ ] **Step 1: Write failing page-structure tests**

Assert report center exposes `浏览报告` and `生成报告` sections, report management exposes a named batch toolbar with selected-count feedback, and account settings expose distinct `账号信息`, `修改密码`, and `退出当前账号` regions.

- [ ] **Step 2: Run focused feature tests and verify failure**

Run: `pnpm --dir frontend exec vitest run src/features/reports/reportCenter.test.tsx src/features/reports/reportManagement.test.tsx src/features/auth/account.test.tsx src/features/subscriptions/subscriptions.test.tsx`

Expected: FAIL for the new structural regions while existing behavior assertions remain green.

- [ ] **Step 3: Implement feature-page presentation**

Use `PageHeader` consistently. Split report controls into the two confirmed sections, keep the status stack above the preview, add selection count to report management, and separate logout from password submission. Add CSS rules including:

```css
.report-center {
  display: grid;
  grid-template-columns: minmax(280px, 320px) minmax(0, 1fr);
}

.report-center__main,
.report-preview,
.report-preview__markdown {
  min-width: 0;
  max-width: 100%;
}

.report-preview__markdown table,
.report-preview__markdown pre {
  display: block;
  max-width: 100%;
  overflow-x: auto;
}
```

At `900px` and below, stack the report controls above the preview. Maintain stable table action columns and prevent long repository/report text from resizing commands.

- [ ] **Step 4: Run focused feature tests and verify success**

Run the same focused command from Step 2.

Expected: all focused tests pass.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/features frontend/src/styles/global.css
git commit -m "refactor(frontend): redesign operational pages"
```

### Task 4: Responsive And Visual Regression Verification

**Files:**
- Modify: `frontend/e2e/auth.spec.ts`
- Modify: `frontend/e2e/reports.spec.ts`
- Modify: `frontend/e2e/subscriptions.spec.ts`
- Modify: `frontend/e2e/account.spec.ts`

**Interfaces:**
- Consumes: the existing deterministic E2E seed and Playwright desktop/mobile projects.
- Produces: screenshot and overflow assertions for the redesigned layouts.

- [ ] **Step 1: Extend viewport assertions**

For authentication, subscriptions, reports, and account pages, assert `document.documentElement.scrollWidth <= window.innerWidth + 1`. Add screenshot evidence through `testInfo.outputPath(...)`. In the report test, also assert the control region and report article bounding boxes do not intersect on desktop.

- [ ] **Step 2: Run complete static and unit verification**

```bash
pnpm --dir frontend exec vitest run
pnpm --dir frontend exec tsc --noEmit
pnpm --dir frontend build
pnpm --dir frontend exec playwright test --list
```

Expected: 8 unit-test files pass, TypeScript exits zero, Vite builds, and Playwright lists both desktop and mobile projects.

- [ ] **Step 3: Run browser verification where available**

Seed `data/github_sentinel_e2e.db`, start FastAPI with scheduler and notification worker disabled, start Vite, and run React-compatible Playwright workflows at desktop and mobile viewports. Use production Compose gateway for the UI-version workflow when Docker is available.

Expected: no horizontal overflow, no report-column intersection, readable authentication layout, and successful screenshots.

- [ ] **Step 4: Inspect screenshots**

Review desktop `1920x1080`, desktop `1366x768`, and Pixel 7 screenshots. Reject the implementation if controls overlap, text clips, the collapsed shell shifts page width incorrectly, or Markdown escapes its column.

- [ ] **Step 5: Commit**

```bash
git add frontend/e2e
git commit -m "test(e2e): cover Sentinel Console layouts"
```

## Final Verification

```bash
git diff --check
pnpm --dir frontend exec vitest run
pnpm --dir frontend exec tsc --noEmit
pnpm --dir frontend build
pnpm --dir frontend exec playwright test --list
```

When Docker is installed:

```bash
docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d --build
pnpm --dir frontend exec playwright test
docker compose -f docker-compose.yml -f docker-compose.e2e.yml down
```
