# React UI Backend Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add backward-compatible typed API contracts and shared report orchestration required by both the React and Gradio interfaces.

**Architecture:** Existing endpoints remain compatible. New typed endpoints expose UI version selection, report summaries/details, and report generation with targeted notification dispatch. Gradio and React consume one shared `ReportRunService` so notification behavior cannot drift.

**Tech Stack:** Python 3.12, FastAPI, Pydantic V2, SQLAlchemy Async, pytest, pytest-asyncio

---

## File Map

- Create `app/schemas/ui.py`: UI version request/response contracts.
- Create `app/api/routes/ui.py`: UI version Cookie endpoint.
- Create `app/services/report_runs.py`: shared manual report and notification orchestration.
- Create `tests/test_ui_version.py`: Cookie contract tests.
- Create `tests/test_report_runs.py`: service and endpoint behavior tests.
- Create `tests/test_openapi_contracts.py`: concrete OpenAPI response schema tests.
- Modify `app/core/config.py`: UI version Cookie settings.
- Modify `env.example`: document UI Cookie configuration.
- Modify `app/schemas/responses.py`: generic response envelope.
- Modify `app/schemas/reports.py`: report summary, detail, run, and notification result contracts.
- Modify `app/services/sentinel.py`: return IDs of notification jobs created by a manual run.
- Modify `app/services/notification_worker.py`: optionally process an explicit set of job IDs.
- Modify `app/repositories/reports.py`: user-scoped report detail lookup.
- Modify `app/api/deps.py`: construct `ReportRunService` through dependency injection.
- Modify `app/api/routes/auth.py`: concrete response models.
- Modify `app/api/routes/subscriptions.py`: concrete response models and report-run endpoint.
- Modify `app/api/routes/reports.py`: typed summaries and report detail endpoint.
- Modify `app/main.py`: register the UI router.
- Modify `app/ui/gradio_app.py`: use `ReportRunService` for manual generation.
- Modify affected tests under `tests/`: preserve existing response bodies and Gradio behavior.

### Task 1: Make the API envelope generic

**Files:**
- Modify: `app/schemas/responses.py`
- Modify: `app/api/routes/auth.py`
- Modify: `app/api/routes/subscriptions.py`
- Modify: `app/api/routes/reports.py`
- Create: `tests/test_openapi_contracts.py`

- [ ] **Step 1: Write the failing OpenAPI test**

```python
from app.main import create_app


def test_openapi_exposes_typed_current_user_response():
    schema = create_app().openapi()
    response_schema = schema["paths"]["/api/auth/me"]["get"]["responses"]["200"]
    reference = response_schema["content"]["application/json"]["schema"]["$ref"]

    assert "UserRead" in reference
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `uv run pytest tests/test_openapi_contracts.py -v`

Expected: FAIL because every endpoint currently declares the untyped `ApiResponse` model.

- [ ] **Step 3: Make `ApiResponse` generic**

```python
from typing import Any, Generic, TypeVar

from pydantic import BaseModel

DataT = TypeVar("DataT")


class ApiResponse(BaseModel, Generic[DataT]):
    """统一成功响应，并在 OpenAPI 中保留 data 的具体类型。"""

    code: int
    data: DataT | None
    success: bool


def success_response(data: Any | None = None, code: int = 200) -> dict[str, Any]:
    return {"code": code, "data": data, "success": True}
```

Update each existing route to declare a concrete model, for example:

```python
@router.get("/me", response_model=ApiResponse[UserRead])
async def me_endpoint(current_user: CurrentUser) -> dict[str, object]:
    return success_response(UserRead.model_validate(current_user.user).model_dump())
```

Use `ApiResponse[list[SubscriptionRead]]`, `ApiResponse[ReportRead]`, and the existing delete result types for the remaining routes. Do not change serialized JSON.

- [ ] **Step 4: Run contract and existing route tests**

Run: `uv run pytest tests/test_openapi_contracts.py tests/test_auth.py tests/test_subscriptions.py tests/test_reports.py tests/test_report_management.py -q`

Expected: PASS with unchanged response bodies.

- [ ] **Step 5: Commit the typed envelope**

```bash
git add app/schemas/responses.py app/api/routes/auth.py app/api/routes/subscriptions.py app/api/routes/reports.py tests/test_openapi_contracts.py
git commit -m "refactor(api): expose typed response contracts"
```

### Task 2: Add the UI version Cookie contract

**Files:**
- Create: `app/schemas/ui.py`
- Create: `app/api/routes/ui.py`
- Create: `tests/test_ui_version.py`
- Modify: `app/core/config.py`
- Modify: `app/main.py`
- Modify: `env.example`

- [ ] **Step 1: Write failing Cookie tests**

```python
async def test_set_ui_version_writes_http_only_cookie(anonymous_client):
    response = await anonymous_client.post("/api/ui-version", json={"version": "gradio"})

    assert response.status_code == 200
    assert response.json()["data"] == {"version": "gradio"}
    cookie = response.headers["set-cookie"]
    assert "github_sentinel_ui_version=gradio" in cookie
    assert "HttpOnly" in cookie
    assert "SameSite=lax" in cookie
    assert "Path=/" in cookie


async def test_set_ui_version_rejects_unknown_value(anonymous_client):
    response = await anonymous_client.post("/api/ui-version", json={"version": "other"})

    assert response.status_code == 422
    assert response.json()["data"]["error_code"] == "validation_error"
```

- [ ] **Step 2: Run the tests and verify 404 failures**

Run: `uv run pytest tests/test_ui_version.py -v`

Expected: FAIL with HTTP 404 for `/api/ui-version`.

- [ ] **Step 3: Define the typed contract and route**

```python
# app/schemas/ui.py
from typing import Literal

from pydantic import BaseModel, ConfigDict

UiVersion = Literal["react", "gradio"]


class UiVersionUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: UiVersion


class UiVersionRead(BaseModel):
    version: UiVersion
```

```python
# app/api/routes/ui.py
from fastapi import APIRouter, Response

from app.core.config import settings
from app.schemas.responses import ApiResponse, success_response
from app.schemas.ui import UiVersionRead, UiVersionUpdate

router = APIRouter(prefix="/ui-version", tags=["ui"])


@router.post("", response_model=ApiResponse[UiVersionRead])
async def set_ui_version(payload: UiVersionUpdate, response: Response) -> dict[str, object]:
    response.set_cookie(
        key=settings.ui_version_cookie_name,
        value=payload.version,
        max_age=settings.ui_version_cookie_max_age_seconds,
        httponly=True,
        samesite="lax",
        secure=settings.ui_version_cookie_secure,
        path="/",
    )
    return success_response(UiVersionRead(version=payload.version).model_dump())
```

Add these settings to `Settings`:

```python
ui_version_cookie_name: str = "github_sentinel_ui_version"
ui_version_cookie_max_age_seconds: int = Field(default=31_536_000, ge=60)
ui_version_cookie_secure: bool = False
```

Register `ui_router` under `/api` in `create_app()` and document the three environment variables in `env.example`.

- [ ] **Step 4: Run Cookie, config, and OpenAPI tests**

Run: `uv run pytest tests/test_ui_version.py tests/test_config.py tests/test_openapi_contracts.py -q`

Expected: PASS.

- [ ] **Step 5: Commit the Cookie endpoint**

```bash
git add app/schemas/ui.py app/api/routes/ui.py app/core/config.py app/main.py env.example tests/test_ui_version.py
git commit -m "feat(api): add UI version preference cookie"
```

### Task 3: Add report summaries and user-scoped report details

**Files:**
- Modify: `app/repositories/reports.py`
- Modify: `app/schemas/reports.py`
- Modify: `app/api/routes/reports.py`
- Modify: `app/api/routes/subscriptions.py`
- Modify: `tests/test_reports.py`

- [ ] **Step 1: Write failing summary and ownership tests**

```python
async def test_report_summaries_omit_markdown(client):
    response = await client.get("/api/reports/summaries")

    assert response.status_code == 200
    assert all("content_markdown" not in item for item in response.json()["data"])


async def test_report_detail_does_not_expose_another_users_report(anonymous_client):
    # Create and log in as two users using the existing helpers in this test module.
    response = await anonymous_client.get("/api/reports/1")

    assert response.status_code == 404
    assert response.json()["data"]["error_code"] == "report_not_found"
```

- [ ] **Step 2: Run the tests and verify endpoint failures**

Run: `uv run pytest tests/test_reports.py -v`

Expected: FAIL because `/api/reports/summaries` and `/api/reports/{id}` do not exist.

- [ ] **Step 3: Implement user-scoped lookup and typed routes**

```python
# app/repositories/reports.py
async def get_report(
    session: AsyncSession,
    report_id: int,
    user_id: int,
) -> Report | None:
    result = await session.execute(
        select(Report)
        .options(selectinload(Report.subscription))
        .join(Subscription)
        .where(Report.id == report_id, Subscription.user_id == user_id),
    )
    return result.scalar_one_or_none()
```

Add routes in this order so `summaries` is not captured by `/{report_id}`:

```python
@router.get("/summaries", response_model=ApiResponse[list[ReportListItem]])
async def list_report_summaries_endpoint(
    session: DbSession,
    current_user: CurrentUser,
) -> dict[str, object]:
    reports = await list_reports(session, user_id=current_user.user.id)
    return success_response([ReportListItem.model_validate(item).model_dump() for item in reports])


@router.get("/{report_id}", response_model=ApiResponse[ReportRead])
async def get_report_endpoint(report_id: int, session: DbSession, current_user: CurrentUser):
    report = await get_report(session, report_id, current_user.user.id)
    if report is None:
        raise ApiError(404, "report_not_found", "报告不存在。")
    return success_response(ReportRead.model_validate(report).model_dump())
```

Add the equivalent subscription-scoped summary route at `/api/subscriptions/{subscription_id}/report-summaries` while retaining the existing full-content route.

- [ ] **Step 4: Run report tests**

Run: `uv run pytest tests/test_reports.py tests/test_report_management.py -q`

Expected: PASS.

- [ ] **Step 5: Commit report read APIs**

```bash
git add app/repositories/reports.py app/schemas/reports.py app/api/routes/reports.py app/api/routes/subscriptions.py tests/test_reports.py
git commit -m "feat(api): add typed report summaries and details"
```

### Task 4: Return manual notification job IDs and dispatch only those jobs

**Files:**
- Modify: `app/services/sentinel.py`
- Modify: `app/services/notification_worker.py`
- Modify: `tests/test_sentinel_agent.py`
- Modify: `tests/test_notification_worker.py`

- [ ] **Step 1: Write failing targeted-dispatch tests**

```python
async def test_notification_worker_processes_only_requested_job_ids(session_factory):
    worker = NotificationWorker(session_factory, FakeNotificationSender())

    result = await worker.run_pending_once(job_ids=[2])

    assert result.checked == 1
    assert result.sent == 1
    assert result.failed == 0
```

Extend the existing manual duplicate notification test with:

```python
assert len(result.notification_job_ids) == 1
assert result.notification_sent is True
```

- [ ] **Step 2: Run focused tests and verify failures**

Run: `uv run pytest tests/test_sentinel_agent.py tests/test_notification_worker.py -q`

Expected: FAIL because the result has no job IDs and the worker has no `job_ids` parameter.

- [ ] **Step 3: Extend the result and worker filter**

```python
@dataclass(frozen=True)
class SentinelRunResult:
    subscription_id: int
    fetched_events: int
    stored_events: int
    report_id: int | None
    notification_sent: bool
    notification_job_ids: tuple[int, ...] = ()
```

In `_with_manual_notification_choice()`, return IDs from the created jobs after commit:

```python
notification_job_ids=tuple(job.id for job in jobs),
```

Keep `notification_job_ids=()` for scheduled and non-notification paths.

Change the worker without breaking its existing caller. Pass the optional filter into the existing query and leave the existing per-job delivery loop unchanged:

```diff
- async def run_pending_once(self) -> NotificationWorkerRunResult:
+ async def run_pending_once(
+     self,
+     job_ids: list[int] | tuple[int, ...] | None = None,
+ ) -> NotificationWorkerRunResult:
      now = self._now_provider()
      async with self._session_factory() as session:
-         jobs = await self._list_pending_jobs(session, now)
+         jobs = await self._list_pending_jobs(session, now, job_ids)
```

```python
async def _list_pending_jobs(self, session, now, job_ids=None):
    statement = select(NotificationJob).options(
        selectinload(NotificationJob.notification_channel),
        selectinload(NotificationJob.report),
    ).where(
        NotificationJob.status == "pending",
        NotificationJob.next_attempt_at <= now,
    )
    if job_ids is not None:
        statement = statement.where(NotificationJob.id.in_(job_ids))
    result = await session.execute(statement.order_by(NotificationJob.id).limit(self._batch_size))
    return list(result.scalars().all())
```

- [ ] **Step 4: Run Sentinel and worker tests**

Run: `uv run pytest tests/test_sentinel_agent.py tests/test_notification_worker.py -q`

Expected: PASS, including all existing scheduler behavior.

- [ ] **Step 5: Commit targeted notification dispatch**

```bash
git add app/services/sentinel.py app/services/notification_worker.py tests/test_sentinel_agent.py tests/test_notification_worker.py
git commit -m "refactor(notifications): expose and target manual jobs"
```

### Task 5: Add the shared report-run service and API

**Files:**
- Create: `app/services/report_runs.py`
- Modify: `app/schemas/reports.py`
- Modify: `app/api/deps.py`
- Modify: `app/api/routes/subscriptions.py`
- Create: `tests/test_report_runs.py`

- [ ] **Step 1: Write failing service and endpoint tests**

Cover these exact outcomes in `tests/test_report_runs.py`:

```python
from datetime import UTC, date, datetime

from app.db.models import Report
from app.services.notification_worker import NotificationWorkerRunResult
from app.services.report_runs import ReportRunService
from app.services.sentinel import SentinelRunResult


class RecordingSentinelAgent:
    def __init__(self, notification_job_ids: tuple[int, ...]) -> None:
        self.notification_job_ids = notification_job_ids

    async def generate_report_for_date_range(
        self,
        session,
        subscription_id,
        start_date,
        end_date,
        send_notification=False,
    ):
        report = Report(
            id=7,
            subscription_id=subscription_id,
            name="acme_sentinel_2026-05-29_2026-05-30",
            content_markdown="# report",
            generated_at=datetime(2026, 5, 30, tzinfo=UTC),
            period_start_date=start_date,
            period_end_date=end_date,
        )
        result = SentinelRunResult(
            subscription_id=subscription_id,
            fetched_events=0,
            stored_events=0,
            report_id=report.id,
            notification_sent=bool(self.notification_job_ids),
            notification_job_ids=self.notification_job_ids,
        )
        return result, report


class RecordingNotificationWorker:
    def __init__(self, result: NotificationWorkerRunResult) -> None:
        self.result = result
        self.job_ids: tuple[int, ...] | None = None

    async def run_pending_once(self, job_ids=None):
        self.job_ids = job_ids
        return self.result


async def test_report_run_returns_not_configured_without_jobs(client):
    created = await client.post(
        "/api/subscriptions",
        json={
            "repository_url": "https://github.com/acme/sentinel",
            "interval_seconds": 60,
            "notification_channels": [],
        },
    )
    subscription_id = created.json()["data"]["id"]
    response = await client.post(
        f"/api/subscriptions/{subscription_id}/report-runs",
        json={
            "start_date": "2026-05-29",
            "end_date": "2026-05-30",
            "send_notification": True,
        },
    )

    assert response.status_code == 201
    assert response.json()["data"]["notification"] == {
        "requested": True,
        "status": "not_configured",
        "sent_count": 0,
        "queued_count": 0,
        "failed_count": 0,
    }


async def test_report_run_dispatches_only_new_jobs():
    agent = RecordingSentinelAgent(notification_job_ids=(41,))
    worker = RecordingNotificationWorker(
        NotificationWorkerRunResult(checked=1, sent=1, failed=0),
    )
    service = ReportRunService(agent, worker)
    outcome = await service.run(
        session=None,
        subscription_id=1,
        start_date=date(2026, 5, 29),
        end_date=date(2026, 5, 30),
        send_notification=True,
    )

    assert worker.job_ids == (41,)
    assert outcome.notification.status == "sent"
    assert outcome.notification.sent_count == 1
    assert outcome.notification.failed_count == 0
```

Add an HTTP test asserting `POST /api/subscriptions/{id}/report-runs` returns a typed `report` and `notification` object.

- [ ] **Step 2: Run tests and verify missing-service failures**

Run: `uv run pytest tests/test_report_runs.py -v`

Expected: FAIL because `ReportRunService` and the endpoint are absent.

- [ ] **Step 3: Define response contracts**

```python
from typing import Literal


class ReportRunRequest(ReportGenerateRequest):
    send_notification: bool = False


class NotificationRunRead(BaseModel):
    requested: bool
    status: Literal["not_requested", "not_configured", "sent", "queued", "failed"]
    sent_count: int = Field(ge=0)
    queued_count: int = Field(ge=0)
    failed_count: int = Field(ge=0)


class ReportRunRead(BaseModel):
    report: ReportRead
    notification: NotificationRunRead
```

- [ ] **Step 4: Implement `ReportRunService`**

```python
@dataclass(frozen=True)
class ReportRunOutcome:
    report: Report
    notification: NotificationRunRead


class ReportRunService:
    def __init__(self, sentinel_agent: SentinelAgent, notification_worker: NotificationWorker) -> None:
        self._sentinel_agent = sentinel_agent
        self._notification_worker = notification_worker

    async def run(self, session, subscription_id, start_date, end_date, send_notification):
        result, report = await self._sentinel_agent.generate_report_for_date_range(
            session,
            subscription_id,
            start_date,
            end_date,
            send_notification=send_notification,
        )
        job_ids = result.notification_job_ids
        if not send_notification:
            notification = NotificationRunRead(
                requested=False, status="not_requested", sent_count=0, queued_count=0, failed_count=0,
            )
        elif not job_ids:
            notification = NotificationRunRead(
                requested=True, status="not_configured", sent_count=0, queued_count=0, failed_count=0,
            )
        else:
            delivery = await self._notification_worker.run_pending_once(job_ids=job_ids)
            queued = max(len(job_ids) - delivery.sent - delivery.failed, 0)
            status = "failed" if delivery.failed else "queued" if queued else "sent"
            notification = NotificationRunRead(
                requested=True,
                status=status,
                sent_count=delivery.sent,
                queued_count=queued,
                failed_count=delivery.failed,
            )
        return ReportRunOutcome(report=report, notification=notification)
```

Construct the service in `app/api/deps.py` using `build_sentinel_agent()`, `AsyncSessionLocal`, and `build_notification_router()`. Expose it through a FastAPI dependency so tests can override it.

- [ ] **Step 5: Add the endpoint and run tests**

```python
@router.post(
    "/{subscription_id}/report-runs",
    response_model=ApiResponse[ReportRunRead],
    status_code=201,
)
async def run_report_endpoint(
    subscription_id: int,
    payload: ReportRunRequest,
    session: DbSession,
    current_user: CurrentUser,
    report_run_service: ReportRunServiceDep,
) -> dict[str, object]:
    if await get_subscription(session, subscription_id, user_id=current_user.user.id) is None:
        raise ApiError(404, "subscription_not_found", "订阅不存在。")
    outcome = await report_run_service.run(
        session,
        subscription_id,
        payload.start_date,
        payload.end_date,
        payload.send_notification,
    )
    data = ReportRunRead(
        report=ReportRead.model_validate(outcome.report),
        notification=outcome.notification,
    )
    return success_response(data.model_dump(), code=201)
```

Run: `uv run pytest tests/test_report_runs.py tests/test_run_subscription_endpoint.py -q`

Expected: PASS.

- [ ] **Step 6: Commit the report-run API**

```bash
git add app/services/report_runs.py app/schemas/reports.py app/api/deps.py app/api/routes/subscriptions.py tests/test_report_runs.py
git commit -m "feat(reports): add shared manual report run API"
```

### Task 6: Move Gradio manual generation onto the shared service

**Files:**
- Modify: `app/ui/gradio_app.py`
- Modify: `tests/test_gradio_ui.py`

- [ ] **Step 1: Add failing Gradio parity tests**

Test these status mappings through `generate_report_from_ui()`:

```python
assert "已发送通知" in sent_result[0]
assert "已加入通知队列" in queued_result[0]
assert "没有启用通知通道" in not_configured_result[0]
assert "通知发送失败" in failed_result[0]
```

- [ ] **Step 2: Run tests and verify the failed-status case is missing**

Run: `uv run pytest tests/test_gradio_ui.py -v`

Expected: FAIL for the new shared-service and failed-status assertions.

- [ ] **Step 3: Replace direct Agent/Worker orchestration**

Build one `ReportRunService` through a focused helper and call it from `generate_report_from_ui()`. Remove `_dispatch_pending_notifications_once()` after all call sites are migrated. Map `NotificationRunRead.status` to the existing Chinese success messages plus the new explicit failed message. Keep all current outputs and refresh behavior unchanged.

- [ ] **Step 4: Run Gradio and report tests**

Run: `uv run pytest tests/test_gradio_ui.py tests/test_report_runs.py tests/test_sentinel_agent.py -q`

Expected: PASS.

- [ ] **Step 5: Commit Gradio service reuse**

```bash
git add app/ui/gradio_app.py tests/test_gradio_ui.py
git commit -m "refactor(ui): share report run behavior with API"
```

### Task 7: Verify the backend foundation

**Files:**
- Modify: `README.md`
- Modify: `PROJECT_STRUCTURE.md` only if the file remains intentionally local and ignored

- [ ] **Step 1: Run formatting and static analysis**

Run: `uv run ruff check app tests`

Expected: PASS with zero diagnostics.

- [ ] **Step 2: Run the complete Python suite**

Run: `uv run pytest -q`

Expected: PASS with no skipped migration-specific failures.

- [ ] **Step 3: Verify the OpenAPI document**

Run: `uv run python -c "from app.main import create_app; schema=create_app().openapi(); assert '/api/ui-version' in schema['paths']; assert '/api/subscriptions/{subscription_id}/report-runs' in schema['paths']; print('openapi ok')"`

Expected: `openapi ok`.

- [ ] **Step 4: Document the additive API endpoints**

Add a concise React migration API section to `README.md` listing UI version, report run, summary, and detail endpoints. Do not document internal Gradio mount paths in this phase.

- [ ] **Step 5: Commit backend documentation**

```bash
git add README.md
git commit -m "docs: document React migration API contracts"
```
