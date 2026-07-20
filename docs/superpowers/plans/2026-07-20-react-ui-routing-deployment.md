# React UI Routing and Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve React and Gradio at the same public `/dashboard` route, default to React, persist per-browser selection in an HttpOnly Cookie, and verify production deployment end to end.

**Architecture:** Gradio moves to an internal FastAPI mount. Nginx reads `github_sentinel_ui_version` and either serves the React build or internally proxies the request to Gradio while preserving `/dashboard` as the public root path. Production keeps two containers and no Node.js runtime service.

**Tech Stack:** Nginx, Docker multi-stage builds, Docker Compose, FastAPI, Gradio, React/Vite build output, Playwright

**Prerequisite:** Complete `2026-07-20-react-ui-backend-foundation.md` and `2026-07-20-react-ui-spa.md` before changing public routing.

---

## File Map

- Create `deploy/nginx/Dockerfile`: build React and package it into Nginx.
- Create `deploy/nginx/github-sentinel.dev.conf`: optional local gateway to Vite and FastAPI.
- Modify `deploy/nginx/github-sentinel.conf`: Cookie-based `/dashboard` routing.
- Modify `docker-compose.yml`: build the custom Nginx image.
- Create `docker-compose.dev.yml`: FastAPI, Vite, and Nginx development gateway.
- Modify `app/main.py`: mount Gradio internally and protect its internal routes.
- Modify `app/ui/gradio_app.py`: visible React/Gradio version switch.
- Modify `tests/test_auth.py`: internal Gradio authentication tests.
- Modify `tests/test_health.py`: root and internal mount behavior.
- Modify `tests/test_gradio_ui.py`: Gradio switch markup test.
- Create `frontend/playwright.config.ts`: production-gateway test configuration.
- Create `frontend/e2e/`: authentication, switching, subscription, report, and account workflows.
- Create `scripts/seed_e2e.py`: deterministic users, subscriptions, events, and reports.
- Create `docker-compose.e2e.yml`: isolated SQLite and disabled external integrations.
- Create `.github/workflows/ci.yml`: Python and frontend verification.
- Modify `.dockerignore`: retain required frontend build files while excluding frontend caches.
- Modify `README.md`, `README-EN.md`, and `PROJECT_STRUCTURE.md`: development, deployment, route, and rollback documentation.

### Task 1: Move Gradio to an authenticated internal mount

**Files:**
- Modify: `app/main.py`
- Modify: `tests/test_auth.py`
- Modify: `tests/test_health.py`

- [ ] **Step 1: Write failing internal-mount tests**

```python
async def test_internal_gradio_mount_requires_login(anonymous_client):
    response = await anonymous_client.get("/_ui/gradio/")
    assert response.status_code == 303
    assert response.headers["location"] == "/login"


async def test_authenticated_internal_gradio_mount_serves_ui(client):
    response = await client.get("/_ui/gradio/")
    assert response.status_code == 200
    assert "Git Sentinel Dashboard" in response.text


async def test_root_still_redirects_to_stable_dashboard(anonymous_client):
    response = await anonymous_client.get("/", follow_redirects=False)
    assert response.status_code == 307
    assert response.headers["location"] == "/dashboard"
```

- [ ] **Step 2: Run tests and verify 404 failures for the internal mount**

Run: `uv run pytest tests/test_auth.py tests/test_health.py -q`

Expected: FAIL because Gradio is still mounted at `/dashboard`.

- [ ] **Step 3: Generalize dashboard authentication protection**

Replace the single path check with explicit protected prefixes:

```python
PROTECTED_UI_PREFIXES = ("/dashboard", "/_ui/gradio")


def _is_protected_ui_path(path: str) -> bool:
    return any(path == prefix or path.startswith(f"{prefix}/") for prefix in PROTECTED_UI_PREFIXES)
```

Use this helper in `DashboardAuthMiddleware`. Keep `/api` authentication in dependencies.

- [ ] **Step 4: Mount Gradio at the internal path**

```python
return gr.mount_gradio_app(
    app,
    build_gradio_app(),
    path="/_ui/gradio",
    root_path="/dashboard",
)
```

Do not add a public redirect to `/_ui/gradio`. Nginx will rewrite public Gradio requests internally.

- [ ] **Step 5: Run authentication and health tests**

Run: `uv run pytest tests/test_auth.py tests/test_health.py -q`

Expected: PASS.

- [ ] **Step 6: Commit the internal mount**

```bash
git add app/main.py tests/test_auth.py tests/test_health.py
git commit -m "refactor(ui): move Gradio behind internal mount"
```

### Task 2: Add the Gradio version switch

**Files:**
- Modify: `app/ui/gradio_app.py`
- Modify: `tests/test_gradio_ui.py`

- [ ] **Step 1: Write the failing markup test**

```python
def test_gradio_ui_contains_react_version_switch():
    ui = build_gradio_app()
    rendered = str(ui.config)
    assert "React 版" in rendered
    assert "Gradio 版" in rendered
    assert "/api/ui-version" in rendered
```

- [ ] **Step 2: Run the test and verify failure**

Run: `uv run pytest tests/test_gradio_ui.py::test_gradio_ui_contains_react_version_switch -v`

Expected: FAIL because the switch does not exist.

- [ ] **Step 3: Add a stable switch component**

Insert `gr.HTML` directly below the product heading. The Gradio option is selected and disabled. The React button executes this exact flow:

```javascript
async function switchToReactUi() {
  const response = await fetch("/api/ui-version", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({version: "react"}),
  });
  if (!response.ok) {
    throw new Error("UI version switch failed");
  }
  window.location.replace("/dashboard");
}
```

Render errors beside the switch and keep the existing Gradio page usable when the request fails.

- [ ] **Step 4: Run Gradio tests**

Run: `uv run pytest tests/test_gradio_ui.py -q`

Expected: PASS.

- [ ] **Step 5: Commit the Gradio switch**

```bash
git add app/ui/gradio_app.py tests/test_gradio_ui.py
git commit -m "feat(gradio): add React version switch"
```

### Task 3: Package React in a custom Nginx image

**Files:**
- Create: `deploy/nginx/Dockerfile`
- Modify: `.dockerignore`
- Modify: `docker-compose.yml`

- [ ] **Step 1: Add the multi-stage Nginx Dockerfile**

```dockerfile
FROM node:22-alpine AS frontend-build

WORKDIR /src/frontend
RUN corepack enable
COPY frontend/package.json frontend/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY frontend/ ./
RUN pnpm build

FROM nginx:alpine
COPY deploy/nginx/github-sentinel.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend-build /src/frontend/dist /usr/share/nginx/html/dashboard
```

- [ ] **Step 2: Preserve frontend sources in Docker context**

Add these exclusions without excluding `frontend/src` or the lockfile:

```text
frontend/node_modules
frontend/dist
frontend/test-results
frontend/playwright-report
```

- [ ] **Step 3: Build Nginx instead of pulling the plain image**

```yaml
nginx:
  build:
    context: .
    dockerfile: deploy/nginx/Dockerfile
  container_name: github-sentinel-nginx
  restart: unless-stopped
  depends_on:
    - github-sentinel
  ports:
    - "7680:7680"
```

Remove the old configuration bind mount because the custom image now contains the reviewed configuration.

- [ ] **Step 4: Build the image**

Run: `docker-compose build nginx`

Expected: the frontend build succeeds and `/usr/share/nginx/html/dashboard/index.html` exists in the final image.

- [ ] **Step 5: Commit the build pipeline**

```bash
git add deploy/nginx/Dockerfile .dockerignore docker-compose.yml
git commit -m "build(frontend): package React dashboard in Nginx"
```

### Task 4: Route `/dashboard` by Cookie in Nginx

**Files:**
- Modify: `deploy/nginx/github-sentinel.conf`

- [ ] **Step 1: Add the validated Cookie map**

```nginx
map $cookie_github_sentinel_ui_version $dashboard_is_gradio {
    default 0;
    gradio 1;
}
```

Unknown and missing values map to React.

- [ ] **Step 2: Add React asset and dashboard locations**

```nginx
location ^~ /dashboard/react-assets/ {
    root /usr/share/nginx/html;
    try_files $uri =404;
    expires 1y;
    add_header Cache-Control "public, immutable" always;
}

location ^~ /dashboard {
    error_page 418 = @gradio_dashboard;
    if ($dashboard_is_gradio) { return 418; }

    root /usr/share/nginx/html;
    try_files $uri $uri/ /dashboard/index.html;
    add_header Vary Cookie always;
    add_header Cache-Control "private, no-store" always;
}
```

The `if` performs only `return`, which keeps it out of Nginx rewrite-side mutation patterns.

- [ ] **Step 3: Add the internal Gradio named location**

```nginx
location @gradio_dashboard {
    rewrite ^/dashboard/?(.*)$ /_ui/gradio/$1 break;
    proxy_pass http://github-sentinel:7680;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Prefix /dashboard;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 300s;
    add_header Vary Cookie always;
    add_header Cache-Control "private, no-store" always;
}

location ^~ /_ui/ {
    return 404;
}
```

Keep `/api/`, `/login`, and callback routes proxied to FastAPI. Change `/` to return `307 /dashboard`.

- [ ] **Step 4: Validate Nginx syntax**

Run: `docker-compose run --rm nginx nginx -t`

Expected: `syntax is ok` and `test is successful`.

- [ ] **Step 5: Manually verify both branches**

Run:

```bash
curl -I http://127.0.0.1:7680/dashboard
curl -I --cookie "github_sentinel_ui_version=gradio" http://127.0.0.1:7680/dashboard
```

Expected: the first response is React HTML; the second reaches authenticated Gradio behavior. Neither response redirects to a public Gradio path.

- [ ] **Step 6: Commit routing**

```bash
git add deploy/nginx/github-sentinel.conf
git commit -m "feat(proxy): route dashboard by UI version cookie"
```

### Task 5: Add a full-stack development gateway

**Files:**
- Create: `deploy/nginx/github-sentinel.dev.conf`
- Create: `docker-compose.dev.yml`
- Modify: `frontend/vite.config.ts`

- [ ] **Step 1: Define the Vite development service**

```yaml
services:
  frontend:
    image: node:22-alpine
    working_dir: /workspace/frontend
    command: sh -c "corepack enable && pnpm install --frozen-lockfile && pnpm dev --host 0.0.0.0"
    volumes:
      - .:/workspace
      - frontend-node-modules:/workspace/frontend/node_modules
    expose:
      - "5173"

volumes:
  frontend-node-modules:
```

Compose this with the existing FastAPI and Nginx services. Mount `github-sentinel.dev.conf` into the development Nginx container.

- [ ] **Step 2: Proxy the React branch to Vite**

The development Nginx config uses the same Cookie map. Its React dashboard named location proxies to `http://frontend:5173`; its Gradio location proxies to `http://github-sentinel:7680/_ui/gradio`. Include WebSocket headers for both Vite HMR and Gradio.

- [ ] **Step 3: Start the gateway**

Run: `docker-compose -f docker-compose.yml -f docker-compose.dev.yml up --build`

Expected: `http://127.0.0.1:7680/dashboard` supports Vite HMR and the React/Gradio switch without changing the public path.

- [ ] **Step 4: Commit development routing**

```bash
git add deploy/nginx/github-sentinel.dev.conf docker-compose.dev.yml frontend/vite.config.ts
git commit -m "build(dev): add dual UI development gateway"
```

### Task 6: Add Playwright dual-version and parity tests

**Files:**
- Create: `frontend/playwright.config.ts`
- Create: `frontend/e2e/auth.spec.ts`
- Create: `frontend/e2e/ui-version.spec.ts`
- Create: `frontend/e2e/subscriptions.spec.ts`
- Create: `frontend/e2e/reports.spec.ts`
- Create: `frontend/e2e/account.spec.ts`
- Create: `scripts/seed_e2e.py`
- Create: `docker-compose.e2e.yml`
- Modify: `frontend/package.json`

- [ ] **Step 1: Configure Playwright against the gateway**

```ts
// frontend/playwright.config.ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  baseURL: "http://127.0.0.1:7680",
  use: { trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
```

- [ ] **Step 2: Test default React and persistent switching**

```ts
test("defaults to React and persists Gradio selection", async ({ page, context }) => {
  await page.goto("/dashboard");
  await expect(page.getByText("订阅仓库")).toBeVisible();
  await page.getByText("Gradio 版").click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Git Sentinel Dashboard")).toBeVisible();
  const cookies = await context.cookies();
  expect(cookies.find((item) => item.name === "github_sentinel_ui_version")?.value).toBe("gradio");
});
```

- [ ] **Step 3: Seed an isolated E2E environment**

Create `scripts/seed_e2e.py` using the existing SQLAlchemy models and password helpers. It creates two users, one subscription per user, stored historical repository events, and fixed-date reports. Add `docker-compose.e2e.yml` with:

```yaml
services:
  github-sentinel:
    environment:
      DATABASE_URL: sqlite+aiosqlite:///./data/github_sentinel_e2e.db
      LLM_PROVIDER: none
      SCHEDULER_ENABLED: "false"
      NOTIFICATION_WORKER_ENABLED: "false"
```

The seed command is idempotent: resolve the database path, verify it remains inside the Compose test volume, remove only `github_sentinel_e2e.db`, recreate the schema, and insert deterministic records.

- [ ] **Step 4: Test complete user workflows**

Add deterministic tests for login/register, subscription create/edit/delete, historical report generation without external fetching, Markdown preview, report selection/batch deletion, password change, logout, and cross-user isolation. Unit and API tests cover every notification result status. E2E must not call GitHub, Gitee, SMTP, WeCom, Webhook, or an LLM.

- [ ] **Step 5: Add screenshot assertions**

Capture desktop and mobile screenshots for subscription management and report center. Assert the report preview is nonblank and no interactive control overlaps another control. Store approved snapshots under `frontend/e2e/__screenshots__/`.

- [ ] **Step 6: Run Playwright**

Run these commands in order so the seed script executes before the application opens the database:

```bash
docker-compose -f docker-compose.yml -f docker-compose.e2e.yml build
docker-compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm github-sentinel uv run python scripts/seed_e2e.py
docker-compose -f docker-compose.yml -f docker-compose.e2e.yml up -d
pnpm --dir frontend exec playwright test
```

Expected: PASS for desktop and mobile projects.

- [ ] **Step 7: Commit E2E coverage**

```bash
git add frontend/playwright.config.ts frontend/e2e frontend/package.json frontend/pnpm-lock.yaml scripts/seed_e2e.py docker-compose.e2e.yml
git commit -m "test(e2e): verify React and Gradio parity"
```

### Task 7: Add CI and final documentation

**Files:**
- Create: `.github/workflows/ci.yml`
- Modify: `README.md`
- Modify: `README-EN.md`
- Modify: `PROJECT_STRUCTURE.md`
- Modify: `RELEASE_NOTES.md`

- [ ] **Step 1: Add CI jobs**

Define separate jobs for:

```text
backend: uv sync --group dev -> ruff -> pytest
frontend: pnpm install --frozen-lockfile -> api:sync -> typecheck -> vitest -> build
e2e: docker-compose up --build -> playwright test -> docker-compose down
```

Cache uv and pnpm stores by lockfile hash. Upload Playwright traces and screenshots only on failure.

- [ ] **Step 2: Document development commands**

Document:

```powershell
uv run python scripts/dev.py
pnpm --dir frontend dev
docker-compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

Explain that the first two commands support focused development, while the Compose gateway is required to test same-route UI switching.

- [ ] **Step 3: Document production routing and rollback**

Document the Cookie name, default React behavior, `/dashboard` routing, internal Gradio mount, Nginx cache rules, and emergency rollback procedure. Do not describe the internal mount as a supported public URL.

- [ ] **Step 4: Run the complete verification matrix**

Run:

```bash
uv run ruff check app tests
uv run pytest -q
pnpm --dir frontend api:sync
pnpm --dir frontend exec tsc --noEmit
pnpm --dir frontend vitest run
pnpm --dir frontend build
docker-compose up -d --build
pnpm --dir frontend exec playwright test
docker-compose down
```

Expected: every command passes; `/dashboard` defaults to React and switches to Gradio without a public route change.

- [ ] **Step 5: Commit CI and documentation**

```bash
git add .github/workflows/ci.yml README.md README-EN.md RELEASE_NOTES.md
git commit -m "docs: publish dual UI development and deployment workflow"
```

`PROJECT_STRUCTURE.md` remains intentionally ignored; update it locally for operator reference, but do not force-add it to this commit.
