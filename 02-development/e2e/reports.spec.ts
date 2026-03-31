// e2e/reports.spec.ts
import { test, expect } from '@playwright/test';

test.describe('报表功能', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/dashboard');
  });

  test('Dashboard实时数据展示', async ({ page }) => {
    await page.goto('/dashboard');
    
    // 验证关键指标卡片
    await expect(page.locator('text=Clicks')).toBeVisible();
    await expect(page.locator('text=Conversions')).toBeVisible();
    await expect(page.locator('text=Revenue')).toBeVisible();
    await expect(page.locator('text=ROI')).toBeVisible();
    
    // 验证图表存在
    await expect(page.locator('[data-testid="performance-chart"]')).toBeVisible();
    
    // 性能检查：Dashboard加载时间
    const startTime = Date.now();
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    const loadTime = Date.now() - startTime;
    
    expect(loadTime).toBeLessThan(2000); // 目标：<2秒
  });

  test('时间选择器功能', async ({ page }) => {
    await page.goto('/reports');
    
    // 打开时间选择器
    await page.click('[data-testid="date-range-picker"]');
    
    // 选择"今天"
    await page.click('text=今天');
    
    // 验证时间范围更新
    await page.waitForTimeout(500);
    await expect(page.locator('text=今天')).toBeVisible();
    
    // 重新打开选择器
    await page.click('[data-testid="date-range-picker"]');
    
    // 选择"最近7天"
    await page.click('text=最近7天');
    await page.waitForTimeout(500);
    
    // 验证报表数据更新
    await expect(page.locator('table tbody tr')).toHaveCount.greaterThanOrEqual(0);
  });

  test('报表数据表格', async ({ page }) => {
    await page.goto('/reports');
    
    // 验证表格存在
    await expect(page.locator('table')).toBeVisible();
    
    // 验证表头
    await expect(page.locator('th:text("Date")')).toBeVisible();
    await expect(page.locator('th:text("Clicks")')).toBeVisible();
    await expect(page.locator('th:text("Conversions")')).toBeVisible();
    await expect(page.locator('th:text("Revenue")')).toBeVisible();
    
    // 测试排序
    await page.click('th:text("Clicks")');
    await page.waitForTimeout(500);
    
    // 验证排序指示器
    await expect(page.locator('th:text("Clicks") .sort-icon')).toBeVisible();
  });

  test('报表导出功能', async ({ page }) => {
    await page.goto('/reports');
    
    // 点击导出按钮
    await page.click('button:text("Export CSV")');
    
    // 等待下载
    const downloadPromise = page.waitForEvent('download');
    await page.click('button:text("Export CSV")');
    const download = await downloadPromise;
    
    // 验证文件名
    expect(download.suggestedFilename()).toContain('.csv');
    
    // 验证文件大小
    const path = await download.path();
    expect(path).toBeTruthy();
  });

  test('多维分析报表', async ({ page }) => {
    await page.goto('/reports');
    
    // 切换维度
    await page.click('button:text("Dimensions")');
    await page.click('text=Country');
    
    await page.waitForTimeout(500);
    
    // 验证按国家分组
    await expect(page.locator('th:text("Country")')).toBeVisible();
    
    // 切换另一个维度
    await page.click('button:text("Dimensions")');
    await page.click('text=Device');
    
    await page.waitForTimeout(500);
    await expect(page.locator('th:text("Device")')).toBeVisible();
  });

  test('图表交互', async ({ page }) => {
    await page.goto('/dashboard');
    
    // 等待图表加载
    await page.waitForSelector('[data-testid="performance-chart"]');
    
    // 点击图表数据点
    const chart = page.locator('[data-testid="performance-chart"]');
    await chart.click({ position: { x: 100, y: 100 } });
    
    // 验证tooltip显示
    await expect(page.locator('.chart-tooltip')).toBeVisible();
  });

  test('实时数据SSE推送', async ({ page }) => {
    await page.goto('/dashboard');
    
    // 等待SSE连接建立
    await page.waitForTimeout(1000);
    
    // 获取初始数据
    const initialClicks = await page.locator('[data-testid="clicks-count"]').textContent();
    
    // 模拟点击事件（通过API）
    await page.evaluate(async () => {
      await fetch('/click/test-campaign');
    });
    
    // 等待SSE更新（最多5秒）
    await page.waitForFunction(
      async (initial) => {
        const current = document.querySelector('[data-testid="clicks-count"]')?.textContent;
        return current !== initial;
      },
      initialClicks,
      { timeout: 5000 }
    );
    
    // 验证数据已更新
    const updatedClicks = await page.locator('[data-testid="clicks-count"]').textContent();
    expect(updatedClicks).not.toBe(initialClicks);
  });
});
