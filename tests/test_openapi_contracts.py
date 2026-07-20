from app.main import create_app


def _response_reference(path: str, method: str, status_code: str = "200") -> str:
    """返回指定端点成功响应的 OpenAPI 组件引用，供契约断言复用。"""
    schema = create_app().openapi()
    response_schema = schema["paths"][path][method]["responses"][status_code]
    reference = response_schema["content"]["application/json"]["schema"]["$ref"]
    return reference


def test_openapi_exposes_typed_current_user_response() -> None:
    """当前用户端点应在 OpenAPI 中保留具体的用户数据契约。"""
    reference = _response_reference("/api/auth/me", "get")

    assert "UserRead" in reference


def test_openapi_exposes_typed_subscription_list_response() -> None:
    """订阅列表端点应公开列表元素的具体数据契约。"""
    reference = _response_reference("/api/subscriptions", "get")

    assert "SubscriptionRead" in reference


def test_openapi_exposes_typed_generated_report_response() -> None:
    """手动生成报告端点应公开完整报告数据契约。"""
    reference = _response_reference(
        "/api/subscriptions/{subscription_id}/reports",
        "post",
        "201",
    )

    assert "ReportRead" in reference


def test_openapi_exposes_typed_batch_delete_response() -> None:
    """批量删除端点应公开删除计数与未找到标识的结果契约。"""
    reference = _response_reference("/api/reports/batch-delete", "post")

    assert "ReportBatchDeleteResult" in reference


def test_openapi_exposes_typed_empty_response() -> None:
    """无返回数据的登出端点也应使用参数化响应而非裸响应模型。"""
    reference = _response_reference("/api/auth/logout", "post")

    assert reference != "#/components/schemas/ApiResponse"
