async def test_health_check_returns_ok(client):
    # 健康检查用于确认应用和路由注册正常。
    response = await client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"code": 200, "data": {"status": "ok"}, "success": True}


async def test_runtime_status_returns_instance_id(client):
    response = await client.get("/api/runtime")

    assert response.status_code == 200
    payload = response.json()
    assert isinstance(payload["instance_id"], str)
    assert payload["instance_id"]


async def test_root_still_redirects_to_stable_dashboard(anonymous_client):
    """根路由始终指向由网关选择实现的公开 Dashboard 地址。"""
    response = await anonymous_client.get("/", follow_redirects=False)

    assert response.status_code == 307
    assert response.headers["location"] == "/dashboard"
