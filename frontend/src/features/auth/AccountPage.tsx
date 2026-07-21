import { LogoutOutlined } from "@ant-design/icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Descriptions, Form, Input } from "antd";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { ApiClientError } from "../../api/client";
import { CURRENT_USER_QUERY_KEY } from "../../app/queryClient";
import { PageHeader } from "../../components/PageHeader";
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
      <PageHeader title="账号设置" />
      <div className="feature-page__content account-settings" aria-label="账号安全设置">
        <section className="settings-panel" aria-label="账号信息">
          <h2>账号信息</h2>
          <Descriptions column={1} size="small">
            <Descriptions.Item label="用户名">{currentUser?.username ?? "-"}</Descriptions.Item>
            <Descriptions.Item label="显示名称">{currentUser?.display_name ?? "-"}</Descriptions.Item>
            <Descriptions.Item label="账号类型">{currentUser?.is_admin ? "管理员" : "普通用户"}</Descriptions.Item>
          </Descriptions>
        </section>
        <section className="settings-panel account-settings__password" aria-label="修改密码">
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
        </section>
        <section className="settings-panel account-settings__session" aria-label="退出当前账号">
          <h2>退出当前账号</h2>
          <Button
            danger
            icon={<LogoutOutlined />}
            aria-label="退出登录"
            loading={logoutMutation.isPending}
            onClick={() => logoutMutation.mutate()}
          >
            退出登录
          </Button>
        </section>
      </div>
    </main>
  );
}
