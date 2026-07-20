from collections.abc import AsyncIterator
from datetime import datetime, timezone
from datetime import date

from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db.base import Base
from app.db.models import Report, Subscription
from app.db.session import get_session
from app.main import create_app
from app.repositories.reports import list_reports
from app.repositories.users import ensure_default_admin


async def _persist_report(
    session_factory: async_sessionmaker[AsyncSession],
    subscription_id: int,
) -> int:
    """为 API 契约测试写入一条包含 Markdown 正文的完整报告。"""
    async with session_factory() as session:
        report = Report(
            subscription_id=subscription_id,
            name="acme_sentinel_2026-06-03",
            content_markdown="# private report",
            generated_at=datetime(2026, 6, 3, tzinfo=timezone.utc),
            period_start_date=date(2026, 6, 2),
            period_end_date=date(2026, 6, 3),
        )
        session.add(report)
        await session.commit()
        await session.refresh(report)
        return report.id


async def test_report_summaries_omit_markdown(client, session_factory):
    """全局摘要列表只返回浏览字段，不泄露 Markdown 正文。"""
    created = await client.post(
        "/api/subscriptions",
        json={
            "repository_url": "https://github.com/acme/sentinel",
            "interval_seconds": 60,
        },
    )
    subscription_id = created.json()["data"]["id"]
    await _persist_report(session_factory, subscription_id)

    response = await client.get("/api/reports/summaries")

    assert response.status_code == 200
    assert response.json()["data"][0]["name"] == "acme_sentinel_2026-06-03"
    assert "content_markdown" not in response.json()["data"][0]


async def test_subscription_report_summaries_omit_markdown(client, session_factory):
    """订阅级摘要列表保持仓库范围过滤，并排除 Markdown 正文。"""
    created = await client.post(
        "/api/subscriptions",
        json={
            "repository_url": "https://github.com/acme/sentinel",
            "interval_seconds": 60,
        },
    )
    subscription_id = created.json()["data"]["id"]
    await _persist_report(session_factory, subscription_id)

    response = await client.get(
        f"/api/subscriptions/{subscription_id}/report-summaries",
    )

    assert response.status_code == 200
    assert len(response.json()["data"]) == 1
    assert "content_markdown" not in response.json()["data"][0]


async def test_report_detail_returns_owned_markdown(client, session_factory):
    """报告详情应向所有者返回完整 Markdown 契约。"""
    created = await client.post(
        "/api/subscriptions",
        json={
            "repository_url": "https://github.com/acme/sentinel",
            "interval_seconds": 60,
        },
    )
    report_id = await _persist_report(session_factory, created.json()["data"]["id"])

    response = await client.get(f"/api/reports/{report_id}")

    assert response.status_code == 200
    assert response.json()["data"]["content_markdown"] == "# private report"


async def test_report_detail_hides_other_users_report_and_missing_id(
    client,
    session_factory,
):
    """越权报告与不存在标识统一返回 404，避免暴露资源归属。"""
    created = await client.post(
        "/api/subscriptions",
        json={
            "repository_url": "https://github.com/acme/sentinel",
            "interval_seconds": 60,
        },
    )
    report_id = await _persist_report(session_factory, created.json()["data"]["id"])
    await client.post(
        "/api/auth/register",
        json={"username": "alice_20", "password": "secret1"},
    )
    await client.post(
        "/api/auth/login",
        json={"username": "alice_20", "password": "secret1"},
    )

    forbidden = await client.get(f"/api/reports/{report_id}")
    missing = await client.get("/api/reports/999999")

    assert forbidden.status_code == 404
    assert missing.status_code == 404
    assert forbidden.json()["data"]["error_code"] == "report_not_found"
    assert missing.json()["data"]["error_code"] == "report_not_found"


async def test_list_subscription_reports_returns_selected_repository_markdown_reports():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", future=True)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    async with session_factory() as session:
        first = Subscription(
            user_id=1,
            platform="github",
            owner="acme",
            repo="sentinel",
            repository_url="https://github.com/acme/sentinel",
            interval_seconds=60,
        )
        second = Subscription(
            user_id=1,
            platform="github",
            owner="acme",
            repo="other",
            repository_url="https://github.com/acme/other",
            interval_seconds=60,
        )
        session.add_all([first, second])
        await session.flush()
        session.add_all(
            [
                Report(
                    subscription_id=first.id,
                    name="acme_sentinel_2026-05-30",
                    content_markdown="# sentinel",
                    generated_at=datetime(2026, 5, 30, tzinfo=timezone.utc),
                    period_start_date=date(2026, 5, 29),
                    period_end_date=date(2026, 5, 30),
                ),
                Report(
                    subscription_id=second.id,
                    name="acme_other_2026-05-30",
                    content_markdown="# other",
                    generated_at=datetime(2026, 5, 30, tzinfo=timezone.utc),
                ),
            ],
        )
        await session.commit()
        first_id = first.id
        await ensure_default_admin(session, "admin", "123456")

    async def override_get_session() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    app = create_app()
    app.dependency_overrides[get_session] = override_get_session

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        login_response = await client.post(
            "/api/auth/login",
            json={"username": "admin", "password": "123456"},
        )
        assert login_response.status_code == 200
        response = await client.get(f"/api/subscriptions/{first_id}/reports")

    assert response.status_code == 200
    payload = response.json()
    assert payload["success"] is True
    assert payload["data"] == [
        {
            "id": 1,
            "subscription_id": first_id,
            "name": "acme_sentinel_2026-05-30",
            "generated_at": "2026-05-30 00:00:00",
            "period_start_date": "2026-05-29",
            "period_end_date": "2026-05-30",
            "content_markdown": "# sentinel",
        },
    ]

    await engine.dispose()


async def test_list_reports_orders_recent_generated_reports_first():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", future=True)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    async with session_factory() as session:
        subscription = Subscription(
            user_id=1,
            platform="github",
            owner="acme",
            repo="sentinel",
            repository_url="https://github.com/acme/sentinel",
            interval_seconds=60,
        )
        session.add(subscription)
        await session.flush()
        older = Report(
            subscription_id=subscription.id,
            name="older",
            content_markdown="# older",
            generated_at=datetime(2026, 6, 1, tzinfo=timezone.utc),
        )
        newer = Report(
            subscription_id=subscription.id,
            name="newer",
            content_markdown="# newer",
            generated_at=datetime(2026, 6, 2, tzinfo=timezone.utc),
        )
        session.add_all([older, newer])
        await session.commit()

        reports = await list_reports(session, user_id=1)

    assert [report.name for report in reports] == ["newer", "older"]

    await engine.dispose()
