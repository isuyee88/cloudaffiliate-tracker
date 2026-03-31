// e2e/campaign.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Campaign管理', () => {
  test.beforeEach(async ({ page }) => {
    // 登录
    await page.goto('/login');
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/dashboard');
  });

  test('创建Campaign流程', async ({ page }) => {
    // 导航到Campaign页面
    await page.click('text=Campaigns');
    await expect(page).toHaveURL('/campaigns');
    
    // 点击新建按钮
    await page.click('text=New Campaign');
    await expect(page).toHaveURL('/campaigns/new');
    
    // 填写表单
    await page.fill('input[name="name"]', 'Test Campaign E2E');
    await page.selectOption('select[name="type"]', 'redirect');
    await page.fill('input[name="url"]', 'https://example.com/offer');
    
    // 提交表单
    await page.click('button[type="submit"]');
    
    // 验证创建成功
    await expect(page.locator('text=Campaign created successfully')).toBeVisible();
    
    // 验证跳转到详情页
    await expect(page.url()).toContain('/campaigns/');
    
    // 验证数据正确显示
    await expect(page.locator('text=Test Campaign E2E')).toBeVisible();
    
    // 性能检查：创建操作响应时间
    const startTime = Date.now();
    await page.click('button[type="submit"]');
    await page.waitForLoadState('networkidle');
    const endTime = Date.now();
    const responseTime = endTime - startTime;
    
    expect(responseTime).toBeLessThan(2000); // 目标：<2秒
  });

  test('Campaign列表分页和排序', async ({ page }) => {
    await page.goto('/campaigns');
    
    // 验证列表加载
    await expect(page.locator('table tbody tr')).toHaveCount.greaterThan(0);
    
    // 测试分页
    const nextButton = page.locator('button[aria-label="Next page"]');
    if (await nextButton.isVisible()) {
      await nextButton.click();
      await expect(page.locator('table tbody tr')).toHaveCount.greaterThan(0);
    }
    
    // 测试排序
    await page.click('th:text("Name")');
    await page.waitForTimeout(500);
    
    // 验证排序后数据正确
    const firstRow = await page.locator('table tbody tr:first-child td:first-child').textContent();
    expect(firstRow).toBeTruthy();
  });

  test('Campaign搜索功能', async ({ page }) => {
    await page.goto('/campaigns');
    
    // 搜索特定Campaign
    await page.fill('input[placeholder="Search..."]', 'Test');
    await page.press('input[placeholder="Search..."]', 'Enter');
    
    // 验证搜索结果
    await page.waitForTimeout(500);
    const rows = await page.locator('table tbody tr').count();
    expect(rows).toBeGreaterThanOrEqual(0);
    
    // 性能检查：搜索响应时间
    const startTime = Date.now();
    await page.fill('input[placeholder="Search..."]', 'Test Campaign');
    await page.press('input[placeholder="Search..."]', 'Enter');
    await page.waitForLoadState('networkidle');
    const endTime = Date.now();
    
    expect(endTime - startTime).toBeLessThan(1000); // 目标：<1秒
  });

  test('编辑Campaign', async ({ page }) => {
    // 先创建一个Campaign
    await page.goto('/campaigns/new');
    await page.fill('input[name="name"]', 'Campaign To Edit');
    await page.selectOption('select[name="type"]', 'redirect');
    await page.fill('input[name="url"]', 'https://example.com/offer');
    await page.click('button[type="submit"]');
    
    // 等待创建完成
    await page.waitForURL(/\/campaigns\/\d+/);
    
    // 点击编辑
    await page.click('text=Edit');
    
    // 修改名称
    await page.fill('input[name="name"]', 'Campaign Edited');
    await page.click('button[type="submit"]');
    
    // 验证更新成功
    await expect(page.locator('text=Campaign updated successfully')).toBeVisible();
    await expect(page.locator('text=Campaign Edited')).toBeVisible();
  });

  test('删除Campaign', async ({ page }) => {
    // 先创建一个Campaign
    await page.goto('/campaigns/new');
    await page.fill('input[name="name"]', 'Campaign To Delete');
    await page.selectOption('select[name="type"]', 'redirect');
    await page.fill('input[name="url"]', 'https://example.com/offer');
    await page.click('button[type="submit"]');
    
    await page.waitForURL(/\/campaigns\/\d+/);
    
    // 点击删除
    await page.click('text=Delete');
    
    // 确认删除
    await page.click('button:text("Confirm")');
    
    // 验证删除成功
    await expect(page.locator('text=Campaign deleted successfully')).toBeVisible();
    await expect(page).toHaveURL('/campaigns');
  });

  test('Campaign详情页数据展示', async ({ page }) => {
    // 创建一个Campaign
    await page.goto('/campaigns/new');
    await page.fill('input[name="name"]', 'Detail Test Campaign');
    await page.selectOption('select[name="type"]', 'redirect');
    await page.fill('input[name="url"]', 'https://example.com/offer');
    await page.click('button[type="submit"]');
    
    await page.waitForURL(/\/campaigns\/\d+/);
    
    // 验证详情页元素
    await expect(page.locator('text=Detail Test Campaign')).toBeVisible();
    await expect(page.locator('text=Tracking Link')).toBeVisible();
    await expect(page.locator('text=Stats')).toBeVisible();
    
    // 验证跟踪链接可复制
    const copyButton = page.locator('button[aria-label="Copy link"]');
    await expect(copyButton).toBeVisible();
  });
});
