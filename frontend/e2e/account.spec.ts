import { expect, test, type Page, type TestInfo } from "@playwright/test";

function accountUsername(testInfo: TestInfo): string {
  return `acct_${testInfo.project.name[0]}${testInfo.workerIndex}_${Date.now().toString(36).slice(-5)}`;
}

async function submitLogin(page: Page, username: string, password: string): Promise<void> {
  await page.getByLabel("用户名").fill(username);
  await page.getByLabel("密码").fill(password);
  await page.getByRole("button", { name: "登录", exact: true }).click();
}

test("user can change password and log out", async ({ page }, testInfo) => {
  const username = accountUsername(testInfo);
  const oldPassword = "Account123";
  const newPassword = "Changed123";

  await page.goto("/dashboard#/register");
  await page.getByLabel("用户名").fill(username);
  await page.getByLabel("密码").fill(oldPassword);
  await page.getByRole("button", { name: "注册", exact: true }).click();
  await expect(page.getByRole("heading", { name: "登录" })).toBeVisible();
  await submitLogin(page, username, oldPassword);
  await expect(page.getByRole("heading", { name: "订阅仓库" })).toBeVisible();

  await page.goto("/dashboard#/account");
  await expect(page.getByRole("heading", { name: "账号设置" })).toBeVisible();
  await page.getByLabel("当前密码").fill(oldPassword);
  await page.getByLabel("新密码").fill(newPassword);
  await page.getByRole("button", { name: "修改密码" }).click();
  await expect(page.getByRole("alert")).toContainText("密码修改成功");

  await page.getByRole("button", { name: "退出登录" }).click();
  await expect(page.getByRole("heading", { name: "登录" })).toBeVisible();
  await submitLogin(page, username, oldPassword);
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("heading", { name: "登录" })).toBeVisible();

  await submitLogin(page, username, newPassword);
  await expect(page.getByRole("heading", { name: "订阅仓库" })).toBeVisible();
});
