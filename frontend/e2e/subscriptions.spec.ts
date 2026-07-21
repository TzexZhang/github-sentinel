import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { dashboardPath } from "./support/routes";

async function login(page: Page): Promise<void> {
  await page.goto(dashboardPath("/login"));
  await page.getByLabel("用户名").fill("e2e_user");
  await page.getByLabel("密码").fill("E2ePass123");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("heading", { name: "订阅仓库" })).toBeVisible();
}

async function captureLayoutEvidence(page: Page, testInfo: TestInfo, state: string): Promise<void> {
  const viewport = page.viewportSize();
  expect(viewport).not.toBeNull();
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(hasHorizontalOverflow).toBe(false);
  const screenshot = await page.screenshot({
    fullPage: true,
    path: testInfo.outputPath(`${testInfo.project.name}-${state}-subscriptions.png`),
  });
  expect(screenshot.byteLength).toBeGreaterThan(1_000);
}

test("user can create, edit and delete a subscription", async ({ page }, testInfo) => {
  const suffix = `${testInfo.project.name[0]}${testInfo.workerIndex}${Date.now().toString(36).slice(-5)}`;
  const repository = `e2e-${suffix}`;
  const repositoryLabel = `openai/${repository}`;

  await login(page);
  await page.getByRole("button", { name: "创建订阅" }).click();
  await page.getByLabel("仓库地址").fill(`https://github.com/openai/${repository}`);
  await page.getByLabel("订阅间隔（秒）").fill("7200");
  await page.getByRole("button", { name: "保存" }).click();

  const row = page.getByRole("row", { name: new RegExp(repositoryLabel) });
  await expect(row).toBeVisible();
  await expect(row).toContainText("7200 秒");
  await captureLayoutEvidence(page, testInfo, "expanded");

  if (testInfo.project.name === "desktop") {
    await page.getByRole("button", { name: "收起主导航" }).click();
    await expect(page.getByRole("button", { name: "展开主导航" })).toBeVisible();
    await page.mouse.move(900, 400);
    await captureLayoutEvidence(page, testInfo, "collapsed");
    await page.reload();
    await expect(page.getByRole("button", { name: "展开主导航" })).toBeVisible();
  }

  await row.getByRole("button", { name: "编辑订阅" }).click();
  await expect(page.getByRole("dialog", { name: "编辑订阅" })).toBeVisible();
  await page.getByLabel("订阅间隔（秒）").fill("3600");
  await page.getByRole("button", { name: "保存" }).click();
  await expect(row).toContainText("3600 秒");

  await row.getByRole("button", { name: "删除订阅" }).click();
  await page.getByRole("button", { name: "确认删除" }).click();
  await expect(row).toHaveCount(0);
});
