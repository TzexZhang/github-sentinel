"""界面版本偏好的请求与响应契约。"""

from typing import Literal

from pydantic import BaseModel, ConfigDict

UiVersion = Literal["react", "gradio"]


class UiVersionUpdate(BaseModel):
    """限制客户端只能选择当前受支持的界面版本。"""

    model_config = ConfigDict(extra="forbid")

    version: UiVersion


class UiVersionRead(BaseModel):
    """返回服务端已写入 Cookie 的界面版本。"""

    version: UiVersion
