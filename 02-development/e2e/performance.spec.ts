// e2e/performance.spec.ts
import { test, expect } from '@playwright/test';

test.describe('性能测试', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/dashboard');
  });

  test('首屏加载性能', async ({ page }) => {
    // 使用Performance API测量
    await page.goto('/dashboard');
    
    const performanceMetrics = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      const paint = performance.getEntriesByType('paint');
      
      return {
        // 导航时间
        dnsLookup: navigation.domainLookupEnd - navigation.domainLookupStart,
        tcpConnection: navigation.connectEnd - navigation.connectStart,
        serverResponse: navigation.responseEnd - navigation.requestStart,
        domProcessing: navigation.domComplete - navigation.responseEnd,
        totalLoadTime: navigation.loadEventEnd - navigation.startTime,
        
        // 渲染时间
        firstPaint: paint.find(p => p.name === 'first-paint')?.startTime || 0,
        firstContentfulPaint: paint.find(p => p.name === 'first-contentful-paint')?.startTime || 0,
      };
    });
    
    console.log('Performance Metrics:', performanceMetrics);
    
    // 验证性能指标
    expect(performanceMetrics.totalLoadTime).toBeLessThan(3000); // 目标：<3秒
    expect(performanceMetrics.firstContentfulPaint).toBeLessThan(1500); // 目标：<1.5秒
    expect(performanceMetrics.serverResponse).toBeLessThan(500); // 目标：<500ms
  });

  test('API响应时间', async ({ page }) => {
    // 拦截API请求并测量时间
    const apiMetrics: { url: string; duration: number }[] = [];
    
    page.on('response', async (response) => {
      const request = response.request();
      const url = request.url();
      
      if (url.includes('/api/')) {
        const timing = await request.timing();
        apiMetrics.push({
          url: url,
          duration: timing.responseEnd - timing.startTime,
        });
      }
    });
    
    // 执行操作
    await page.goto('/campaigns');
    await page.waitForLoadState('networkidle');
    
    // 验证API响应时间
    for (const metric of apiMetrics) {
      console.log(`API ${metric.url}: ${metric.duration}ms`);
      expect(metric.duration).toBeLessThan(500); // 目标：<500ms
    }
  });

  test('虚拟滚动性能', async ({ page }) => {
    // 创建大量数据
    await page.goto('/reports');
    
    // 选择大范围时间
    await page.click('[data-testid="date-range-picker"]');
    await page.click('text=今年');
    await page.waitForTimeout(1000);
    
    // 测量滚动性能
    const scrollMetrics = await page.evaluate(async () => {
      const startTime = performance.now();
      
      // 快速滚动
      for (let i = 0; i < 10; i++) {
        window.scrollBy(0, 500);
        await new Promise(r => setTimeout(r, 100));
      }
      
      const endTime = performance.now();
      return {
        scrollTime: endTime - startTime,
        frameDrops: 0, // 可以通过requestAnimationFrame测量
      };
    });
    
    console.log('Scroll Metrics:', scrollMetrics);
    expect(scrollMetrics.scrollTime).toBeLessThan(2000); // 目标：<2秒
  });

  test('内存使用', async ({ page }) => {
    // 获取初始内存
    const initialMemory = await page.evaluate(() => {
      return (performance as any).memory?.usedJSHeapSize || 0;
    });
    
    // 执行一系列操作
    await page.goto('/dashboard');
    await page.goto('/campaigns');
    await page.goto('/reports');
    await page.goto('/settings');
    
    // 强制垃圾回收（如果可用）
    await page.evaluate(() => {
      if ((window as any).gc) {
        (window as any).gc();
      }
    });
    
    // 获取最终内存
    const finalMemory = await page.evaluate(() => {
      return (performance as any).memory?.usedJSHeapSize || 0;
    });
    
    const memoryIncrease = finalMemory - initialMemory;
    console.log(`Memory increase: ${memoryIncrease / 1024 / 1024}MB`);
    
    // 验证内存增长合理
    expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024); // 目标：<50MB增长
  });

  test('Lighthouse性能评分', async ({ page }) => {
    // 使用Playwright的Lighthouse集成（需要额外配置）
    // 这里简化测试，实际项目中使用playwright-lighthouse
    
    await page.goto('/dashboard');
    
    // 检查关键性能指标
    const metrics = await page.evaluate(() => {
      return {
        // Core Web Vitals
        lcp: performance.getEntriesByType('largest-contentful-paint')[0]?.startTime || 0,
        fid: 0, // 需要真实用户交互
        cls: 0, // 需要布局变化计算
      };
    });
    
    console.log('Core Web Vitals:', metrics);
    
    // 验证LCP
    expect(metrics.lcp).toBeLessThan(2500); // 目标：<2.5秒
  });

  test('并发操作性能', async ({ page, context }) => {
    // 打开多个页面模拟并发
    const pages = await Promise.all([
      context.newPage(),
      context.newPage(),
      context.newPage(),
    ]);
    
    // 同时加载不同页面
    const startTime = Date.now();
    
    await Promise.all([
      pages[0].goto('/dashboard'),
      pages[1].goto('/campaigns'),
      pages[2].goto('/reports'),
    ]);
    
    const loadTime = Date.now() - startTime;
    console.log(`Concurrent load time: ${loadTime}ms`);
    
    // 验证并发加载时间
    expect(loadTime).toBeLessThan(5000); // 目标：<5秒
    
    // 关闭额外页面
    await Promise.all(pages.map(p => p.close()));
  });
});
