import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrowserRouter } from "react-router-dom";

import { ApiClientError } from "../../api/client";
import { CURRENT_USER_QUERY_KEY } from "../../app/queryClient";
import { renderWithProviders } from "../../test/render";
import { AccountPage } from "./AccountPage";
import * as authApi from "./api";

const currentUser: authApi.CurrentUser = {
  id: 7,
  username: "operator",
  display_name: "Operator",
  is_admin: false,
  created_at: "2026-07-20T10:00:00+08:00",
};

function renderAccount() {
  window.history.replaceState(null, "", "/dashboard/account");
  return renderWithProviders(
    <BrowserRouter basename="/dashboard">
      <AccountPage />
    </BrowserRouter>,
  );
}

describe("account settings", () => {
  afterEach(() => vi.restoreAllMocks());

  it("separates identity, password, and session actions", () => {
    renderAccount();

    expect(screen.getByRole("region", { name: "账号信息" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "修改密码" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "退出当前账号" })).toBeInTheDocument();
  });

  it("shows current-password failures without clearing the form", async () => {
    vi.spyOn(authApi, "changePassword").mockRejectedValue(
      new ApiClientError("当前密码错误。", 400, "invalid_current_password"),
    );
    const { user } = renderAccount();

    await user.type(screen.getByLabelText("当前密码"), "wrong12");
    await user.type(screen.getByLabelText("新密码"), "secret12");
    await user.click(screen.getByRole("button", { name: "修改密码" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("当前密码错误。");
    expect(screen.getByLabelText("新密码")).toHaveValue("secret12");
  });

  it("validates the new password length before submitting", async () => {
    const change = vi.spyOn(authApi, "changePassword").mockResolvedValue(undefined);
    const { user } = renderAccount();

    await user.type(screen.getByLabelText("当前密码"), "secret12");
    await user.type(screen.getByLabelText("新密码"), "short");
    await user.click(screen.getByRole("button", { name: "修改密码" }));

    expect(await screen.findByText("密码长度须为 6 至 12 位。")).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
  });

  it("changes the password and reports success", async () => {
    const change = vi.spyOn(authApi, "changePassword").mockResolvedValue(undefined);
    const { user } = renderAccount();

    await user.type(screen.getByLabelText("当前密码"), "secret12");
    await user.type(screen.getByLabelText("新密码"), "newpass8");
    await user.click(screen.getByRole("button", { name: "修改密码" }));

    await waitFor(() => expect(change).toHaveBeenCalledWith({ old_password: "secret12", new_password: "newpass8" }));
    expect(await screen.findByText("密码修改成功。")).toBeInTheDocument();
  });

  it("logs out with the active query client", async () => {
    const logout = vi.spyOn(authApi, "logout").mockResolvedValue(undefined);
    const { queryClient, user } = renderAccount();
    queryClient.setQueryData(CURRENT_USER_QUERY_KEY, currentUser);

    await user.click(screen.getByRole("button", { name: "退出登录" }));

    await waitFor(() => expect(logout).toHaveBeenCalledWith(queryClient));
    expect(window.location.pathname).toBe("/dashboard/login");
    expect(window.location.hash).toBe("");
  });
});
