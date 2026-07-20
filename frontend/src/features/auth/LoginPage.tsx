import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Form, Input } from "antd";
import { Link, useNavigate } from "react-router-dom";

import { ApiClientError } from "../../api/client";
import { replaceAuthenticatedUser } from "../../app/queryClient";
import { login, type LoginCredentials } from "./api";

const AUTH_FORM_STYLE = { maxWidth: 420 } as const;

/** Collects credentials without persisting or logging password values. */
export function LoginPage() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const loginMutation = useMutation({
    mutationFn: (credentials: LoginCredentials) => login(credentials),
    onSuccess: (user) => {
      replaceAuthenticatedUser(client, user);
      navigate("/subscriptions", { replace: true });
    },
  });
  const errorMessage =
    loginMutation.error instanceof ApiClientError
      ? loginMutation.error.message
      : loginMutation.isError
        ? "登录请求失败，请稍后重试。"
        : null;

  const handleFinish = (values: LoginCredentials) => {
    loginMutation.mutate(values);
  };

  return (
    <main className="app-page">
      <header className="app-page__header">
        <span className="app-page__product">GitHub Sentinel</span>
        <h1>登录</h1>
      </header>
      <section className="app-page__content" aria-label="登录表单">
        <Form<LoginCredentials>
          layout="vertical"
          requiredMark={false}
          style={AUTH_FORM_STYLE}
          onFinish={handleFinish}
        >
          {errorMessage ? (
            <Alert type="error" showIcon message={errorMessage} />
          ) : null}
          <Form.Item
            label="用户名"
            name="username"
            rules={[{ required: true, message: "请输入用户名。" }]}
          >
            <Input autoComplete="username" />
          </Form.Item>
          <Form.Item
            label="密码"
            name="password"
            rules={[{ required: true, message: "请输入密码。" }]}
          >
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={loginMutation.isPending}
              aria-label="登录"
            >
              登录
            </Button>
          </Form.Item>
          <Link to="/register">注册账号</Link>
        </Form>
      </section>
    </main>
  );
}
