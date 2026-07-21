import { expect, test, type Page } from "@playwright/test";

import { dashboardPath } from "./support/routes";

const SEEDED_USERNAME = "e2e_user";
const SEEDED_PASSWORD = "E2ePass123";
const UI_COOKIE_NAME = "github_sentinel_ui_version";

async function login(page: Page): Promise<void> {
  await page.goto(dashboardPath("/login"));
  await page.getByLabel("用户名").fill(SEEDED_USERNAME);
  await page.getByLabel("密码").fill(SEEDED_PASSWORD);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("heading", { name: "订阅仓库" })).toBeVisible();
}

async function exposeReactVersionSwitch(page: Page): Promise<void> {
  const menuButton = page.getByRole("button", { name: "打开主导航" });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    await expect(page.getByRole("button", { name: "关闭主导航" })).toBeVisible();
  }
}

test("dashboard defaults to React and switches to Gradio and back on the same route", async ({
  context,
  page,
}) => {
  await context.clearCookies();
  await login(page);
  await expect(page.getByText("openai/sentinel-e2e")).toBeVisible();

  await exposeReactVersionSwitch(page);
  await expect(page.getByRole("radio", { name: "React 版" })).toBeChecked();
  await page.getByRole("radio", { name: "Gradio 版" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Git Sentinel Dashboard", { exact: true })).toBeVisible();
  let uiCookie = (await context.cookies()).find((cookie) => cookie.name === UI_COOKIE_NAME);
  expect(uiCookie?.value).toBe("gradio");
  expect(uiCookie?.httpOnly).toBe(true);

  await page.getByRole("radio", { name: "React 版" }).click();
  await expect(page.getByRole("heading", { name: "订阅仓库" })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/?#\/subscriptions$/);
  uiCookie = (await context.cookies()).find((cookie) => cookie.name === UI_COOKIE_NAME);
  expect(uiCookie?.value).toBe("react");
});
