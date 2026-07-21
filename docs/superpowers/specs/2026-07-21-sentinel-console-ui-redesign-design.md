# Sentinel Console UI Redesign

**Date:** 2026-07-21  
**Status:** Approved design  
**Scope:** React dashboard only; Gradio behavior and all public backend contracts remain unchanged

## 1. Objective

Redesign the React dashboard as a restrained professional operations console. The redesign must correct the report-center overlap and the unbalanced authentication layout while preserving every existing workflow, public base route, API contract, Cookie rule, and user-visible capability.

The target users repeatedly scan repositories, generate and inspect reports, manage stored reports, and maintain their account. The interface therefore prioritizes information density, predictable placement, readable long-form reports, and efficient repeated actions over marketing presentation or decorative composition.

## 2. Confirmed Decisions

- Visual direction: **Sentinel Console**, a professional operations console.
- Navigation: collapsible desktop sidebar and mobile drawer.
- Authentication: centered login and registration panel.
- Report center: fixed-width control sidebar plus flexible report body.
- Theme: light workspace only, with a dark navigation sidebar.
- Public route: both React and Gradio continue to use `/dashboard`.
- React internal navigation uses History API paths beneath `/dashboard` and contains no URL hash.
- UI version preference: continue using the existing HttpOnly Cookie.
- Sidebar collapsed preference: store locally in `localStorage` because it is presentation-only and does not affect server routing.

## 3. Visual System

### 3.1 Palette

| Role | Value | Usage |
| --- | --- | --- |
| Navigation | `#17212B` | Sidebar and strong product framing |
| Workspace | `#F3F5F7` | Application background |
| Surface | `#FFFFFF` | Forms, tables, report body, dialogs |
| Primary | `#176B55` | Primary actions and selected navigation |
| Information | `#256C99` | Links, neutral information, focus support |
| Danger | `#B23A3A` | Destructive actions and error emphasis |

Green communicates primary action and successful state, blue carries informational emphasis, and red is reserved for destructive or failed states. Neutral grays provide most of the visual area so the application does not read as a single-hue theme.

### 3.2 Typography And Shape

- Use the existing system font stack; introduce no font dependency or network request.
- Keep dashboard page headings compact and subordinate to the working surface.
- Use a clear hierarchy for labels, table text, metadata, and Markdown headings.
- Use `4px` to `8px` radii only.
- Prefer dividers, alignment, and spacing over decorative cards.
- Keep letter spacing at zero.

### 3.3 Signature Element

The persistent top bar acts as a compact context strip: current module on the left, relevant page context in the center when available, and account identity on the right. It provides a stable operations-console identity without adding decoration.

## 4. Application Shell

### 4.1 Desktop

```text
+--------------+----------------------------------------------+
| Brand / Fold | Current module / page context          User |
+--------------+----------------------------------------------+
| Main nav     | Page title                     Page actions |
|              +----------------------------------------------+
| Icons + text |                                              |
|              |                 Page content                 |
|              |                                              |
| UI version   |                                              |
+--------------+----------------------------------------------+
```

- Expanded sidebar width: approximately `232px`.
- Collapsed sidebar width: approximately `68px`.
- Collapsed navigation shows icons with accessible tooltips.
- Top bar height: approximately `56px`.
- Main content maximum width: approximately `1440px`, with page-specific full-width behavior where necessary.
- Sidebar state persists in `localStorage`; invalid or missing values fall back to expanded.
- UI version switch remains at the bottom of the expanded sidebar. In collapsed mode, an icon button opens a small selection surface.

### 4.2 Mobile

- At `900px` and below, remove the fixed sidebar from document flow.
- Open navigation in a drawer from the top-bar menu button.
- Keep the current module and account control visible without overlap.
- All fixed-format controls must preserve stable dimensions and readable labels.

## 5. Authentication

Login and registration share a dedicated `AuthLayout`-style presentation:

- Full-height neutral workspace with a restrained product mark.
- Centered form surface with a target width of approximately `400px`.
- Product name, page title, form, error feedback, primary action, and route link form one vertical sequence.
- Primary submit action spans the available form width.
- Keyboard focus order follows the visual order.
- Mobile widths use the viewport with consistent edge padding and no horizontal overflow.

The authentication redesign does not alter validation, request payloads, session handling, or post-login navigation.

## 6. Page Designs

### 6.1 Subscriptions

- Place the page title and “新建订阅” action on one aligned page header.
- Use a dense, readable table for repository records.
- Keep create and edit operations in the existing dialog workflow.
- Keep destructive deletion behind explicit confirmation.
- Prevent long repository names and targets from resizing action columns.

### 6.2 Report Center

- Use a fixed control column of approximately `320px` and a flexible report column defined with `minmax(0, 1fr)`.
- Divide controls into two unframed sections: report browsing and report generation.
- Keep query/generation status above the report body in the report column.
- Allow the control column to remain stable while the report body consumes remaining width.
- At mobile widths, stack controls before the report body.
- Constrain Markdown headings, tables, code blocks, images, and long links to the report column.
- Preserve report selection, generation, notification option, copying, and feedback behavior.

### 6.3 Report Management

- Combine filters, selection count, and batch actions in a single predictable toolbar.
- Give the report table the primary page area.
- Keep batch actions visible when records are selected.
- Preserve preview and deletion semantics.

### 6.4 Account Settings

- Separate account identity, password change, and logout into distinct page regions.
- Keep logout visually and structurally separate from password submission.
- Preserve current password rules, errors, session invalidation, and navigation behavior.

## 7. Shared Components

The implementation may introduce small presentation components only when they remove meaningful duplication:

- `PageHeader`: title, compact supporting context, and page-level actions.
- `SectionPanel`: bounded operational section with heading and content; it must not create cards inside cards.
- `AuthLayout`: shared login/registration page frame.

Components continue to use Ant Design primitives and Lucide-equivalent existing Ant icons. No new runtime dependency is allowed.

## 8. Interaction And State

- Initial page loading uses local Spin or skeleton feedback without shifting the entire shell.
- Mutations disable only the relevant action surface.
- Errors appear adjacent to the operation that failed.
- Empty states state the next available action without feature-description copy.
- Familiar icon-only controls include tooltips and accessible labels.
- Visible keyboard focus remains present throughout the application.
- Reduced-motion preferences are respected if any transition is introduced.

## 9. Contracts And Data Flow

No backend contract changes are part of this redesign:

- No FastAPI endpoint, Pydantic schema, OpenAPI type, or database model changes.
- No authentication or authorization behavior changes.
- The public base remains `/dashboard`; React child routes use `/dashboard/<view>` with Nginx SPA fallback.
- No change to `github_sentinel_ui_version=react|gradio` Cookie semantics.
- No change to Gradio behavior.

The only new persisted client value is the sidebar presentation preference in `localStorage`. It carries no sensitive data and never enters an HTTP request.

## 10. Expected Implementation Scope

Primary files include:

- `frontend/src/components/AppShell.tsx`
- `frontend/src/features/auth/LoginPage.tsx`
- `frontend/src/features/auth/RegisterPage.tsx`
- `frontend/src/features/subscriptions/SubscriptionsPage.tsx`
- `frontend/src/features/reports/ReportCenterPage.tsx`
- `frontend/src/features/reports/ReportFilters.tsx`
- `frontend/src/features/reports/ReportPreview.tsx`
- `frontend/src/features/reports/ReportManagementPage.tsx`
- `frontend/src/features/auth/AccountPage.tsx`
- `frontend/src/styles/global.css`
- `frontend/src/styles/tokens.ts`
- Related React unit and Playwright tests

Small new presentation components are allowed within the existing frontend ownership boundaries. Backend files and public contracts are explicitly out of scope.

## 11. Acceptance Criteria

1. At `1920x1080`, report controls and report content never overlap. Long headings, tables, code, and links remain within the report column.
2. At `1366x768`, primary workflows require no page-level horizontal scrolling.
3. At a Pixel 7 viewport, navigation uses a drawer and all form/button labels remain fully visible.
4. Login and registration are visually balanced, centered, keyboard navigable, and horizontally overflow-free.
5. Expanding or collapsing the sidebar never pushes content outside the viewport, and the choice survives refresh.
6. React/Gradio switching, authentication, subscription CRUD, report generation/preview/deletion, and password change preserve their existing behavior.
7. Vitest, TypeScript checking, and the Vite production build pass.
8. Playwright captures desktop and mobile evidence for authentication, subscriptions, reports, and UI switching. Production gateway E2E runs in CI when Docker is unavailable locally.

## 12. Risk And Rollback

This is an **L3 / C1** change: it spans more than six frontend files but does not alter a public contract, database, dependency, or security boundary.

Primary risks are CSS regressions, Ant Design intrinsic-width behavior, responsive overflow, and accessibility regressions around collapsed navigation. Tests and viewport screenshots target these failure modes directly.

The redesign will be delivered in focused frontend commits. Rollback consists of reverting those commits; backend and Gradio remain independently usable throughout.
