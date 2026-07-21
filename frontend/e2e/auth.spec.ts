import { expect, test, type Page, type TestInfo } from "@playwright/test";

const SEEDED_USERNAME = "e2e_user";
const SEEDED_PASSWORD = "E2ePass123";

function uniqueUsername(testInfo: TestInfo): string {
  const suffix = Date.now().toString(36).slice(-6);
  return `e2e_${testInfo.project.name[0]}${testInfo.workerIndex}_${suffix}`;
}

async function login(page: Page, username: string, password: string): Promise<void> {
  await page.goto("/dashboard#/login");
  await page.getByLabel("用户名").fill(username);
  await page.getByLabel("密码").fill(password);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("heading", { name: "订阅仓库" })).toBeVisible();
}

test("seeded user can log in through the React dashboard", async ({ page }) => {
  await login(page, SEEDED_USERNAME, SEEDED_PASSWORD);
  await expect(page).toHaveURL(/\/dashboard#\/subscriptions$/);
  await expect(page.getByLabel("当前用户：E2E User")).toBeVisible();
});

test("visitor can register and then log in", async ({ page }, testInfo) => {
  const username = uniqueUsername(testInfo);
  const password = "Register123";

  await page.goto("/dashboard#/register");
  await page.getByLabel("用户名").fill(username);
  await page.getByLabel("密码").fill(password);
  await page.getByRole("button", { name: "注册", exact: true }).click();
  await expect(page.getByRole("heading", { name: "登录" })).toBeVisible();

  await login(page, username, password);
  await expect(page.getByLabel(`当前用户：${username}`)).toBeVisible();
});
