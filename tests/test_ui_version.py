from httpx import AsyncClient

from app.core.config import settings
from app.main import create_app


async def test_set_ui_version_writes_http_only_cookie(anonymous_client: AsyncClient) -> None:
    """匿名用户切换界面版本时应写入默认安全属性的长期 Cookie。"""
    response = await anonymous_client.post(
        "/api/ui-version",
        json={"version": "gradio"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "code": 200,
        "data": {"version": "gradio"},
        "success": True,
    }
    cookie = response.headers["set-cookie"]
    assert "github_sentinel_ui_version=gradio" in cookie
    assert "HttpOnly" in cookie
    assert "Max-Age=31536000" in cookie
    assert "SameSite=lax" in cookie
    assert "Path=/" in cookie


async def test_set_ui_version_rejects_unknown_value(anonymous_client: AsyncClient) -> None:
    """未知界面版本应沿用统一的请求参数校验错误结构。"""
    response = await anonymous_client.post(
        "/api/ui-version",
        json={"version": "other"},
    )

    assert response.status_code == 422
    assert response.json()["data"]["error_code"] == "validation_error"


async def test_set_ui_version_honors_cookie_settings(
    anonymous_client: AsyncClient,
    monkeypatch,
) -> None:
    """部署配置应能覆盖 Cookie 名称、有效期和 Secure 属性。"""
    monkeypatch.setattr(settings, "ui_version_cookie_name", "custom_ui_version")
    monkeypatch.setattr(settings, "ui_version_cookie_max_age_seconds", 120)
    monkeypatch.setattr(settings, "ui_version_cookie_secure", True)

    response = await anonymous_client.post(
        "/api/ui-version",
        json={"version": "react"},
    )

    cookie = response.headers["set-cookie"]
    assert "custom_ui_version=react" in cookie
    assert "Max-Age=120" in cookie
    assert "Secure" in cookie


def test_openapi_exposes_typed_ui_version_response() -> None:
    """界面版本端点应在 OpenAPI 中公开具体的响应数据契约。"""
    schema = create_app().openapi()
    response_schema = schema["paths"]["/api/ui-version"]["post"]["responses"]["200"]
    reference = response_schema["content"]["application/json"]["schema"]["$ref"]

    assert "UiVersionRead" in reference
