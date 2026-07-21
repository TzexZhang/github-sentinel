import { Alert } from "antd";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { PageHeader } from "../../components/PageHeader";
import { listSubscriptions } from "../subscriptions/api";
import { getReport, listReportSummaries, type Report, type ReportSummary, runReport } from "./api";
import { ReportFilters } from "./ReportFilters";
import { ReportPreview } from "./ReportPreview";

function dateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function defaultDateRange(): [string, string] {
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - 6);
  return [dateInputValue(start), dateInputValue(end)];
}

function runStatus(reportName: string, status: string): string {
  const messages: Record<string, string> = {
    not_requested: `报告生成成功：${reportName}`,
    not_configured: `报告生成成功，但该订阅没有启用通知通道：${reportName}`,
    sent: `报告生成成功并已发送通知：${reportName}`,
    queued: `报告生成成功并已加入通知队列：${reportName}`,
    failed: `报告生成成功，但通知发送失败：${reportName}`,
  };
  return messages[status] ?? `报告生成成功：${reportName}`;
}

/** Coordinates report browsing, generation, notification feedback and safe preview. */
export function ReportCenterPage() {
  const [initialStart, initialEnd] = useMemo(defaultDateRange, []);
  const subscriptions = useQuery({ queryKey: ["subscriptions"], queryFn: listSubscriptions });
  const [subscriptionId, setSubscriptionId] = useState<number>();
  const [summaries, setSummaries] = useState<ReportSummary[]>([]);
  const [reportId, setReportId] = useState<number>();
  const [report, setReport] = useState<Report | null>(null);
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [sendNotification, setSendNotification] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();

  const loadSummaries = async (id: number, showStatus: boolean) => {
    setBusy(true);
    setError(undefined);
    try {
      const items = await listReportSummaries(id);
      setSummaries(items);
      if (showStatus) setStatus(`查询完成：共 ${items.length} 份报告。`);
      return items;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "报告查询失败。");
      return [];
    } finally {
      setBusy(false);
    }
  };

  const selectSubscription = (id: number) => {
    setSubscriptionId(id);
    setReportId(undefined);
    setReport(null);
    setStatus(undefined);
    void loadSummaries(id, false);
  };
  const selectReport = async (id: number) => {
    setReportId(id);
    setBusy(true);
    try {
      setReport(await getReport(id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "报告加载失败。");
    } finally {
      setBusy(false);
    }
  };
  const generate = async () => {
    if (!subscriptionId) return;
    if (!startDate || !endDate || startDate > endDate) {
      setError("结束日期必须大于或等于开始日期。");
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const outcome = await runReport(subscriptionId, {
        start_date: startDate,
        end_date: endDate,
        send_notification: sendNotification,
      });
      setReport(outcome.report);
      setReportId(outcome.report.id);
      setStatus(runStatus(outcome.report.name, outcome.notification.status));
      const items = await listReportSummaries(subscriptionId);
      setSummaries(items);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "报告生成失败。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="feature-page">
      <PageHeader title="报告中心" />
      <section className="feature-page__content report-center" aria-label="报告中心工作区">
        <ReportFilters
          subscriptions={subscriptions.data ?? []}
          subscriptionId={subscriptionId}
          reports={summaries}
          reportId={reportId}
          startDate={startDate}
          endDate={endDate}
          sendNotification={sendNotification}
          busy={busy}
          onSubscriptionChange={selectSubscription}
          onReportChange={(id) => void selectReport(id)}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          onSendNotificationChange={setSendNotification}
          onQuery={() => subscriptionId && void loadSummaries(subscriptionId, true)}
          onGenerate={() => void generate()}
        />
        <div className="report-center__main">
          {error || status ? (
            <div className="report-center__status" aria-live="polite">
              {error ? <Alert type="error" showIcon title={error} /> : null}
              {status ? <Alert type="success" showIcon title={status} /> : null}
            </div>
          ) : null}
          <ReportPreview report={report} />
        </div>
      </section>
    </main>
  );
}
