"""手动报告生成与本次通知派发的共享编排服务。"""

from dataclasses import dataclass
from datetime import date
from typing import Literal

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Report
from app.schemas.reports import NotificationRunRead
from app.services.notification_worker import NotificationWorker
from app.services.sentinel import SentinelAgent


@dataclass(frozen=True)
class ReportRunOutcome:
    """共享服务返回的报告实体与通知结果。"""

    report: Report
    notification: NotificationRunRead


class ReportRunService:
    """确保 React API 与 Gradio 使用相同的报告和通知语义。"""

    def __init__(
        self,
        sentinel_agent: SentinelAgent,
        notification_worker: NotificationWorker,
    ) -> None:
        self._sentinel_agent = sentinel_agent
        self._notification_worker = notification_worker

    async def run(
        self,
        session: AsyncSession,
        subscription_id: int,
        start_date: date,
        end_date: date,
        send_notification: bool,
    ) -> ReportRunOutcome:
        """生成报告，并只派发本次运行新创建的通知任务。"""
        result, report = await self._sentinel_agent.generate_report_for_date_range(
            session,
            subscription_id,
            start_date,
            end_date,
            send_notification=send_notification,
        )
        job_ids = result.notification_job_ids
        if not send_notification:
            notification = _empty_notification_result(False, "not_requested")
        elif not job_ids:
            notification = _empty_notification_result(True, "not_configured")
        else:
            delivery = await self._notification_worker.run_pending_once(job_ids=job_ids)
            queued_count = max(len(job_ids) - delivery.sent - delivery.failed, 0)
            status = "failed" if delivery.failed else "queued" if queued_count else "sent"
            notification = NotificationRunRead(
                requested=True,
                status=status,
                sent_count=delivery.sent,
                queued_count=queued_count,
                failed_count=delivery.failed,
            )
        return ReportRunOutcome(report=report, notification=notification)


def _empty_notification_result(
    requested: bool,
    status: Literal["not_requested", "not_configured"],
) -> NotificationRunRead:
    """构造没有投递计数的确定性通知结果。"""
    return NotificationRunRead(
        requested=requested,
        status=status,
        sent_count=0,
        queued_count=0,
        failed_count=0,
    )
