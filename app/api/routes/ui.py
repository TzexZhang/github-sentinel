"""无需登录即可设置界面版本偏好的 API 路由。"""

from fastapi import APIRouter, Response

from app.core.config import settings
from app.schemas.responses import ApiResponse, success_response
from app.schemas.ui import UiVersionRead, UiVersionUpdate

router = APIRouter(prefix="/ui-version", tags=["ui"])


@router.post("", response_model=ApiResponse[UiVersionRead])
async def set_ui_version_endpoint(
    payload: UiVersionUpdate,
    response: Response,
) -> dict[str, object]:
    """写入受限版本值的 HttpOnly Cookie，供后续界面选择使用。"""
    response.set_cookie(
        key=settings.ui_version_cookie_name,
        value=payload.version,
        max_age=settings.ui_version_cookie_max_age_seconds,
        httponly=True,
        samesite="lax",
        secure=settings.ui_version_cookie_secure,
        path="/",
    )
    data = UiVersionRead(version=payload.version)
    return success_response(data.model_dump())
