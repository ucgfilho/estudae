import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });

test('início em rede móvel limitada e cache dos recursos', async ({ page, request }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: 350, downloadThroughput: 75000, uploadThroughput: 30000,
  });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.getByRole('status').filter({ hasText: 'Carregando ambiente' })).toBeAttached();
  await expect(page.getByRole('tab', { name: 'Já tenho conta' })).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const script = await page.locator('script[type=module]').first().getAttribute('src');
  const response = await request.get(script!, { headers: { 'Accept-Encoding': 'gzip' } });
  expect(response.headers()['content-encoding']).toBe('gzip');
  expect(response.headers()['cache-control']).toContain('immutable');
  const metric = await request.post('/api/vitals', {
    headers: { 'Sec-Fetch-Site': 'same-origin' }, data: { name: 'LCP', value: 1000 },
  });
  expect(metric.status()).toBe(204);
});
