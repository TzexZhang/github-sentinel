import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Form, Input } from "antd";
import { useNavigate } from "react-router-dom";

import { ApiClientError } from "../../api/client";
import { replaceAuthenticatedUser } from "../../app/queryClient";
import { AuthLayout } from "../../components/AuthLayout";
import { login, type LoginCredentials } from "./api";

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
    <AuthLayout
      title="登录"
      alternateText="还没有账号？"
      alternateLinkText="注册账号"
      alternateTo="/register"
    >
        <Form<LoginCredentials>
          className="auth-form"
          layout="vertical"
          requiredMark={false}
          onFinish={handleFinish}
        >
          {errorMessage ? (
            <Alert type="error" showIcon title={errorMessage} />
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
          <Form.Item className="auth-form__submit">
            <Button
              type="primary"
              block
              htmlType="submit"
              loading={loginMutation.isPending}
              aria-label="登录"
            >
              登录
            </Button>
          </Form.Item>
        </Form>
    </AuthLayout>
  );
}
