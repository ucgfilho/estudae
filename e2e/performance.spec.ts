import { expect, registerWorkspace, test } from './workspace';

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


test('a transição entre telas ocupa a viewport sem texto visível', async ({ page }) => {
  await registerWorkspace(page);

  for (const [width, height, chunk, heading, route] of [
    [360, 800, 'CalendarScreen', 'Calendário', 'calendario'],
    [1440, 900, 'ScheduleScreen', 'Ciclo de estudos', 'cronograma'],
  ] as const) {
    await page.setViewportSize({ width, height });
    let releaseChunk!: () => void;
    const blocked = new Promise<void>(resolve => { releaseChunk = resolve; });
    await page.route(`**/assets/${chunk}-*.js`, async request => {
      await blocked;
      await request.continue();
    });

    try {
      await page.evaluate(path => { window.location.hash = path; }, `#/${route}`);
      const loading = page.getByRole('status', { name: 'Carregando tela' });
      await expect(loading).toBeVisible();
      expect(await loading.boundingBox()).toEqual({ x: 0, y: 0, width, height });
      await expect(loading).toHaveText('');
    } finally {
      releaseChunk();
    }

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page.getByRole('status', { name: 'Carregando tela' })).toHaveCount(0);
  }
});
