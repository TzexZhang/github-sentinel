import { expect, test, type Page, type TestInfo } from "@playwright/test";

async function registerAndLogin(page: Page, testInfo: TestInfo): Promise<string> {
  const username = `rep_${testInfo.project.name[0]}${testInfo.workerIndex}_${Date.now().toString(36).slice(-5)}`;
  const password = "Report123";
  await page.goto("/dashboard#/register");
  await page.getByLabel("用户名").fill(username);
  await page.getByLabel("密码").fill(password);
  await page.getByRole("button", { name: "注册", exact: true }).click();
  await expect(page.getByRole("heading", { name: "登录" })).toBeVisible();
  await page.getByLabel("用户名").fill(username);
  await page.getByLabel("密码").fill(password);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("heading", { name: "订阅仓库" })).toBeVisible();
  return username;
}

async function loginSeededUser(page: Page): Promise<void> {
  await page.goto("/dashboard#/login");
  await page.getByLabel("用户名").fill("e2e_user");
  await page.getByLabel("密码").fill("E2ePass123");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("heading", { name: "订阅仓库" })).toBeVisible();
}

async function chooseOption(page: Page, label: string, option: string): Promise<void> {
  await page.getByLabel(label).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

async function assertLayoutAndScreenshot(page: Page, testInfo: TestInfo): Promise<void> {
  expect(page.viewportSize()).not.toBeNull();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  ).toBe(true);
  const screenshot = await page.screenshot({
    fullPage: true,
    path: testInfo.outputPath(`${testInfo.project.name}-reports.png`),
  });
  expect(screenshot.byteLength).toBeGreaterThan(1_000);
}

test("user can generate historical reports, preview Markdown and batch delete", async ({ page }, testInfo) => {
  await registerAndLogin(page, testInfo);
  const repository = `report-${testInfo.project.name[0]}${testInfo.workerIndex}${Date.now().toString(36).slice(-4)}`;
  const repositoryLabel = `openai/${repository}`;
  const createResponse = await page.request.post("/api/subscriptions", {
    data: {
      repository_url: `https://github.com/openai/${repository}`,
      access_token: null,
      interval_seconds: 86400,
      notification_channels: [],
    },
  });
  expect(createResponse.status()).toBe(201);

  await page.goto("/dashboard#/reports");
  await expect(page.getByRole("heading", { name: "报告中心" })).toBeVisible();
  await chooseOption(page, "选择订阅仓库", repositoryLabel);
  await page.getByLabel("生成开始日期").fill("2025-01-03");
  await page.getByLabel("生成结束日期").fill("2025-01-03");
  await page.getByRole("button", { name: "生成报告" }).click();
  await expect(page.getByText(`${repositoryLabel} 暂无新的仓库动态。`)).toBeVisible();
  const reportPreview = page.getByRole("article");
  await expect(reportPreview).toBeVisible();
  await expect(reportPreview).not.toHaveText("");

  await page.getByLabel("生成开始日期").fill("2025-01-04");
  await page.getByLabel("生成结束日期").fill("2025-01-04");
  await page.getByRole("button", { name: "生成报告" }).click();
  await expect(page.getByText(/报告生成成功/)).toBeVisible();
  await assertLayoutAndScreenshot(page, testInfo);

  await page.goto("/dashboard#/report-management");
  await expect(page.getByRole("heading", { name: "报告管理" })).toBeVisible();
  await expect(page.getByRole("row", { name: /2025-01-03/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /2025-01-04/ })).toBeVisible();
  await page.getByRole("button", { name: "全部勾选" }).click();
  await page.getByRole("button", { name: "批量删除" }).click();
  await page.getByRole("button", { name: "确认删除" }).click();
  await expect(page.getByText("暂无报告")).toBeVisible();
});

test("seeded records from another user remain invisible", async ({ page }) => {
  await loginSeededUser(page);
  await expect(page.getByText("private-owner/other-user-only")).toHaveCount(0);

  const foreignReportResponse = await page.request.get("/api/reports/5001");
  expect(foreignReportResponse.status()).toBe(404);

  await page.goto("/dashboard#/report-management");
  await expect(page.getByRole("heading", { name: "报告管理" })).toBeVisible();
  await expect(page.getByText("Other User Only")).toHaveCount(0);
  await expect(page.getByText("private-owner_other-user-only_2025-01-01_2025-01-02")).toHaveCount(0);
});
