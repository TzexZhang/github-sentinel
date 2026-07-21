import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { dashboardPath } from "./support/routes";

const SEEDED_USERNAME = "e2e_user";
const SEEDED_PASSWORD = "E2ePass123";

function uniqueUsername(testInfo: TestInfo): string {
  const suffix = Date.now().toString(36).slice(-6);
  return `e2e_${testInfo.project.name[0]}${testInfo.workerIndex}_${suffix}`;
}

async function login(page: Page, username: string, password: string): Promise<void> {
  await page.goto(dashboardPath("/login"));
  await page.getByLabel("用户名").fill(username);
  await page.getByLabel("密码").fill(password);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("heading", { name: "订阅仓库" })).toBeVisible();
}

async function captureAuthLayout(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  const screenshot = await page.screenshot({
    fullPage: true,
    path: testInfo.outputPath(`${testInfo.project.name}-${name}.png`),
  });
  expect(screenshot.byteLength).toBeGreaterThan(1_000);
}

test("seeded user can log in through the React dashboard", async ({ page }, testInfo) => {
  await page.goto(dashboardPath("/login"));
  await expect(page.getByRole("region", { name: "登录账号" })).toBeVisible();
  await captureAuthLayout(page, testInfo, "login");
  await login(page, SEEDED_USERNAME, SEEDED_PASSWORD);
  await expect(page).toHaveURL(/\/dashboard\/?#\/subscriptions$/);
  await expect(page.getByLabel("当前用户：E2E User")).toBeVisible();
});

test("visitor can register and then log in", async ({ page }, testInfo) => {
  const username = uniqueUsername(testInfo);
  const password = "Register123";

  await page.goto(dashboardPath("/register"));
  await expect(page.getByRole("region", { name: "注册账号" })).toBeVisible();
  await captureAuthLayout(page, testInfo, "register");
  await page.getByLabel("用户名").fill(username);
  await page.getByLabel("密码").fill(password);
  await page.getByRole("button", { name: "注册", exact: true }).click();
  await expect(page.getByRole("heading", { name: "登录" })).toBeVisible();

  await login(page, username, password);
  await expect(page.getByLabel(`当前用户：${username}`)).toBeVisible();
});
