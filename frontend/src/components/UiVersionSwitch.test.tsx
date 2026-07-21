import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiClientError } from "../api/client";
import * as uiApi from "../features/ui/api";
import { renderWithProviders } from "../test/render";
import { UiVersionSwitch } from "./UiVersionSwitch";

describe("UiVersionSwitch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("defaults to React and replaces the page after selecting Gradio", async () => {
    const update = vi
      .spyOn(uiApi, "setUiVersion")
      .mockResolvedValue({ version: "gradio" });
    const replaceDashboard = vi
      .spyOn(uiApi, "replaceDashboard")
      .mockImplementation(() => undefined);
    const { user } = renderWithProviders(<UiVersionSwitch />);

    expect(screen.getByRole("radio", { name: "React 版" })).toBeChecked();

    await user.click(screen.getByText("Gradio 版"));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({ version: "gradio" }),
    );
    expect(replaceDashboard).toHaveBeenCalledOnce();
  });

  it("disables version choices while the update is pending", async () => {
    vi.spyOn(uiApi, "setUiVersion").mockImplementation(
      () => new Promise(() => undefined),
    );
    const { user } = renderWithProviders(<UiVersionSwitch />);

    await user.click(screen.getByText("Gradio 版"));

    expect(screen.getByRole("radiogroup", { name: "界面版本" })).toHaveClass(
      "ant-segmented-disabled",
    );
  });

  it("shows the public API error without navigating away", async () => {
    vi.spyOn(uiApi, "setUiVersion").mockRejectedValue(
      new ApiClientError("界面版本切换失败。", 503, "ui_switch_unavailable"),
    );
    const replaceDashboard = vi
      .spyOn(uiApi, "replaceDashboard")
      .mockImplementation(() => undefined);
    const { user } = renderWithProviders(<UiVersionSwitch />);

    await user.click(screen.getByText("Gradio 版"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "界面版本切换失败。",
    );
    expect(replaceDashboard).not.toHaveBeenCalled();
  });

  it("offers the same version choices through the compact menu", async () => {
    const update = vi
      .spyOn(uiApi, "setUiVersion")
      .mockResolvedValue({ version: "gradio" });
    vi.spyOn(uiApi, "replaceDashboard").mockImplementation(() => undefined);
    const { user } = renderWithProviders(<UiVersionSwitch compact />);

    await user.click(screen.getByRole("button", { name: "切换界面版本" }));
    await user.click(await screen.findByRole("menuitem", { name: "Gradio 版" }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({ version: "gradio" }),
    );
  });
});
