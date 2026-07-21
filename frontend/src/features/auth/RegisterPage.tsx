import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Form, Input } from "antd";
import { useNavigate } from "react-router-dom";

import { ApiClientError } from "../../api/client";
import { AuthLayout } from "../../components/AuthLayout";
import { register, type RegistrationDetails } from "./api";

/** Enforces public registration limits before submitting account data. */
export function RegisterPage() {
  const navigate = useNavigate();
  const registerMutation = useMutation({
    mutationFn: (details: RegistrationDetails) => register(details),
    onSuccess: () => {
      navigate("/login", { replace: true });
    },
  });
  const errorMessage =
    registerMutation.error instanceof ApiClientError
      ? registerMutation.error.message
      : registerMutation.isError
        ? "注册请求失败，请稍后重试。"
        : null;

  const handleFinish = (values: RegistrationDetails) => {
    registerMutation.mutate(values);
  };

  return (
    <AuthLayout
      title="注册"
      alternateText="已有账号？"
      alternateLinkText="返回登录"
      alternateTo="/login"
    >
        <Form<RegistrationDetails>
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
            rules={[
              { required: true, message: "请输入用户名。" },
              {
                pattern: /^[A-Za-z0-9_]{2,18}$/,
                message: "用户名须为 2 至 18 位字母、数字或下划线。",
              },
            ]}
          >
            <Input autoComplete="username" maxLength={18} />
          </Form.Item>
          <Form.Item
            label="密码"
            name="password"
            rules={[
              { required: true, message: "请输入密码。" },
              { min: 6, message: "密码长度须为 6 至 12 位。" },
              { max: 12, message: "密码长度须为 6 至 12 位。" },
            ]}
          >
            <Input.Password
              autoComplete="new-password"
              minLength={6}
              maxLength={12}
            />
          </Form.Item>
          <Form.Item className="auth-form__submit">
            <Button
              type="primary"
              block
              htmlType="submit"
              loading={registerMutation.isPending}
              aria-label="注册"
            >
              注册
            </Button>
          </Form.Item>
        </Form>
    </AuthLayout>
  );
}
