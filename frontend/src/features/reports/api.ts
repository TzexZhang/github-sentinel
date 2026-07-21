import { api, ApiClientError, type ApiEnvelope, unwrapResponse } from "../../api/client";
import type { components } from "../../api/schema";

export type ReportSummary = components["schemas"]["ReportListItem"];
export type Report = components["schemas"]["ReportRead"];
export type ReportRunRequest = components["schemas"]["ReportRunRequest"];
export type ReportRunResult = components["schemas"]["ReportRunRead"];

function unwrapReportResult<T>(data: unknown, error: unknown, status: number): T {
  const envelope = (data ?? error) as ApiEnvelope<T> | undefined;
  if (!envelope || typeof envelope.success !== "boolean") {
    throw new ApiClientError("报告请求失败。", status, "invalid_api_response");
  }
  return unwrapResponse(envelope);
}

export async function listReportSummaries(subscriptionId: number): Promise<ReportSummary[]> {
  const { data, error, response } = await api.GET(
    "/api/subscriptions/{subscription_id}/report-summaries",
    { params: { path: { subscription_id: subscriptionId } } },
  );
  return unwrapReportResult<ReportSummary[]>(data, error, response.status);
}

export async function getReport(reportId: number): Promise<Report> {
  const { data, error, response } = await api.GET("/api/reports/{report_id}", {
    params: { path: { report_id: reportId } },
  });
  return unwrapReportResult<Report>(data, error, response.status);
}

export async function runReport(
  subscriptionId: number,
  payload: ReportRunRequest,
): Promise<ReportRunResult> {
  const { data, error, response } = await api.POST(
    "/api/subscriptions/{subscription_id}/report-runs",
    { params: { path: { subscription_id: subscriptionId } }, body: payload },
  );
  return unwrapReportResult<ReportRunResult>(data, error, response.status);
}
