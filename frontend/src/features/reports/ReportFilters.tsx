import { Button, Checkbox, DatePicker, Select, Space } from "antd";
import dayjs from "dayjs";

import type { Subscription } from "../subscriptions/api";
import type { ReportSummary } from "./api";

type ReportFiltersProps = {
  subscriptions: Subscription[];
  subscriptionId?: number;
  reports: ReportSummary[];
  reportId?: number;
  dateRange: ReportDateRange;
  sendNotification: boolean;
  busy: boolean;
  onSubscriptionChange: (value: number) => void;
  onReportChange: (value: number) => void;
  onDateRangeChange: (value: ReportDateRange) => void;
  onSendNotificationChange: (value: boolean) => void;
  onQuery: () => void;
  onGenerate: () => void;
};

/** ISO dates passed unchanged to the report-run API. */
export type ReportDateRange = [startDate: string, endDate: string];

export function reportSummaryLabel(report: ReportSummary): string {
  const start = report.period_start_date ?? "未知";
  const end = report.period_end_date ?? "未知";
  const suffix = report.period_start_date && report.period_end_date
    ? `_${report.period_start_date}_${report.period_end_date}`
    : "";
  const baseName = suffix && report.name.endsWith(suffix)
    ? report.name.slice(0, -suffix.length)
    : report.name;
  return `${baseName}（${start}~${end}）`;
}

/** Collects report browsing and generation inputs without owning server state. */
export function ReportFilters(props: ReportFiltersProps) {
  return (
    <div className="report-center__filters">
      <section className="report-control-section" aria-label="浏览报告">
        <h2>浏览报告</h2>
        <label className="report-control">
          <span>订阅仓库</span>
          <Select
            aria-label="选择订阅仓库"
            value={props.subscriptionId}
            placeholder="请选择仓库"
            options={props.subscriptions.map((item) => ({
              label: `${item.owner}/${item.repo}`,
              value: item.id,
            }))}
            onChange={props.onSubscriptionChange}
          />
        </label>
        <Button block disabled={!props.subscriptionId} loading={props.busy} onClick={props.onQuery} aria-label="查询报告">
          查询报告
        </Button>
        <label className="report-control">
          <span>报告记录</span>
          <Select
            aria-label="选择报告"
            value={props.reportId}
            placeholder="请选择报告"
            options={props.reports.map((item) => ({ label: reportSummaryLabel(item), value: item.id }))}
            onChange={props.onReportChange}
          />
        </label>
      </section>
      <section className="report-control-section" aria-label="生成报告">
        <h2>生成报告</h2>
        <Space orientation="vertical" size="small" className="report-center__generation">
          <div className="report-control" role="group" aria-label="生成报告日期">
            <span>日期范围</span>
            <DatePicker.RangePicker
              allowClear={false}
              format="YYYY/MM/DD"
              placeholder={["开始日期", "结束日期"]}
              value={[dayjs(props.dateRange[0]), dayjs(props.dateRange[1])]}
              onChange={(dates) => {
                // RangePicker owns display parsing; the page state keeps the API's ISO date contract.
                if (dates?.[0] && dates[1]) {
                  props.onDateRangeChange([
                    dates[0].format("YYYY-MM-DD"),
                    dates[1].format("YYYY-MM-DD"),
                  ]);
                }
              }}
            />
          </div>
          <Checkbox checked={props.sendNotification} onChange={(event) => props.onSendNotificationChange(event.target.checked)}>
            生成后发送通知
          </Checkbox>
          <Button block type="primary" disabled={!props.subscriptionId} loading={props.busy} onClick={props.onGenerate} aria-label="生成报告">
            生成报告
          </Button>
        </Space>
      </section>
    </div>
  );
}
