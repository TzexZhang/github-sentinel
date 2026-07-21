import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../test/render";
import * as authApi from "../features/auth/api";
import * as subscriptionsApi from "../features/subscriptions/api";
import { App } from "./App";

const currentUser: authApi.CurrentUser = {
  id: 1,
  username: "admin",
  display_name: "Administrator",
  is_admin: true,
  created_at: "2026-07-20T10:00:00+08:00",
};

describe("dashboard application shell", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(authApi, "getCurrentUser").mockResolvedValue(currentUser);
    vi.spyOn(subscriptionsApi, "listSubscriptions").mockResolvedValue([]);
  });

  afterEach(() => vi.restoreAllMocks());

  it("falls back from an unknown hash route to subscriptions", async () => {
    window.location.hash = "#/unknown";

    renderWithProviders(<App />);

    expect(await screen.findByRole("heading", { name: "订阅仓库" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#/subscriptions");
  });

  it("exposes keyboard-focusable navigation links", async () => {
    window.location.hash = "#/subscriptions";
    const { user } = renderWithProviders(<App />);
    const reportsLink = await screen.findByRole("link", { name: "报告中心" });

    reportsLink.focus();
    expect(reportsLink).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(window.location.hash).toBe("#/reports");
  });

  it("opens and closes the responsive navigation drawer", async () => {
    window.location.hash = "#/subscriptions";
    const { user } = renderWithProviders(<App />);

    await user.click(await screen.findByRole("button", { name: "打开主导航" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "关闭主导航" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("persists and restores the collapsed desktop navigation", async () => {
    window.location.hash = "#/subscriptions";
    const firstRender = renderWithProviders(<App />);

    await firstRender.user.click(
      await screen.findByRole("button", { name: "收起主导航" }),
    );
    expect(screen.getByRole("button", { name: "展开主导航" })).toBeInTheDocument();
    expect(window.localStorage.getItem("github_sentinel_sidebar_collapsed")).toBe("true");

    firstRender.unmount();
    renderWithProviders(<App />);

    expect(await screen.findByRole("button", { name: "展开主导航" })).toBeInTheDocument();
  });
});
