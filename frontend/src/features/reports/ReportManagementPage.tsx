import { CheckSquareOutlined, ClearOutlined, DeleteOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Empty, Modal, Space, Table, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useState } from "react";

import { PageHeader } from "../../components/PageHeader";
import {
  batchDeleteReports,
  listUserReportSummaries,
  type ReportSummary,
} from "./api";

const REPORTS_QUERY_KEY = ["reports"] as const;

const columns: ColumnsType<ReportSummary> = [
  { title: "报告名称", dataIndex: "name", key: "name" },
  {
    title: "报告周期",
    key: "period",
    render: (_, report) =>
      report.period_start_date && report.period_end_date
        ? `${report.period_start_date} 至 ${report.period_end_date}`
        : "-",
  },
  { title: "生成时间", dataIndex: "generated_at", key: "generated_at", width: 190 },
];

/** Owns current-user report selection and the confirmed batch-delete workflow. */
export function ReportManagementPage() {
  const queryClient = useQueryClient();
  const [selectedRowKeys, setSelectedRowKeys] = useState<number[]>([]);
  const [messageApi, messageContext] = message.useMessage();
  const [modal, modalContext] = Modal.useModal();
  const reportsQuery = useQuery({
    queryKey: REPORTS_QUERY_KEY,
    queryFn: listUserReportSummaries,
  });
  const deleteMutation = useMutation({
    mutationFn: (reportIds: number[]) => batchDeleteReports(reportIds),
    onSuccess: async (result) => {
      setSelectedRowKeys([]);
      await queryClient.invalidateQueries({ queryKey: REPORTS_QUERY_KEY });
      messageApi.success(`已删除 ${result.deleted_count} 份报告`);
    },
    onError: (error: Error) => messageApi.error(error.message),
  });

  /** Keeps the confirmation open if deletion fails so the structured error remains actionable. */
  const confirmDelete = () => {
    if (selectedRowKeys.length === 0) return;
    modal.confirm({
      title: `确认删除选中的 ${selectedRowKeys.length} 份报告？`,
      content: "删除后无法恢复。",
      okText: "确认删除",
      cancelText: "取消",
      okButtonProps: { danger: true },
      onOk: () => deleteMutation.mutateAsync([...selectedRowKeys]),
    });
  };

  const reports = reportsQuery.data ?? [];

  return (
    <main className="feature-page">
      {messageContext}
      {modalContext}
      <PageHeader title="报告管理" />
      <section className="feature-page__content data-surface report-management" aria-label="报告列表">
        <div className="report-management__toolbar" role="toolbar" aria-label="报告批量操作">
          <span className="report-management__selection" aria-live="polite">
            已选择 {selectedRowKeys.length} 份
          </span>
          <Space wrap>
          <Button
            icon={<CheckSquareOutlined />}
            aria-label="全部勾选"
            disabled={reports.length === 0 || deleteMutation.isPending}
            onClick={() => setSelectedRowKeys(reports.map((report) => report.id))}
          >
            全部勾选
          </Button>
          <Button
            icon={<ClearOutlined />}
            aria-label="取消勾选"
            disabled={selectedRowKeys.length === 0 || deleteMutation.isPending}
            onClick={() => setSelectedRowKeys([])}
          >
            取消勾选
          </Button>
          <Button
            danger
            type="primary"
            icon={<DeleteOutlined />}
            aria-label="批量删除"
            loading={deleteMutation.isPending}
            disabled={selectedRowKeys.length === 0}
            onClick={confirmDelete}
          >
            批量删除
          </Button>
          </Space>
        </div>
        {reportsQuery.isError ? (
          <Alert
            type="error"
            showIcon
            title="报告加载失败"
            description={(reportsQuery.error as Error).message}
            action={<Button onClick={() => void reportsQuery.refetch()}>重试</Button>}
          />
        ) : (
          <Table<ReportSummary>
            rowKey="id"
            columns={columns}
            dataSource={reports}
            loading={reportsQuery.isPending}
            pagination={false}
            rowSelection={{
              selectedRowKeys,
              onChange: (keys) =>
                setSelectedRowKeys(keys.filter((key): key is number => typeof key === "number")),
            }}
            locale={{ emptyText: <Empty description="暂无报告" /> }}
            scroll={{ x: 720 }}
          />
        )}
      </section>
    </main>
  );
}
