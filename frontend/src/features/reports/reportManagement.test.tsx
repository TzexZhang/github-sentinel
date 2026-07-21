import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiClientError } from "../../api/client";
import { renderWithProviders } from "../../test/render";
import * as reportApi from "./api";
import { ReportManagementPage } from "./ReportManagementPage";

const reports: reportApi.ReportSummary[] = [
  {
    id: 7,
    subscription_id: 1,
    name: "first",
    generated_at: "2026-07-20 10:00:00",
    period_start_date: "2026-07-13",
    period_end_date: "2026-07-20",
  },
  {
    id: 8,
    subscription_id: 1,
    name: "second",
    generated_at: "2026-07-20 11:00:00",
    period_start_date: null,
    period_end_date: null,
  },
];

describe("report management", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists only summaries returned by the current-user endpoint", async () => {
    const list = vi.spyOn(reportApi, "listUserReportSummaries").mockResolvedValue(reports);

    renderWithProviders(<ReportManagementPage />);

    expect(await screen.findByText("first")).toBeInTheDocument();
    expect(screen.getByText("second")).toBeInTheDocument();
    expect(list).toHaveBeenCalledOnce();
    expect(screen.getByRole("toolbar", { name: "报告批量操作" })).toBeInTheDocument();
    expect(screen.getByText("已选择 0 份")).toBeInTheDocument();
  });

  it("selects and clears every report visible in the current query", async () => {
    vi.spyOn(reportApi, "listUserReportSummaries").mockResolvedValue(reports);
    const { user } = renderWithProviders(<ReportManagementPage />);

    await screen.findByText("first");
    await user.click(screen.getByRole("button", { name: "全部勾选" }));
    expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(3);
    expect(screen.getByText("已选择 2 份")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "取消勾选" }));
    expect(screen.queryAllByRole("checkbox", { checked: true })).toHaveLength(0);
  });

  it("confirms a batch delete and refreshes every reports query", async () => {
    vi.spyOn(reportApi, "listUserReportSummaries").mockResolvedValue(reports);
    const remove = vi.spyOn(reportApi, "batchDeleteReports").mockResolvedValue({
      requested_count: 2,
      deleted_count: 2,
      not_found_ids: [],
    });
    const { queryClient, user } = renderWithProviders(<ReportManagementPage />);
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    await screen.findByText("first");
    await user.click(screen.getByRole("button", { name: "全部勾选" }));
    await user.click(screen.getByRole("button", { name: "批量删除" }));

    expect(screen.getAllByText("确认删除选中的 2 份报告？").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "确认删除" }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith([7, 8]));
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ["reports"] }),
    );
    expect(screen.queryAllByRole("checkbox", { checked: true })).toHaveLength(0);
  });

  it("shows the structured cross-user not-found error", async () => {
    vi.spyOn(reportApi, "listUserReportSummaries").mockResolvedValue(reports);
    vi.spyOn(reportApi, "batchDeleteReports").mockRejectedValue(
      new ApiClientError("部分报告不存在。", 404, "report_not_found"),
    );
    const { user } = renderWithProviders(<ReportManagementPage />);

    await screen.findByText("first");
    await user.click(screen.getByRole("button", { name: "全部勾选" }));
    await user.click(screen.getByRole("button", { name: "批量删除" }));
    await user.click(screen.getByRole("button", { name: "确认删除" }));

    expect(await screen.findByText("部分报告不存在。")).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(3);
  });
});
