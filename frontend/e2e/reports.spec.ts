import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { dashboardPath } from "./support/routes";

async function registerAndLogin(page: Page, testInfo: TestInfo): Promise<string> {
  const username = `rep_${testInfo.project.name[0]}${testInfo.workerIndex}_${Date.now().toString(36).slice(-5)}`;
  const password = "Report123";
  await page.goto(dashboardPath("/register"));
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
  await page.goto(dashboardPath("/login"));
  await page.getByLabel("用户名").fill("e2e_user");
  await page.getByLabel("密码").fill("E2ePass123");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("heading", { name: "订阅仓库" })).toBeVisible();
}

async function chooseOption(page: Page, label: string, option: string): Promise<void> {
  await page.getByLabel(label).click();
  // Ant Design keeps a hidden virtual ARIA option; the final exact text is the visible menu row.
  await page.getByText(option, { exact: true }).last().click();
}

async function assertLayoutAndScreenshot(page: Page, testInfo: TestInfo): Promise<void> {
  const viewports = testInfo.project.name === "desktop"
    ? [
        { name: "1920x1080", width: 1920, height: 1080 },
        { name: "1366x768", width: 1366, height: 768 },
      ]
    : [{ name: "pixel-7", ...page.viewportSize()! }];

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    const controls = await page.locator(".report-center__filters").boundingBox();
    const article = await page.getByRole("article").boundingBox();
    expect(controls).not.toBeNull();
    expect(article).not.toBeNull();
    if (testInfo.project.name === "desktop") {
      expect((controls?.x ?? 0) + (controls?.width ?? 0)).toBeLessThanOrEqual(article?.x ?? 0);
    }
    const screenshot = await page.screenshot({
      fullPage: true,
      path: testInfo.outputPath(`${testInfo.project.name}-${viewport.name}-reports.png`),
    });
    expect(screenshot.byteLength).toBeGreaterThan(1_000);
  }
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

  await page.goto(dashboardPath("/reports"));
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

  await page.goto(dashboardPath("/report-management"));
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

  await page.goto(dashboardPath("/report-management"));
  await expect(page.getByRole("heading", { name: "报告管理" })).toBeVisible();
  await expect(page.getByText("Other User Only")).toHaveCount(0);
  await expect(page.getByText("private-owner_other-user-only_2025-01-01_2025-01-02")).toHaveCount(0);
});

test("historical Markdown stays inside the report workspace", async ({ page }, testInfo) => {
  await loginSeededUser(page);
  await page.goto(dashboardPath("/reports"));
  await chooseOption(page, "选择订阅仓库", "openai/sentinel-e2e");
  await page.getByRole("button", { name: "查询报告" }).click();
  await chooseOption(
    page,
    "选择报告",
    "openai_sentinel-e2e（2025-01-01~2025-01-02）",
  );

  await expect(page.getByRole("heading", { name: "E2E 历史报告" })).toBeVisible();
  await assertLayoutAndScreenshot(page, testInfo);
});
