from typing import Any, Generic, TypeVar

from pydantic import BaseModel


DataT = TypeVar("DataT")


class ApiResponse(BaseModel, Generic[DataT]):
    """统一 API 响应结构，并在 OpenAPI 中保留 data 的具体类型。"""

    code: int
    data: DataT | None
    success: bool


def success_response(data: Any | None = None, code: int = 200) -> dict[str, Any]:
    """构造统一成功响应。"""
    return {"code": code, "data": data, "success": True}


def error_response(
    code: int,
    message: str,
    error_code: str,
) -> dict[str, Any]:
    """构造统一失败响应，错误详情放在 data 内。"""
    return {
        "code": code,
        "data": {"message": message, "error_code": error_code},
        "success": False,
    }
