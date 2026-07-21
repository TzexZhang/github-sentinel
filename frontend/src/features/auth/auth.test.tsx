import { screen, waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api as apiClient, ApiClientError } from "../../api/client";
import { App } from "../../app/App";
import { CURRENT_USER_QUERY_KEY } from "../../app/queryClient";
import { renderWithProviders } from "../../test/render";
import * as authApi from "./api";

const user = {
  id: 7,
  username: "operator",
  display_name: "Operator",
  is_admin: false,
  created_at: "2026-07-20T10:00:00+08:00",
};

describe("authentication flows", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/dashboard/subscriptions");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("redirects an unauthenticated dashboard request to the React login view", async () => {
    vi.spyOn(authApi, "getCurrentUser").mockRejectedValue(
      new ApiClientError(
        "请先登录。",
        401,
        "authentication_required",
      ),
    );

    renderWithProviders(<App />);

    expect(
      await screen.findByRole("heading", { name: "登录" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "登录账号" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "注册账号" })).toBeInTheDocument();
  });

  it("replaces cached account data after login", async () => {
    window.history.replaceState(null, "", "/dashboard/login");
    vi.spyOn(authApi, "login").mockResolvedValue(user);
    vi.spyOn(authApi, "getCurrentUser").mockResolvedValue(user);
    const { queryClient, user: interaction } = renderWithProviders(<App />);
    queryClient.setQueryData(["reports", "previous-user"], [{ id: 99 }]);

    await interaction.type(screen.getByLabelText("用户名"), user.username);
    await interaction.type(screen.getByLabelText("密码"), "secret12");
    await interaction.click(screen.getByRole("button", { name: "登录" }));

    expect(
      await screen.findByRole("heading", { name: "订阅仓库" }),
    ).toBeInTheDocument();
    expect(queryClient.getQueryData(["reports", "previous-user"])).toBeUndefined();
    expect(queryClient.getQueryData(CURRENT_USER_QUERY_KEY)).toEqual(user);
  });

  it("validates registration and returns to login after success", async () => {
    window.history.replaceState(null, "", "/dashboard/register");
    const register = vi.spyOn(authApi, "register").mockResolvedValue(user);
    const { user: interaction } = renderWithProviders(<App />);

    expect(await screen.findByRole("region", { name: "注册账号" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "返回登录" })).toBeInTheDocument();
    await interaction.type(screen.getByLabelText("用户名"), "operator");
    await interaction.type(screen.getByLabelText("密码"), "secret12");
    await interaction.click(screen.getByRole("button", { name: "注册" }));

    await waitFor(() =>
      expect(register).toHaveBeenCalledWith({
        username: "operator",
        password: "secret12",
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "登录" }),
    ).toBeInTheDocument();
  });

  it("clears all cached user data when logout completes", async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(CURRENT_USER_QUERY_KEY, user);
    queryClient.setQueryData(["subscriptions"], [{ id: 1 }]);
    vi.spyOn(apiClient, "POST").mockResolvedValue({
      data: { code: 200, data: null, success: true },
      response: new Response(null, { status: 200 }),
    } as never);

    await authApi.logout(queryClient);

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});
