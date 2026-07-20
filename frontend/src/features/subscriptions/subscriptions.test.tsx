import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/render";
import * as subscriptionsApi from "./api";
import { SubscriptionsPage } from "./SubscriptionsPage";

const subscription: subscriptionsApi.Subscription = {
  id: 12,
  platform: "github",
  owner: "acme",
  repo: "sentinel",
  repository_url: "https://github.com/acme/sentinel",
  interval_seconds: 3600,
  token_configured: true,
  notification_channels: [
    {
      id: 9,
      name: "smtp-ops@example.com",
      channel_type: "smtp",
      target: "ops@example.com",
      is_active: true,
    },
  ],
  is_active: true,
  last_run_at: null,
  next_run_at: "2026-07-21T10:00:00+08:00",
  created_at: "2026-07-20T10:00:00+08:00",
  updated_at: "2026-07-20T10:00:00+08:00",
};

describe("subscriptions management", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists the current user's subscriptions", async () => {
    vi.spyOn(subscriptionsApi, "listSubscriptions").mockResolvedValue([subscription]);

    renderWithProviders(<SubscriptionsPage />);

    expect(await screen.findByText("acme/sentinel")).toBeInTheDocument();
    expect(screen.getByText("SMTP · ops@example.com")).toBeInTheDocument();
    expect(screen.getByText("3600 秒")).toBeInTheDocument();
  });

  it("maps create form values to the API contract", async () => {
    vi.spyOn(subscriptionsApi, "listSubscriptions").mockResolvedValue([]);
    const create = vi.spyOn(subscriptionsApi, "createSubscription").mockResolvedValue(subscription);
    const { user } = renderWithProviders(<SubscriptionsPage />);

    await screen.findByText("暂无订阅");
    await user.click(screen.getByRole("button", { name: "创建订阅" }));
    await user.type(screen.getByLabelText("仓库地址"), "https://github.com/acme/sentinel");
    await user.type(screen.getByLabelText("访问令牌（可选）"), "github-secret");
    await user.clear(screen.getByLabelText("订阅间隔（秒）"));
    await user.type(screen.getByLabelText("订阅间隔（秒）"), "3600");
    await user.click(screen.getByLabelText("通知类型"));
    await user.click(await screen.findByText("企业微信"));
    await user.type(screen.getByLabelText("通知目标"), "zhangsan");
    await user.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        repository_url: "https://github.com/acme/sentinel",
        access_token: "github-secret",
        interval_seconds: 3600,
        notification_channels: [
          { channel_type: "wecom", target: "zhangsan" },
        ],
      }),
    );
  });

  it("edits only interval and notification settings without exposing the token", async () => {
    vi.spyOn(subscriptionsApi, "listSubscriptions").mockResolvedValue([subscription]);
    const update = vi.spyOn(subscriptionsApi, "updateSubscription").mockResolvedValue(subscription);
    const { user } = renderWithProviders(<SubscriptionsPage />);

    const row = await screen.findByRole("row", { name: /acme\/sentinel/ });
    await user.click(within(row).getByRole("button", { name: "编辑订阅" }));

    expect(screen.getByLabelText("仓库地址")).toBeDisabled();
    expect(screen.getByLabelText("访问令牌（可选）")).toBeDisabled();
    expect(screen.getByLabelText("访问令牌（可选）")).toHaveValue("已配置");
    await user.clear(screen.getByLabelText("订阅间隔（秒）"));
    await user.type(screen.getByLabelText("订阅间隔（秒）"), "7200");
    await user.click(screen.getByLabelText("通知类型"));
    await user.click(await screen.findByText("不通知"));
    await user.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(12, {
        interval_seconds: 7200,
        notification_channels: [],
      }),
    );
  });

  it("confirms deletion and refreshes the list", async () => {
    const list = vi
      .spyOn(subscriptionsApi, "listSubscriptions")
      .mockResolvedValueOnce([subscription])
      .mockResolvedValueOnce([]);
    const remove = vi.spyOn(subscriptionsApi, "deleteSubscription").mockResolvedValue(undefined);
    const { user } = renderWithProviders(<SubscriptionsPage />);

    const row = await screen.findByRole("row", { name: /acme\/sentinel/ });
    await user.click(within(row).getByRole("button", { name: "删除订阅" }));
    await user.click(screen.getByRole("button", { name: "确认删除" }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith(12));
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("暂无订阅")).toBeInTheDocument();
  });
});
