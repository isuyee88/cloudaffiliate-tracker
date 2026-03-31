// e2e/auth.spec.ts
import { test, expect } from '@playwright/test';

test.describe('认证功能', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  test('登录页面加载正常', async ({ page }) => {
    // 验证页面标题
    await expect(page).toHaveTitle(/CloudAffiliate Tracker/);
    
    // 验证登录表单存在
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
    
    // 性能检查：页面加载时间
    const loadTime = await page.evaluate(() => {
      return performance.timing.loadEventEnd - performance.timing.navigationStart;
    });
    expect(loadTime).toBeLessThan(3000); // 目标：<3秒
  });

  test('成功登录', async ({ page }) => {
    // 填写登录表单
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    
    // 提交表单
    await page.click('button[type="submit"]');
    
    // 验证跳转成功
    await expect(page).toHaveURL('/dashboard');
    
    // 验证Dashboard加载
    await expect(page.locator('text=Dashboard')).toBeVisible();
  });

  test('登录失败显示错误', async ({ page }) => {
    // 填写错误密码
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'wrongpassword');
    
    await page.click('button[type="submit"]');
    
    // 验证错误提示
    await expect(page.locator('text=Invalid credentials')).toBeVisible();
  });

  test('未认证用户访问受保护页面被重定向', async ({ page }) => {
    // 直接访问Dashboard
    await page.goto('/dashboard');
    
    // 验证被重定向到登录页
    await expect(page).toHaveURL('/login');
  });
});
