import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/render";
import * as subscriptionsApi from "../subscriptions/api";
import * as reportsApi from "./api";
import { ReportCenterPage } from "./ReportCenterPage";

const subscription: subscriptionsApi.Subscription = {
  id: 12,
  platform: "github",
  owner: "acme",
  repo: "sentinel",
  repository_url: "https://github.com/acme/sentinel",
  interval_seconds: 3600,
  token_configured: true,
  notification_channels: [],
  is_active: true,
  last_run_at: null,
  next_run_at: null,
  created_at: "2026-07-20T10:00:00+08:00",
  updated_at: "2026-07-20T10:00:00+08:00",
};

const summary: reportsApi.ReportSummary = {
  id: 31,
  subscription_id: 12,
  name: "sentinel_2026-07-13_2026-07-20",
  generated_at: "2026-07-20 11:00:00",
  period_start_date: "2026-07-13",
  period_end_date: "2026-07-20",
};

const report: reportsApi.Report = {
  ...summary,
  content_markdown: "# 周报\n\n<script>alert('unsafe')</script>\n\n**已完成**",
};

/** Chooses one Ant Design select option by its accessible label and visible text. */
async function selectOption(
  user: ReturnType<typeof renderWithProviders>["user"],
  label: string,
  option: string,
) {
  await user.click(screen.getByLabelText(label));
  await user.click(await screen.findByText(option));
}

describe("report center", () => {
  afterEach(() => vi.restoreAllMocks());

  it("separates report browsing from report generation controls", () => {
    vi.spyOn(subscriptionsApi, "listSubscriptions").mockResolvedValue([]);

    renderWithProviders(<ReportCenterPage />);

    expect(screen.getByRole("region", { name: "浏览报告" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "生成报告" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "生成报告日期" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("开始日期")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("结束日期")).toBeInTheDocument();
  });

  it("queries report summaries for the selected subscription and date window", async () => {
    vi.spyOn(subscriptionsApi, "listSubscriptions").mockResolvedValue([subscription]);
    const list = vi.spyOn(reportsApi, "listReportSummaries").mockResolvedValue([summary]);
    const { user } = renderWithProviders(<ReportCenterPage />);

    await selectOption(user, "选择订阅仓库", "acme/sentinel");
    await user.click(screen.getByRole("button", { name: "查询报告" }));

    await waitFor(() => expect(list).toHaveBeenCalledWith(12));
    await user.click(screen.getByLabelText("选择报告"));
    expect(await screen.findByText("sentinel（2026-07-13~2026-07-20）")).toBeInTheDocument();
    expect(screen.getByText("查询完成：共 1 份报告。")).toBeInTheDocument();
  });

  it("loads the selected report by id and sanitizes its Markdown preview", async () => {
    vi.spyOn(subscriptionsApi, "listSubscriptions").mockResolvedValue([subscription]);
    vi.spyOn(reportsApi, "listReportSummaries").mockResolvedValue([summary]);
    const get = vi.spyOn(reportsApi, "getReport").mockResolvedValue(report);
    const { user, container } = renderWithProviders(<ReportCenterPage />);

    await selectOption(user, "选择订阅仓库", "acme/sentinel");
    await user.click(screen.getByRole("button", { name: "查询报告" }));
    await selectOption(user, "选择报告", "sentinel（2026-07-13~2026-07-20）");

    await waitFor(() => expect(get).toHaveBeenCalledWith(31));
    expect(await screen.findByRole("heading", { name: "周报" })).toBeInTheDocument();
    expect(screen.getByText("已完成")).toBeInTheDocument();
    expect(container.querySelector("script")).not.toBeInTheDocument();
    expect(screen.getByText("报告生成时间：2026-07-20 11:00:00")).toBeInTheDocument();
  });

  it.each([
    ["not_requested", "报告生成成功：sentinel_2026-07-13_2026-07-20"],
    ["not_configured", "报告生成成功，但该订阅没有启用通知通道：sentinel_2026-07-13_2026-07-20"],
    ["sent", "报告生成成功并已发送通知：sentinel_2026-07-13_2026-07-20"],
    ["queued", "报告生成成功并已加入通知队列：sentinel_2026-07-13_2026-07-20"],
    ["failed", "报告生成成功，但通知发送失败：sentinel_2026-07-13_2026-07-20"],
  ] as const)("renders the %s notification result and selects the generated report", async (status, expected) => {
    vi.spyOn(subscriptionsApi, "listSubscriptions").mockResolvedValue([subscription]);
    const list = vi
      .spyOn(reportsApi, "listReportSummaries")
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([summary]);
    const run = vi.spyOn(reportsApi, "runReport").mockResolvedValue({
      report,
      notification: {
        requested: true,
        status,
        sent_count: status === "sent" ? 1 : 0,
        queued_count: status === "queued" ? 1 : 0,
        failed_count: status === "failed" ? 1 : 0,
      },
    });
    const { user } = renderWithProviders(<ReportCenterPage />);

    await selectOption(user, "选择订阅仓库", "acme/sentinel");
    await user.click(screen.getByLabelText("生成后发送通知"));
    await user.click(screen.getByRole("button", { name: "生成报告" }));

    await waitFor(() =>
      expect(run).toHaveBeenCalledWith(12, {
        start_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        end_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        send_notification: true,
      }),
    );
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(expected)).toBeInTheDocument();
    expect(screen.getByText("sentinel（2026-07-13~2026-07-20）")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "周报" })).toBeInTheDocument();
  });
});
