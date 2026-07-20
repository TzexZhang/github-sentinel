import { Button, Drawer, Form, Input, InputNumber, Select, Space } from "antd";
import { useEffect } from "react";

import type { Subscription, SubscriptionCreate, SubscriptionUpdate } from "./api";

type NotificationType = "none" | "smtp" | "wecom";
type SubscriptionFormValues = {
  repository_url: string;
  access_token?: string;
  interval_seconds: number;
  notification_type: NotificationType;
  notification_target?: string;
};
type SubscriptionDrawerProps = {
  open: boolean;
  subscription: Subscription | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: SubscriptionCreate | SubscriptionUpdate) => Promise<unknown> | void;
};

/** Maps a supported stored channel to the single-channel Gradio form model. */
function initialChannel(subscription: Subscription | null) {
  const channel = subscription?.notification_channels?.[0];
  if (channel?.channel_type === "smtp" || channel?.channel_type === "wecom") {
    return { type: channel.channel_type, target: channel.target };
  }
  return { type: "none" as const, target: "" };
}

/** Builds create or update payloads without carrying immutable or secret fields into PATCH. */
function toPayload(
  values: SubscriptionFormValues,
  editing: boolean,
): SubscriptionCreate | SubscriptionUpdate {
  const notification_channels =
    values.notification_type === "none"
      ? []
      : [{ channel_type: values.notification_type, target: values.notification_target?.trim() ?? "" }];
  const mutableFields: SubscriptionUpdate = {
    interval_seconds: values.interval_seconds,
    notification_channels,
  };
  if (editing) return mutableFields;
  return {
    ...mutableFields,
    repository_url: values.repository_url.trim(),
    access_token: values.access_token?.trim() || null,
  };
}

/** Presents create and edit flows while keeping repository and token immutable in edit mode. */
export function SubscriptionDrawer({
  open,
  subscription,
  submitting,
  onClose,
  onSubmit,
}: SubscriptionDrawerProps) {
  const [form] = Form.useForm<SubscriptionFormValues>();
  const notificationType = Form.useWatch("notification_type", form);
  const editing = subscription !== null;

  useEffect(() => {
    if (!open) return;
    const channel = initialChannel(subscription);
    form.setFieldsValue({
      repository_url: subscription?.repository_url ?? "",
      access_token: subscription?.token_configured ? "已配置" : "",
      interval_seconds: subscription?.interval_seconds ?? 86400,
      notification_type: channel.type,
      notification_target: channel.target,
    });
  }, [form, open, subscription]);

  return (
    <Drawer
      title={editing ? "编辑订阅" : "创建订阅"}
      open={open}
      size={480}
      destroyOnHidden
      onClose={onClose}
      footer={
        <Space>
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" loading={submitting} onClick={() => form.submit()} aria-label="保存">
            保存
          </Button>
        </Space>
      }
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={(values) => onSubmit(toPayload(values, editing))}
      >
        <Form.Item label="仓库地址" name="repository_url" rules={[{ required: true, message: "请输入仓库地址" }]}>
          <Input disabled={editing} placeholder="https://github.com/owner/repo" />
        </Form.Item>
        <Form.Item label="访问令牌（可选）" name="access_token">
          <Input.Password disabled={editing} autoComplete="new-password" placeholder="私有仓库需要访问令牌" />
        </Form.Item>
        <Form.Item label="订阅间隔（秒）" name="interval_seconds" rules={[{ required: true, message: "请输入订阅间隔" }]}>
          <InputNumber min={1} max={31536000} precision={0} style={{ width: "100%" }} />
        </Form.Item>
        <Form.Item label="通知类型" name="notification_type">
          <Select options={[
            { label: "不通知", value: "none" },
            { label: "邮箱 SMTP", value: "smtp" },
            { label: "企业微信", value: "wecom" },
          ]} />
        </Form.Item>
        {notificationType !== "none" && (
          <Form.Item label="通知目标" name="notification_target" rules={[{ required: true, message: "请输入通知目标" }]}>
            <Input placeholder={notificationType === "smtp" ? "收件人邮箱" : "成员账号或目标标识"} />
          </Form.Item>
        )}
      </Form>
    </Drawer>
  );
}
