from datetime import UTC, date, datetime

from httpx import AsyncClient

from app.api.deps import get_report_run_service
from app.db.models import Report
from app.schemas.reports import NotificationRunRead
from app.services.notification_worker import NotificationWorkerRunResult
from app.services.report_runs import ReportRunOutcome, ReportRunService
from app.services.sentinel import SentinelRunResult


class RecordingSentinelAgent:
    """返回固定报告，并记录报告运行参数。"""

    def __init__(self, notification_job_ids: tuple[int, ...]) -> None:
        self.notification_job_ids = notification_job_ids

    async def generate_report_for_date_range(
        self,
        session,
        subscription_id: int,
        start_date: date,
        end_date: date,
        send_notification: bool = False,
    ) -> tuple[SentinelRunResult, Report]:
        report = _report(subscription_id, start_date, end_date)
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
    """记录定向任务标识并返回固定投递结果。"""

    def __init__(self, result: NotificationWorkerRunResult) -> None:
        self.result = result
        self.job_ids: tuple[int, ...] | None = None

    async def run_pending_once(self, job_ids=None) -> NotificationWorkerRunResult:
        self.job_ids = job_ids
        return self.result


class StubReportRunService:
    """为 HTTP 测试返回预构造的运行结果。"""

    def __init__(self, outcome: ReportRunOutcome) -> None:
        self.outcome = outcome
        self.calls: list[tuple[int, date, date, bool]] = []

    async def run(
        self,
        session,
        subscription_id: int,
        start_date: date,
        end_date: date,
        send_notification: bool,
    ) -> ReportRunOutcome:
        self.calls.append((subscription_id, start_date, end_date, send_notification))
        return self.outcome


def _report(subscription_id: int, start_date: date, end_date: date) -> Report:
    return Report(
        id=7,
        subscription_id=subscription_id,
        name="acme_sentinel_2026-05-29_2026-05-30",
        content_markdown="# report",
        generated_at=datetime(2026, 5, 30, tzinfo=UTC),
        period_start_date=start_date,
        period_end_date=end_date,
    )


async def test_report_run_returns_not_configured_without_jobs() -> None:
    """请求通知但没有新任务时应明确返回未配置。"""
    agent = RecordingSentinelAgent(notification_job_ids=())
    worker = RecordingNotificationWorker(NotificationWorkerRunResult(0, 0, 0))
    service = ReportRunService(agent, worker)

    outcome = await service.run(
        session=None,
        subscription_id=1,
        start_date=date(2026, 5, 29),
        end_date=date(2026, 5, 30),
        send_notification=True,
    )

    assert worker.job_ids is None
    assert outcome.notification.model_dump() == {
        "requested": True,
        "status": "not_configured",
        "sent_count": 0,
        "queued_count": 0,
        "failed_count": 0,
    }


async def test_report_run_dispatches_only_new_jobs() -> None:
    """有新任务时仅定向派发这些任务并汇总发送结果。"""
    agent = RecordingSentinelAgent(notification_job_ids=(41,))
    worker = RecordingNotificationWorker(NotificationWorkerRunResult(1, 1, 0))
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


async def test_report_run_reports_queued_and_failed_outcomes() -> None:
    """未完成和失败任务应分别映射为 queued 与 failed。"""
    queued = await ReportRunService(
        RecordingSentinelAgent((41, 42)),
        RecordingNotificationWorker(NotificationWorkerRunResult(1, 1, 0)),
    ).run(None, 1, date(2026, 5, 29), date(2026, 5, 30), True)
    failed = await ReportRunService(
        RecordingSentinelAgent((41, 42)),
        RecordingNotificationWorker(NotificationWorkerRunResult(2, 1, 1)),
    ).run(None, 1, date(2026, 5, 29), date(2026, 5, 30), True)

    assert queued.notification.status == "queued"
    assert queued.notification.queued_count == 1
    assert failed.notification.status == "failed"
    assert failed.notification.failed_count == 1


async def test_report_run_endpoint_returns_typed_report_and_notification(
    client: AsyncClient,
) -> None:
    """报告运行端点应返回完整报告和可观测通知结果。"""
    created = await client.post(
        "/api/subscriptions",
        json={
            "repository_url": "https://github.com/acme/sentinel",
            "interval_seconds": 60,
        },
    )
    subscription_id = created.json()["data"]["id"]
    start_date = date(2026, 5, 29)
    end_date = date(2026, 5, 30)
    service = StubReportRunService(
        ReportRunOutcome(
            report=_report(subscription_id, start_date, end_date),
            notification=NotificationRunRead(
                requested=False,
                status="not_requested",
                sent_count=0,
                queued_count=0,
                failed_count=0,
            ),
        ),
    )

    async def override_report_run_service() -> StubReportRunService:
        return service

    client._transport.app.dependency_overrides[get_report_run_service] = (
        override_report_run_service
    )
    response = await client.post(
        f"/api/subscriptions/{subscription_id}/report-runs",
        json={
            "start_date": start_date.isoformat(),
            "end_date": end_date.isoformat(),
            "send_notification": False,
        },
    )

    assert response.status_code == 201
    assert response.json()["data"]["report"]["content_markdown"] == "# report"
    assert response.json()["data"]["notification"]["status"] == "not_requested"
    assert service.calls == [(subscription_id, start_date, end_date, False)]
