"""Rebuild the isolated browser-test database with deterministic local records."""

from __future__ import annotations

import asyncio
from datetime import UTC, date, datetime
import sys
from pathlib import Path

# Direct script execution adds scripts/ rather than the repository root to sys.path.
PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from sqlalchemy.engine import make_url  # noqa: E402
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.models import Report, RepositoryEvent, Subscription, User  # noqa: E402
from app.services.auth import hash_password  # noqa: E402

E2E_DATABASE_NAME = "github_sentinel_e2e.db"
E2E_PASSWORD = "E2ePass123"
SECOND_USER_PASSWORD = "OtherPass123"


def resolve_e2e_database_path(database_url: str) -> Path:
    """Accept only the dedicated SQLite file under this checkout's data directory."""
    url = make_url(database_url)
    if not url.drivername.startswith("sqlite"):
        raise RuntimeError("E2E seed requires a SQLite DATABASE_URL.")
    if not url.database or url.database == ":memory:":
        raise RuntimeError("E2E seed requires a file-backed SQLite DATABASE_URL.")

    data_directory = (PROJECT_ROOT / "data").resolve()
    database_path = Path(url.database).expanduser()
    if not database_path.is_absolute():
        database_path = (Path.cwd() / database_path).resolve()
    else:
        database_path = database_path.resolve()

    expected_path = data_directory / E2E_DATABASE_NAME
    if database_path != expected_path or database_path.parent != data_directory:
        raise RuntimeError(
            f"Refusing to seed outside {expected_path}; resolved DATABASE_URL to {database_path}.",
        )
    return database_path


def remove_e2e_database_files(database_path: Path) -> None:
    """Delete only the validated E2E database and its SQLite-owned sidecar files."""
    allowed_directory = database_path.parent.resolve()
    allowed_names = {
        E2E_DATABASE_NAME,
        f"{E2E_DATABASE_NAME}-wal",
        f"{E2E_DATABASE_NAME}-shm",
    }
    for candidate in (
        database_path,
        Path(f"{database_path}-wal"),
        Path(f"{database_path}-shm"),
    ):
        resolved_candidate = candidate.resolve()
        if resolved_candidate.parent != allowed_directory or resolved_candidate.name not in allowed_names:
            raise RuntimeError(f"Refusing to delete unexpected path: {resolved_candidate}")
        resolved_candidate.unlink(missing_ok=True)


async def seed() -> None:
    """Create schema and fixed records without invoking integrations or application workers."""
    database_path = resolve_e2e_database_path(settings.database_url)
    database_path.parent.mkdir(parents=True, exist_ok=True)
    remove_e2e_database_files(database_path)

    engine = create_async_engine(settings.database_url, future=True)
    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

        session_factory = async_sessionmaker(engine, expire_on_commit=False)
        async with session_factory() as session:
            primary_user = User(
                id=101,
                username="e2e_user",
                password_hash=hash_password(E2E_PASSWORD),
                display_name="E2E User",
                is_active=True,
                is_admin=False,
            )
            other_user = User(
                id=202,
                username="other_user",
                password_hash=hash_password(SECOND_USER_PASSWORD),
                display_name="Other User",
                is_active=True,
                is_admin=False,
            )
            primary_subscription = Subscription(
                id=1001,
                user_id=primary_user.id,
                platform="github",
                owner="openai",
                repo="sentinel-e2e",
                repository_url="https://github.com/openai/sentinel-e2e",
                interval_seconds=86400,
                is_active=True,
            )
            other_subscription = Subscription(
                id=2001,
                user_id=other_user.id,
                platform="github",
                owner="private-owner",
                repo="other-user-only",
                repository_url="https://github.com/private-owner/other-user-only",
                interval_seconds=86400,
                is_active=True,
            )
            session.add_all([primary_user, other_user, primary_subscription, other_subscription])
            session.add_all(
                [
                    RepositoryEvent(
                        id=3001,
                        subscription_id=primary_subscription.id,
                        event_type="PushEvent",
                        external_id="e2e-primary-push",
                        title="Add deterministic E2E workflow",
                        url="https://github.com/openai/sentinel-e2e/commit/e2e-primary",
                        occurred_at=datetime(2025, 1, 3, 8, 0, tzinfo=UTC),
                    ),
                    RepositoryEvent(
                        id=3002,
                        subscription_id=other_subscription.id,
                        event_type="IssuesEvent",
                        external_id="e2e-other-issue",
                        title="Other user's private event",
                        url="https://github.com/private-owner/other-user-only/issues/1",
                        occurred_at=datetime(2025, 1, 3, 9, 0, tzinfo=UTC),
                    ),
                    Report(
                        id=4001,
                        subscription_id=primary_subscription.id,
                        name="openai_sentinel-e2e_2025-01-01_2025-01-02",
                        content_markdown=(
                            "# E2E 历史报告\n\n"
                            "## 结果\n\n"
                            "- React 报告预览使用固定数据。\n"
                            "- Markdown 内容不依赖外部服务。"
                        ),
                        generated_at=datetime(2025, 1, 2, 10, 0, tzinfo=UTC),
                        period_start_date=date(2025, 1, 1),
                        period_end_date=date(2025, 1, 2),
                    ),
                    Report(
                        id=4002,
                        subscription_id=primary_subscription.id,
                        name="openai_sentinel-e2e_2024-12-30_2024-12-31",
                        content_markdown="# E2E 可删除报告\n\n这份报告用于批量删除流程。",
                        generated_at=datetime(2025, 1, 1, 10, 0, tzinfo=UTC),
                        period_start_date=date(2024, 12, 30),
                        period_end_date=date(2024, 12, 31),
                    ),
                    Report(
                        id=5001,
                        subscription_id=other_subscription.id,
                        name="private-owner_other-user-only_2025-01-01_2025-01-02",
                        content_markdown="# Other User Only\n\nCross-user content must stay hidden.",
                        generated_at=datetime(2025, 1, 2, 11, 0, tzinfo=UTC),
                        period_start_date=date(2025, 1, 1),
                        period_end_date=date(2025, 1, 2),
                    ),
                ],
            )
            await session.commit()
    finally:
        await engine.dispose()

    print(f"Seeded deterministic E2E database: {database_path}")


if __name__ == "__main__":
    asyncio.run(seed())
