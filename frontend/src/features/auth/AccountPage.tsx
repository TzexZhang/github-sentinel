import { LogoutOutlined } from "@ant-design/icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Descriptions, Form, Input, Space } from "antd";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { ApiClientError } from "../../api/client";
import { CURRENT_USER_QUERY_KEY } from "../../app/queryClient";
import {
  changePassword,
  type ChangePasswordDetails,
  type CurrentUser,
  logout,
} from "./api";

/** Exposes immutable account identity, password change and explicit session logout. */
export function AccountPage() {
  const [form] = Form.useForm<ChangePasswordDetails>();
  const [success, setSuccess] = useState<string>();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const currentUser = queryClient.getQueryData<CurrentUser>(CURRENT_USER_QUERY_KEY);
  const passwordMutation = useMutation({
    mutationFn: (details: ChangePasswordDetails) => changePassword(details),
    onSuccess: () => {
      form.resetFields();
      setSuccess("密码修改成功。");
    },
  });
  const logoutMutation = useMutation({
    mutationFn: () => logout(queryClient),
    onSuccess: () => navigate("/login", { replace: true }),
  });
  const error = passwordMutation.error ?? logoutMutation.error;
  const errorMessage = error instanceof ApiClientError
    ? error.message
    : error
      ? "账号操作失败，请稍后重试。"
      : undefined;

  return (
    <main className="feature-page">
      <header className="feature-page__header feature-page__header--actions">
        <Space style={{ width: "100%", justifyContent: "space-between" }} wrap>
          <h1>账号设置</h1>
          <Button
            danger
            icon={<LogoutOutlined />}
            aria-label="退出登录"
            loading={logoutMutation.isPending}
            onClick={() => logoutMutation.mutate()}
          >
            退出登录
          </Button>
        </Space>
      </header>
      <section className="feature-page__content account-settings" aria-label="账号安全设置">
        <Descriptions column={1} size="small" title="账号信息">
          <Descriptions.Item label="用户名">{currentUser?.username ?? "-"}</Descriptions.Item>
          <Descriptions.Item label="显示名称">{currentUser?.display_name ?? "-"}</Descriptions.Item>
          <Descriptions.Item label="账号类型">{currentUser?.is_admin ? "管理员" : "普通用户"}</Descriptions.Item>
        </Descriptions>
        <div className="account-settings__password">
          <h2>修改密码</h2>
          {errorMessage ? <Alert type="error" showIcon title={errorMessage} /> : null}
          {success ? <Alert type="success" showIcon title={success} /> : null}
          <Form<ChangePasswordDetails>
            form={form}
            layout="vertical"
            requiredMark={false}
            onValuesChange={() => {
              setSuccess(undefined);
              passwordMutation.reset();
            }}
            onFinish={(values) => passwordMutation.mutate(values)}
          >
            <Form.Item label="当前密码" name="old_password" rules={[{ required: true, message: "请输入当前密码。" }]}>
              <Input.Password autoComplete="current-password" />
            </Form.Item>
            <Form.Item
              label="新密码"
              name="new_password"
              rules={[
                { required: true, message: "请输入新密码。" },
                { min: 6, max: 12, message: "密码长度须为 6 至 12 位。" },
              ]}
            >
              <Input.Password autoComplete="new-password" minLength={6} maxLength={12} />
            </Form.Item>
            <Button type="primary" htmlType="submit" aria-label="修改密码" loading={passwordMutation.isPending}>
              修改密码
            </Button>
          </Form>
        </div>
      </section>
    </main>
  );
}
