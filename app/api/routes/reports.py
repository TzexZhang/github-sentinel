"""报告相关路由。"""

from datetime import datetime, timedelta

from fastapi import APIRouter, Query

from app.api.deps import CurrentUser, DbSession
from app.core.errors import ApiError
from app.repositories.reports import batch_delete_reports, get_report, list_reports
from app.schemas.reports import (
    ReportBatchDeleteRequest,
    ReportBatchDeleteResult,
    ReportListItem,
    ReportRead,
)
from app.schemas.responses import ApiResponse, success_response
from app.services.time_utils import report_now

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("", response_model=ApiResponse[list[ReportRead]])
async def list_reports_endpoint(
    session: DbSession,
    current_user: CurrentUser,
    within_seconds: int | None = Query(default=None, ge=1, le=31_536_000),
) -> dict[str, object]:
    """查询已生成报告，可按生成时间范围过滤。"""
    generated_since = _resolve_generated_since(within_seconds)
    reports = await list_reports(
        session,
        user_id=current_user.user.id,
        generated_since=generated_since,
    )
    data = [ReportRead.model_validate(report).model_dump() for report in reports]
    return success_response(data)


@router.get("/summaries", response_model=ApiResponse[list[ReportListItem]])
async def list_report_summaries_endpoint(
    session: DbSession,
    current_user: CurrentUser,
) -> dict[str, object]:
    """返回当前用户的报告摘要列表，不传输 Markdown 正文。"""
    reports = await list_reports(session, user_id=current_user.user.id)
    data = [ReportListItem.model_validate(report).model_dump() for report in reports]
    return success_response(data)


@router.post("/batch-delete", response_model=ApiResponse[ReportBatchDeleteResult])
async def batch_delete_reports_endpoint(
    payload: ReportBatchDeleteRequest,
    session: DbSession,
    current_user: CurrentUser,
) -> dict[str, object]:
    deleted_count, not_found_ids = await batch_delete_reports(
        session,
        payload.report_ids,
        current_user.user.id,
    )
    result = ReportBatchDeleteResult(
        requested_count=len(payload.report_ids),
        deleted_count=deleted_count,
        not_found_ids=not_found_ids,
    )
    return success_response(result.model_dump())


@router.get("/{report_id}", response_model=ApiResponse[ReportRead])
async def get_report_endpoint(
    report_id: int,
    session: DbSession,
    current_user: CurrentUser,
) -> dict[str, object]:
    """返回当前用户拥有的报告详情，越权与不存在统一按未找到处理。"""
    report = await get_report(session, report_id, current_user.user.id)
    if report is None:
        raise ApiError(status_code=404, code="report_not_found", message="报告不存在。")
    return success_response(ReportRead.model_validate(report).model_dump())


def _resolve_generated_since(within_seconds: int | None) -> datetime | None:
    """把最近秒数转换为报告生成时间下限。"""
    if within_seconds is None:
        return None
    return report_now() - timedelta(seconds=within_seconds)
