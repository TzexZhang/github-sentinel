import { DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Empty, Popconfirm, Space, Table, Tag, Tooltip, Typography, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useState } from "react";

import {
  createSubscription,
  deleteSubscription,
  listSubscriptions,
  type Subscription,
  type SubscriptionCreate,
  type SubscriptionUpdate,
  updateSubscription,
} from "./api";
import { SubscriptionDrawer } from "./SubscriptionDrawer";

export const SUBSCRIPTIONS_QUERY_KEY = ["subscriptions"] as const;

/** Formats notification summaries without exposing channel secrets. */
function notificationSummary(subscription: Subscription): string {
  const channel = subscription.notification_channels?.[0];
  if (!channel) return "不通知";
  const label = channel.channel_type === "smtp" ? "SMTP" : channel.channel_type === "wecom" ? "企业微信" : "Webhook";
  return `${label} · ${channel.target}`;
}

/** Owns subscription query state and invalidates the list after every successful write. */
export function SubscriptionsPage() {
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingSubscription, setEditingSubscription] = useState<Subscription | null>(null);
  const [messageApi, contextHolder] = message.useMessage();
  const subscriptionsQuery = useQuery({ queryKey: SUBSCRIPTIONS_QUERY_KEY, queryFn: listSubscriptions });

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingSubscription(null);
  };
  const refreshSubscriptions = () => queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_QUERY_KEY });
  const saveMutation = useMutation({
    mutationFn: (payload: SubscriptionCreate | SubscriptionUpdate) =>
      editingSubscription
        ? updateSubscription(editingSubscription.id, payload as SubscriptionUpdate)
        : createSubscription(payload as SubscriptionCreate),
    onSuccess: async () => {
      const wasEditing = editingSubscription !== null;
      closeDrawer();
      await refreshSubscriptions();
      messageApi.success(wasEditing ? "订阅已更新" : "订阅已创建");
    },
    onError: (error: Error) => messageApi.error(error.message),
  });
  const deleteMutation = useMutation({
    mutationFn: (subscriptionId: number) => deleteSubscription(subscriptionId),
    onSuccess: async () => {
      await refreshSubscriptions();
      messageApi.success("订阅已删除");
    },
    onError: (error: Error) => messageApi.error(error.message),
  });

  const columns: ColumnsType<Subscription> = [
    {
      title: "仓库",
      key: "repository",
      render: (_, item) => (
        <Space orientation="vertical" size={0}>
          <Typography.Text strong>{item.owner}/{item.repo}</Typography.Text>
          <Typography.Text type="secondary">{item.platform.toUpperCase()}</Typography.Text>
        </Space>
      ),
    },
    { title: "间隔", dataIndex: "interval_seconds", render: (seconds: number) => `${seconds} 秒` },
    { title: "通知", key: "notification", render: (_, item) => notificationSummary(item) },
    {
      title: "Token",
      dataIndex: "token_configured",
      render: (configured: boolean) => configured ? <Tag color="green">已配置</Tag> : <Tag>未配置</Tag>,
    },
    {
      title: "操作",
      key: "actions",
      width: 104,
      render: (_, item) => (
        <Space size={4}>
          <Tooltip title="编辑订阅">
            <Button
              type="text"
              icon={<EditOutlined />}
              aria-label="编辑订阅"
              onClick={() => {
                setEditingSubscription(item);
                setDrawerOpen(true);
              }}
            />
          </Tooltip>
          <Popconfirm
            title="删除此订阅？"
            description="删除后无法恢复。"
            okText="确认删除"
            cancelText="取消"
            onConfirm={() => deleteMutation.mutate(item.id)}
          >
            <Tooltip title="删除订阅">
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                aria-label="删除订阅"
                loading={deleteMutation.isPending && deleteMutation.variables === item.id}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <main className="feature-page">
      {contextHolder}
      <header className="feature-page__header">
        <Space style={{ width: "100%", justifyContent: "space-between" }} wrap>
          <h1>订阅仓库</h1>
          <Space>
            <Tooltip title="刷新订阅">
              <Button
                icon={<ReloadOutlined />}
                aria-label="刷新订阅"
                loading={subscriptionsQuery.isFetching}
                onClick={() => void subscriptionsQuery.refetch()}
              />
            </Tooltip>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              aria-label="创建订阅"
              onClick={() => {
                setEditingSubscription(null);
                setDrawerOpen(true);
              }}
            >
              创建订阅
            </Button>
          </Space>
        </Space>
      </header>
      <section className="feature-page__content" aria-label="订阅列表">
        {subscriptionsQuery.isError ? (
          <Alert
            type="error"
            showIcon
            title="订阅加载失败"
            description={(subscriptionsQuery.error as Error).message}
            action={<Button onClick={() => void subscriptionsQuery.refetch()}>重试</Button>}
          />
        ) : (
          <Table<Subscription>
            rowKey="id"
            columns={columns}
            dataSource={subscriptionsQuery.data ?? []}
            loading={subscriptionsQuery.isPending}
            pagination={false}
            locale={{ emptyText: <Empty description="暂无订阅" /> }}
            scroll={{ x: 760 }}
          />
        )}
      </section>
      <SubscriptionDrawer
        open={drawerOpen}
        subscription={editingSubscription}
        submitting={saveMutation.isPending}
        onClose={closeDrawer}
        onSubmit={(payload) => saveMutation.mutateAsync(payload)}
      />
    </main>
  );
}
